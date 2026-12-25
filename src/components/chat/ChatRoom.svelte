<script lang="ts">
  // 聊天室主体（第一版）：单栏消息流 + 表情面板 + 在线人数 + 轮询 + 身份填写。
  // 消息存储复用 Comment Next 插件，身份与评论表单一致（昵称 + 邮箱）。
  import { onMount, tick } from "svelte";
  import {
    fetchComments,
    fetchEmotes,
    fetchUmamiActive,
    postComment,
    startPolling,
    toggleReaction,
    uploadImage,
    sendHeartbeat,
    fetchPresence,
    markRead,
    fetchReceipts,
    DEFAULT_REACTIONS,
    type CNextComment,
    type CNextEmoteGroup,
    type PresenceUser,
  } from "../../utils/comment-next";
  import { renderChatContent } from "../../utils/chat-content";
  import { fetchWithTimeout } from "../../utils/fetch-timeout";

  // 配置从页面容器的 data-* 读取（Thymeleaf 在 th:data-* 上解析才可靠；
  // Svelte client:load 的 props 里 ${...} 不会被 Thymeleaf 解析，会变成字面量）
  let group = $state("content.halo.run");
  let kind = $state("Page");
  let name = $state("");
  let umamiBase = $state("");
  let umamiShare = $state("");
  // 站长昵称（主题设置 extendPages.chat.adminName），用于匿名发言兑底判站长
  let adminName = $state("");

  let messages = $state<CNextComment[]>([]);
  let loading = $state(true);
  let error = $state("");
  let sending = $state(false);
  let draft = $state("");
  let listEl: HTMLDivElement;

  let emotes = $state<Record<string, CNextEmoteGroup>>({});
  let showEmotes = $state(false);
  let emoteTab = $state("");
  let umamiOnline = $state<number | null>(null);
  let uploading = $state(false);
  // 首评勋章：comments API 返回的 firstCommentName
  let firstCommentName = $state("");
  // 正在回复的消息（引用）
  let replyTo = $state<{
    name: string;
    displayName: string;
    preview: string;
  } | null>(null);
  // 正在选择反应的消息
  let reactingTo = $state<string | null>(null);

  const ID_KEY = "cw-chat-identity";
  let nickname = $state("");
  let email = $state("");
  let website = $state("");
  let showIdentity = $state(false);
  let entered = $state(false);
  // 登录用户（非匿名）；登录后直接发，不用填身份
  let authedUser = $state<{ name: string; displayName: string } | null>(null);

  // 在线用户（来自插件 presence 端点；为空时回退「最近 5 分钟发言者」）
  let presenceList = $state<PresenceUser[]>([]);
  // 每条消息的已读名单：messageName -> readers[]
  let receipts = $state<
    Record<string, { id: string; displayName: string }[]>
  >({});

  let onlineUsers = $derived.by(() => {
    if (presenceList.length > 0) {
      return presenceList.map((p, index) => ({
        key: p.id || `presence-${index}`,
        displayName: p.displayName,
        avatar: p.avatar || "",
        isAdmin: adminName !== "" && p.displayName === adminName,
      }));
    }
    const cutoff = Date.now() - 5 * 60 * 1000;
    const map = new Map<
      string,
      { key: string; displayName: string; avatar: string; isAdmin: boolean }
    >();
    for (const m of messages) {
      if (new Date(m.spec.creationTime).getTime() < cutoff) continue;
      const dn = m.spec.owner.displayName;
      if (!dn || map.has(dn)) continue;
      map.set(dn, {
        key: `message-${dn}`,
        displayName: dn,
        avatar: avatarUrl(m),
        isAdmin:
          m.owner?.role === "admin" || (adminName !== "" && dn === adminName),
      });
    }
    return Array.from(map.values());
  });
  let onlineCount = $derived(onlineUsers.length);
  let onlineTotal = $derived(umamiOnline ?? onlineCount);
  let onlineLabel = $derived(umamiOnline != null ? "在线" : "最近活跃");
  let emoteGroups = $derived(Object.keys(emotes));

  function fmt(iso: string): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const sameDay = d.toDateString() === new Date().toDateString();
    return sameDay ? hm : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
  }

  async function scrollBottom() {
    await tick();
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
  }

  function loadIdentity() {
    try {
      const raw = localStorage.getItem(ID_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        nickname = o.nickname || "";
        email = o.email || "";
        website = o.website || "";
      }
    } catch {
      /* ignore */
    }
    showIdentity = !nickname || !email;
  }

  function saveIdentity() {
    try {
      localStorage.setItem(ID_KEY, JSON.stringify({ nickname, email, website }));
    } catch {
      /* ignore */
    }
  }

  function doEnter() {
    if (!nickname.trim() || !email.trim()) {
      error = "请先填写昵称和邮箱";
      return;
    }
    saveIdentity();
    entered = true;
    showIdentity = false;
    error = "";
  }

  onMount(() => {
    let cleanup: (() => void) | undefined;
    let umamiTimer: ReturnType<typeof setInterval> | undefined;
    let presenceTimer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;
    // 从页面容器读取 target + umami 配置（Thymeleaf 在 th:data-* 上解析才可靠）
    const pageEl = document.querySelector(".chat-page") as HTMLElement | null;
    if (pageEl) {
      name = pageEl.dataset.pageName || "";
      umamiBase = pageEl.dataset.umamiBase || "";
      umamiShare = pageEl.dataset.umamiShare || "";
      adminName = pageEl.dataset.adminName || "";
    }
    loadIdentity();
    // 检测登录态：console/users/- 未登录返回 anonymousUser，登录返回真实用户
    (async () => {
      try {
        const res = await fetchWithTimeout(
          "/apis/api.console.halo.run/v1alpha1/users/-",
          {
            credentials: "include",
            headers: { Accept: "application/json" },
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            user?: {
              metadata?: { name?: string };
              spec?: { displayName?: string };
            };
          };
          const u = data.user;
          if (u?.metadata?.name && u.metadata.name !== "anonymousUser") {
            authedUser = {
              name: u.metadata.name,
              displayName: u.spec?.displayName || u.metadata.name,
            };
            entered = true;
            showIdentity = false;
          }
        }
      } catch {
        /* ignore */
      }
    })();

    (async () => {
      try {
        const page = await fetchComments({ group, kind, name, size: 40 });
        if (cancelled) return;
        firstCommentName =
          page.firstCommentName ||
          page.items[page.items.length - 1]?.metadata.name ||
          "";
        messages = page.items.slice().reverse();
        await scrollBottom();
        markLatestRead();
      } catch (e) {
        error = (e as Error).message;
      } finally {
        if (!cancelled) loading = false;
      }
      if (cancelled) return;
      cleanup = startPolling({ group, kind, name }, 4000, (items) => {
        const have = new Set(messages.map((m) => m.metadata.name));
        const fresh = items.filter((i) => !have.has(i.metadata.name));
        if (fresh.length) {
          messages = [...messages, ...fresh.reverse()];
          scrollBottom();
        }
      });
      try {
        emotes = await fetchEmotes();
        emoteTab = Object.keys(emotes)[0] ?? "";
      } catch {
        /* ignore */
      }
      // 在线状态：每 30s 心跳 + 刷新在线列表（未进入聊天室也上报，作为「围观者」）
      const guestKey = `cw-guest-${Math.random().toString(36).slice(2, 8)}`;
      const beat = async () => {
        const id = authedUser?.name || nickname || guestKey;
        const displayName = authedUser?.displayName || nickname || "访客";
        await sendHeartbeat({ id, displayName, avatar: "" });
        presenceList = await fetchPresence();
      };
      beat();
      presenceTimer = setInterval(beat, 30000);
      if (umamiShare && !cancelled) {
        const pull = async () => {
          const n = await fetchUmamiActive(umamiBase, umamiShare);
          if (!cancelled && n != null) umamiOnline = n;
        };
        pull();
        umamiTimer = setInterval(pull, 30000);
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
      if (umamiTimer) clearInterval(umamiTimer);
      if (presenceTimer) clearInterval(presenceTimer);
    };
  });

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    const owner = authedUser
      ? {
          displayName: authedUser.displayName,
          kind: "User",
          name: authedUser.name,
        }
      : {
          displayName: nickname.trim(),
          kind: "Email",
          email: email.trim(),
          website: website.trim(),
        };
    if (!authedUser && (!nickname.trim() || !email.trim())) {
      showIdentity = true;
      error = "请先填写昵称和邮箱再发送";
      return;
    }
    sending = true;
    error = "";
    try {
      if (!authedUser) saveIdentity();
      const finalContent = replyTo
        ? `> 回复 @${replyTo.displayName}：${replyTo.preview}\n\n${text}`
        : text;
      const c = await postComment({
        group,
        kind,
        name,
        content: finalContent,
        owner,
      });
      messages = [...messages, c];
      draft = "";
      replyTo = null;
      await scrollBottom();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      sending = false;
    }
  }

  function insertEmote(text: string) {
    draft = draft + `[${text}]`;
  }

  function setReply(m: CNextComment) {
    replyTo = {
      name: m.metadata.name,
      displayName: m.spec.owner.displayName,
      preview: (m.spec.raw || "").replace(/\s+/g, " ").slice(0, 60),
    };
    // 聚焦输入框
    const el = document.querySelector<HTMLInputElement>(".cw-input input");
    el?.focus();
  }

  async function doReact(m: CNextComment, reactionName: string) {
    reactingTo = null;
    try {
      await toggleReaction({
        group,
        kind,
        name: m.metadata.name,
        reaction: reactionName,
      });
    } catch (e) {
      error = (e as Error).message;
    }
  }

  // 标记最新消息已读，并刷新其已读名单
  async function markLatestRead() {
    const latest = messages[messages.length - 1];
    if (!latest) return;
    const uid = authedUser?.name || nickname || "guest";
    const dn = authedUser?.displayName || nickname || "访客";
    await markRead({
      messageName: latest.metadata.name,
      userId: uid,
      displayName: dn,
    });
    const list = await fetchReceipts(latest.metadata.name);
    receipts = { ...receipts, [latest.metadata.name]: list };
  }

  // 消息渲染用 DOM API 构建节点（文本走 textContent、图片走 img 属性），避免 {@html} 注入
  function contentAction(node: HTMLElement, md: string) {
    renderChatContent(node, md);
    return {
      update(nextMd: string) {
        renderChatContent(node, nextMd);
      },
    };
  }

  // 表情图标来自插件 /emotes 的 HTML 字符串（约定为 <img>）：只提取首个 img 并校验
  // http(s) 地址后以真实 img 元素渲染，避免直接 {@html} 注入
  function parseEmoteIcon(html: string): { src: string; alt: string } | null {
    try {
      const doc = new DOMParser().parseFromString(html || "", "text/html");
      const img = doc.querySelector("img");
      if (!img) return null;
      const rawSrc = img.getAttribute("src") || "";
      const url = new URL(rawSrc, window.location.href);
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      return { src: url.href, alt: img.getAttribute("alt") || "" };
    } catch {
      return null;
    }
  }

  // 头像：有 avatar 用 avatar；Email 用 email-hash；登录用户（User）用 name/displayName 走 weavatar
  function avatarUrl(m: CNextComment): string {
    const so = m.spec.owner as unknown as {
      avatar?: string;
      kind?: string;
      name?: string;
      displayName?: string;
      annotations?: Record<string, string>;
    };
    if (so?.avatar) return so.avatar;
    const top = m.owner as unknown as { avatar?: string };
    if (top?.avatar) return top.avatar;
    const hash = so?.annotations?.["email-hash"];
    if (hash) return `https://weavatar.com/avatar/${encodeURIComponent(hash)}?s=96&d=mp`;
    // 登录用户没有 email-hash，用用户名/昵称做 weavatar 的 seed
    if (so?.kind === "User") {
      const key = so.name || so.displayName;
      if (key) return `https://weavatar.com/avatar/${encodeURIComponent(key)}?s=96&d=mp`;
    }
    return "";
  }

  async function onFileChange(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    uploading = true;
    error = "";
    try {
      const url = await uploadImage(file);
      draft = draft + `${draft ? "\n" : ""}![](${url})`;
    } catch (err) {
      error = (err as Error).message;
    } finally {
      uploading = false;
      input.value = "";
    }
  }
</script>

<div class="cw-shell">
  <div class="cw-chat card-base">
  <div class="cw-chat-head">
    <span class="cw-chat-tab">茶室</span>
    <span class="cw-head-right">
      {#if authedUser}
        <span class="cw-who">{authedUser.displayName}<em>已登录</em></span>
      {:else if entered}
        <span class="cw-who">{nickname}</span>
      {/if}
      <span class="cw-online"
        ><i></i>{onlineTotal > 0
          ? `${onlineLabel} ${onlineTotal}`
          : "暂无人在线"}</span
      >
    </span>
  </div>

  <div class="cw-chat-list" bind:this={listEl}>
    {#if loading}
      <div class="cw-hint">正在加载…</div>
    {:else if messages.length === 0}
      <div class="cw-hint">还没有人说话，来坐坐吧</div>
    {:else}
      {#each messages as m (m.metadata.name)}
        <div
          class="cw-msg"
          class:self={m.spec.owner.displayName === (authedUser?.displayName || nickname) &&
            (authedUser?.displayName || nickname) !== ""}
        >
            {#if avatarUrl(m)}
              <img class="cw-avatar" src={avatarUrl(m)} alt="" loading="lazy" />
            {:else}
              <div class="cw-avatar">{(m.spec.owner.displayName || "?").slice(0, 1)}</div>
            {/if}
            <div class="cw-body">
              <div class="cw-meta">
                <span class="cw-name">{m.spec.owner.displayName}</span>
                {#if m.owner?.role === "admin" || (adminName && m.spec.owner?.displayName === adminName)}
                  <span class="cw-badge cw-badge-admin">站长</span>
                {/if}
                {#each m.owner?.badges ?? [] as bd (bd.id || bd.label)}
                  <span
                    class="cw-badge cw-badge-custom"
                    style="color:{bd.color || 'inherit'}"
                    >{bd.label}</span
                  >
                {/each}
                <span class="cw-time">{fmt(m.spec.creationTime)}</span>
              </div>
              <div class="cw-bubble" use:contentAction={m.spec.content}></div>
              {#if receipts[m.metadata.name]?.length}
                <div class="cw-readers">
                  <span
                    class="icon-[material-symbols--check-circle-outline] text-[0.8rem]"
                  ></span>
                  已读 {receipts[m.metadata.name].length} 人
                </div>
              {/if}
            </div>
            <div class="cw-actions">
              <button
                type="button"
                class="cw-action-btn"
                onclick={() => setReply(m)}
                title="回复"
              >
                <span class="icon-[material-symbols--reply-outline]"></span>
                <span>回复</span>
              </button>
              <div class="cw-react-wrap">
                <button
                  type="button"
                  class="cw-action-btn"
                  class:active={reactingTo === m.metadata.name}
                  onclick={() =>
                    (reactingTo =
                      reactingTo === m.metadata.name ? null : m.metadata.name)}
                  title="回应"
                >
                  <span class="icon-[material-symbols--add-reaction-outline]"
                  ></span>
                  <span>回应</span>
                </button>
                {#if reactingTo === m.metadata.name}
                  <div class="cw-react-panel">
                    {#each DEFAULT_REACTIONS as r (r.name)}
                      <button
                        type="button"
                        onclick={() => doReact(m, r.name)}
                        title={r.label}>{r.value}</button
                      >
                    {/each}
                  </div>
                {/if}
              </div>
            </div>
          </div>
      {/each}
    {/if}
  </div>

  {#if error}
    <div class="cw-err">{error}</div>
  {/if}

  {#if showEmotes && emoteGroups.length > 0}
    <div class="cw-emotes card-base">
      <div class="cw-emotes-tabs">
        {#each emoteGroups as g (g)}
          <button
            type="button"
            class:active={g === emoteTab}
            onclick={() => (emoteTab = g)}>{g}</button
          >
        {/each}
      </div>
      <div class="cw-emotes-grid">
        {#each emotes[emoteTab]?.container ?? [] as em (em.text)}
          {@const icon = parseEmoteIcon(em.icon)}
          <button
            type="button"
            title={em.text}
            onclick={() => insertEmote(em.text)}
          >
            {#if icon}
              <img src={icon.src} alt={icon.alt || em.text} loading="lazy" />
            {:else}
              <span>{em.text}</span>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  {/if}

    {#if replyTo}
      <div class="cw-reply-bar">
        <span class="cw-reply-text"
          >回复 @{replyTo.displayName}：{replyTo.preview}</span
        >
        <button
          type="button"
          class="cw-reply-close"
          onclick={() => (replyTo = null)}
          title="取消回复">×</button
        >
      </div>
    {/if}

    {#if entered}
      <form
        class="cw-composer"
        onsubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          bind:value={draft}
          class="cw-composer-input"
          placeholder="分享此刻的心情，支持 Markdown 和 @ 提及…"
          maxlength="1000"
          rows="2"
          onkeydown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        ></textarea>
        <div class="cw-composer-bar">
          <div class="cw-composer-tools">
            {#if emoteGroups.length > 0}
              <button
                type="button"
                class="cw-tool-btn"
                class:active={showEmotes}
                onclick={() => (showEmotes = !showEmotes)}
                title="表情"
              >
                <span class="icon-[material-symbols--mood-outline] text-[1.25rem]"
                ></span>
              </button>
            {/if}
            <label class="cw-tool-btn cw-img-btn" title="图片">
              <span
                class="icon-[material-symbols--image-outline] text-[1.25rem]"
                class:opacity-50={uploading}
              ></span>
              <input
                type="file"
                accept="image/*"
                onchange={onFileChange}
                disabled={uploading}
                hidden
              />
            </label>
            <span class="cw-composer-hint">Enter 发送 · Shift + Enter 换行</span>
          </div>
          <div class="cw-composer-right">
            <span class="cw-composer-count">{draft.length}/1000</span>
            <button
              type="submit"
              class="cw-send-btn"
              disabled={sending || !draft.trim()}
            >
              <span>{sending ? "发送中" : "发送"}</span>
              <span class="icon-[material-symbols--send-outline] text-[1.1rem]"
              ></span>
            </button>
          </div>
        </div>
      </form>
    {:else}
    <div class="cw-enter-bar">
      <button type="button" class="cw-enter-btn" onclick={doEnter}
        >进入聊天室</button
      >
      <span>填写昵称和邮箱后即可参与聊天</span>
    </div>
  {/if}

  {#if showIdentity && !entered}
    <div class="cw-identity">
      <input bind:value={nickname} placeholder="昵称（必填）" maxlength="40" />
      <input
        bind:value={email}
        type="email"
        placeholder="邮箱（必填，不公开）"
        maxlength="80"
      />
      <input bind:value={website} placeholder="网站（可选）" maxlength="120" />
    </div>
  {/if}
  </div>

  <aside class="cw-side">
    <div class="card-base cw-widget">
      <div class="cw-widget-title">
        在线列表 <span class="cw-widget-count">{onlineCount}</span>
      </div>
      <div class="cw-widget-body">
        {#each onlineUsers as u (u.key)}
          <div class="cw-online-user">
            {#if u.avatar}
              <img
                class="cw-online-avatar"
                src={u.avatar}
                alt=""
                loading="lazy"
              />
            {:else}
              <span class="cw-online-avatar cw-online-initial"
                >{u.displayName.slice(0, 1)}</span
              >
            {/if}
            <span class="cw-online-name">{u.displayName}</span>
            {#if u.isAdmin}<span class="cw-online-admin">站长</span>{/if}
          </div>
        {:else}
          <div class="cw-widget-empty">暂无人在线</div>
        {/each}
      </div>
    </div>
  </aside>
</div>

<style>
  .cw-shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 14rem;
    gap: 1rem;
    align-items: start;
  }
  @media (max-width: 900px) {
    .cw-shell {
      grid-template-columns: minmax(0, 1fr);
    }
    .cw-side {
      display: none;
    }
  }
  .cw-side {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .cw-widget {
    display: flex;
    flex-direction: column;
    padding-bottom: 0.75rem;
  }
  /* 对齐主题 widget 标题：左主色竖条 + 缩进 + 粗体 */
  .cw-widget-title {
    position: relative;
    margin: 1rem 0 0.6rem 2rem;
    font-size: 1rem;
    font-weight: 700;
    color: var(--deep-text);
  }
  .cw-widget-title::before {
    content: "";
    position: absolute;
    left: -1rem;
    top: 50%;
    height: 1rem;
    width: 0.25rem;
    transform: translateY(-50%);
    border-radius: 0.35rem;
    background: var(--primary);
  }
  .cw-widget-count {
    color: var(--primary);
    font-size: 0.85rem;
    margin-left: 0.2rem;
  }
  .cw-widget-body {
    padding: 0 0.75rem 0 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    max-height: 60vh;
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .cw-widget-empty {
    font-size: 0.78rem;
    color: var(--deep-text);
    opacity: 0.6;
    text-align: center;
    padding: 1rem 0;
  }
  .cw-online-user {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.82rem;
    color: var(--deep-text);
    min-width: 0;
  }
  .cw-online-avatar {
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 50%;
    object-fit: cover;
    flex: 0 0 auto;
    background: color-mix(in srgb, var(--primary) 14%, transparent);
  }
  .cw-online-initial {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--primary);
    font-size: 0.72rem;
    font-weight: 500;
  }
  .cw-online-name {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cw-online-admin {
    font-size: max(0.58rem, 11px);
    line-height: 1;
    padding: 0.1rem 0.28rem;
    border-radius: 0.28rem;
    color: #3b82f6;
    background: color-mix(in srgb, #3b82f6 12%, transparent);
    flex: 0 0 auto;
  }
  .cw-chat {
    display: flex;
    flex-direction: column;
    height: 70vh;
    min-height: 440px;
    background: var(--card-bg);
    overflow: hidden;
    position: relative;
  }
  /* 聊天卡片不要主题的背景花纹 */
  .cw-chat::before,
  .cw-emotes::before {
    display: none !important;
  }
  .cw-chat-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--line-divider, rgba(0, 0, 0, 0.08));
    font-size: 0.85rem;
  }
  .cw-chat-tab {
    font-weight: 600;
  }
  .cw-head-right {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .cw-who {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.78rem;
    color: var(--deep-text, #888);
  }
  .cw-who em {
    font-style: normal;
    font-size: max(0.65rem, 11px);
    padding: 0.05rem 0.35rem;
    border-radius: 0.3rem;
    background: color-mix(in srgb, var(--primary) 14%, transparent);
    color: var(--primary);
  }
  .cw-online {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: var(--deep-text, #888);
    font-size: 0.78rem;
  }
  .cw-online i {
    width: 0.45rem;
    height: 0.45rem;
    border-radius: 50%;
    background: #1d9e75;
    display: inline-block;
  }
  .cw-chat-list {
    flex: 1;
    overflow-y: auto;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .cw-hint {
    color: var(--deep-text, #888);
    text-align: center;
    margin: auto;
    font-size: 0.9rem;
  }
  .cw-msg {
    display: flex;
    gap: 0.6rem;
    max-width: 82%;
  }
  .cw-msg.self {
    flex-direction: row-reverse;
    margin-left: auto;
  }
  .cw-avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    background: color-mix(in srgb, var(--primary) 14%, transparent);
    color: var(--primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.8rem;
    font-weight: 500;
    flex: 0 0 auto;
    object-fit: cover;
  }
  img.cw-avatar {
    display: block;
    object-fit: cover;
  }
  .cw-body {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
  }
  .cw-msg.self .cw-body {
    align-items: flex-end;
  }
  .cw-meta {
    font-size: 0.75rem;
    color: var(--deep-text, #888);
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .cw-name {
    font-weight: 500;
    color: var(--deep-text);
  }
  .cw-badge {
    font-size: max(0.62rem, 11px);
    line-height: 1;
    padding: 0.12rem 0.3rem;
    border-radius: 0.3rem;
    border: 1px solid transparent;
    white-space: nowrap;
  }
  .cw-badge-first {
    color: #f59e0b;
    border-color: color-mix(in srgb, #f59e0b 40%, transparent);
    background: color-mix(in srgb, #f59e0b 12%, transparent);
  }
  .cw-badge-admin {
    color: #3b82f6;
    border-color: color-mix(in srgb, #3b82f6 40%, transparent);
    background: color-mix(in srgb, #3b82f6 12%, transparent);
  }
  .cw-badge-custom {
    border-color: currentColor;
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  .cw-bubble {
    background: color-mix(in srgb, var(--deep-text) 6%, transparent);
    border-radius: 0.6rem;
    padding: 0.55rem 0.75rem;
    font-size: 0.9rem;
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
    color: var(--deep-text);
  }
  .cw-msg.self .cw-bubble {
    background: var(--primary, #7f77dd);
    color: #fff;
  }
  .cw-readers {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font-size: max(0.68rem, 11px);
    color: var(--deep-text);
    opacity: 0.6;
    margin-top: 0.1rem;
  }
  .cw-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    opacity: 0;
    transition: opacity 0.15s;
    flex: 0 0 auto;
  }
  .cw-msg:hover .cw-actions {
    opacity: 1;
  }
  .cw-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    border: none;
    background: transparent;
    color: var(--deep-text);
    font-size: 0.72rem;
    padding: 0.2rem 0.45rem;
    border-radius: 0.35rem;
    cursor: pointer;
    opacity: 0.75;
  }
  .cw-action-btn:hover {
    background: color-mix(in srgb, var(--deep-text) 8%, transparent);
    opacity: 1;
  }
  .cw-action-btn.active {
    color: var(--primary);
    opacity: 1;
  }
  .cw-react-wrap {
    position: relative;
  }
  .cw-react-panel {
    position: absolute;
    bottom: calc(100% + 0.3rem);
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    gap: 0.1rem;
    padding: 0.3rem;
    border-radius: 0.6rem;
    background: var(--card-bg);
    border: 1px solid var(--line-divider, rgba(0, 0, 0, 0.1));
    box-shadow: 0 0.4rem 1.2rem rgba(0, 0, 0, 0.12);
    z-index: 20;
  }
  .cw-react-panel button {
    border: none;
    background: transparent;
    font-size: 1.1rem;
    line-height: 1;
    padding: 0.28rem;
    border-radius: 0.4rem;
    cursor: pointer;
  }
  .cw-react-panel button:hover {
    background: color-mix(in srgb, var(--deep-text) 8%, transparent);
  }
  .cw-reply-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-top: 1px solid var(--line-divider, rgba(0, 0, 0, 0.08));
    background: color-mix(in srgb, var(--deep-text) 4%, transparent);
    font-size: 0.78rem;
    color: var(--deep-text);
  }
  .cw-reply-text {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cw-reply-close {
    border: none;
    background: transparent;
    color: var(--deep-text);
    cursor: pointer;
    font-size: 1rem;
    line-height: 1;
    opacity: 0.6;
    flex: 0 0 auto;
  }
  .cw-reply-close:hover {
    opacity: 1;
  }
  .cw-bubble :global(img),
  .cw-bubble :global(.cw-img) {
    max-width: 100%;
    max-height: 14rem;
    min-width: 3rem;
    min-height: 3rem;
    border-radius: 0.4rem;
    display: block;
    margin: 0.2rem 0;
    object-fit: cover;
  }
  .cw-err {
    color: #d33;
    font-size: 0.8rem;
    padding: 0 1rem 0.5rem;
  }
  .cw-emotes {
    position: absolute;
    left: 0.75rem;
    right: 0.75rem;
    bottom: 4rem;
    padding: 0.75rem;
    max-height: 16rem;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    z-index: 5;
    box-shadow: 0 0.5rem 1.5rem rgba(0, 0, 0, 0.12);
  }
  .cw-emotes-tabs {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .cw-emotes-tabs button {
    border: none;
    background: transparent;
    color: inherit;
    border-radius: 0.4rem;
    padding: 0.15rem 0.55rem;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .cw-emotes-tabs button.active {
    background: color-mix(in srgb, var(--primary) 14%, transparent);
    color: var(--primary);
  }
  .cw-emotes-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(2.2rem, 1fr));
    gap: 0.25rem;
    overflow-y: auto;
  }
  .cw-emotes-grid button {
    border: none;
    background: transparent;
    padding: 0.25rem;
    cursor: pointer;
    border-radius: 0.4rem;
  }
  .cw-emotes-grid button:hover {
    background: color-mix(in srgb, var(--deep-text) 8%, transparent);
  }
  .cw-emotes-grid :global(img) {
    width: 100%;
    max-height: 2.1rem;
    object-fit: contain;
  }
  .cw-identity {
    display: flex;
    gap: 0.5rem;
    padding: 0.6rem 1rem;
    flex-wrap: wrap;
    border-top: 1px solid var(--line-divider, rgba(0, 0, 0, 0.08));
  }
  .cw-identity input {
    flex: 1;
    min-width: 7rem;
    border: 1px solid var(--line-divider, rgba(0, 0, 0, 0.15));
    border-radius: 0.5rem;
    padding: 0.45rem 0.6rem;
    font-size: 0.82rem;
    background: transparent;
    color: inherit;
    outline: none;
  }
  .cw-identity input:focus {
    border-color: var(--primary, #7f77dd);
  }
  .cw-composer {
    margin: 0.75rem;
    border: 1px solid var(--line-divider, rgba(0, 0, 0, 0.12));
    border-radius: 0.8rem;
    background: color-mix(in srgb, var(--deep-text) 3%, transparent);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    transition: border-color 0.15s;
  }
  .cw-composer:focus-within {
    border-color: color-mix(in srgb, var(--primary) 60%, transparent);
  }
  .cw-composer-input {
    border: none;
    background: transparent;
    color: var(--deep-text);
    font-size: 0.9rem;
    line-height: 1.6;
    padding: 0.75rem 0.9rem 0.25rem;
    resize: none;
    outline: none;
    font-family: inherit;
    min-height: 3rem;
    max-height: 10rem;
    scrollbar-width: thin;
  }
  .cw-composer-input::placeholder {
    color: var(--deep-text);
    opacity: 0.45;
  }
  .cw-composer-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.35rem 0.55rem 0.5rem;
  }
  .cw-composer-tools {
    display: flex;
    align-items: center;
    gap: 0.1rem;
    min-width: 0;
  }
  .cw-tool-btn {
    width: 2rem;
    height: 2rem;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    border: none;
    border-radius: 0.45rem;
    background: transparent;
    color: var(--deep-text);
    cursor: pointer;
    opacity: 0.75;
    flex: 0 0 auto;
  }
  .cw-tool-btn:hover {
    color: var(--primary);
    opacity: 1;
  }
  .cw-tool-btn.active {
    color: var(--primary);
    opacity: 1;
  }
  .cw-img-btn {
    cursor: pointer;
  }
  .cw-composer-hint {
    font-size: max(0.7rem, 11px);
    color: var(--deep-text);
    opacity: 0.5;
    margin-left: 0.4rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cw-composer-right {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex: 0 0 auto;
  }
  .cw-composer-count {
    font-size: max(0.7rem, 11px);
    color: var(--deep-text);
    opacity: 0.5;
    font-variant-numeric: tabular-nums;
  }
  .cw-send-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--primary);
    color: #fff;
    border: none;
    border-radius: 0.5rem;
    padding: 0.42rem 0.85rem;
    font-size: 0.82rem;
    cursor: pointer;
  }
  .cw-send-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  @media (max-width: 640px) {
    .cw-composer-hint {
      display: none;
    }
  }
  .cw-enter-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.85rem 1rem;
    border-top: 1px solid var(--line-divider, rgba(0, 0, 0, 0.08));
  }
  .cw-enter-btn {
    background: var(--primary, #7f77dd);
    color: #fff;
    border: none;
    border-radius: 0.5rem;
    padding: 0.55rem 1.4rem;
    font-size: 0.9rem;
    cursor: pointer;
    flex: 0 0 auto;
  }
  .cw-enter-bar span {
    font-size: 0.78rem;
    color: var(--deep-text, #888);
  }
</style>
