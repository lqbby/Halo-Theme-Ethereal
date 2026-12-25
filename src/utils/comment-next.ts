// Comment Next（PluginCommentNext v1.1.x）API 封装
// 用于「聊天室」页面把评论当消息用：拉取 / 发送 / 轮询。
// 后端端点：/apis/api.commentnext.xhhao.com/v1alpha1
//
// ⚠️ 关键约束（实测）：
//  - comments 接口必须带 version 参数（插件版本），否则 400。
//  - 评论是扁平结构（无嵌套回复），正好适配聊天消息流。
//  - 发送需要 captcha（插件内部用 altcha），骨架里 postComment 先留出接口，
//    实盘接入时要么复用插件内置验证码，要么在服务端代理。
import { fetchWithTimeout } from "./fetch-timeout";

const API_BASE = "/apis/api.commentnext.xhhao.com/v1alpha1";

/** Comment Next 插件版本（与 comment-widget 的 version 参数一致） */
export const CNEXT_VERSION = "1.1.1";

export interface CNextOwner {
  name?: string;
  displayName: string;
  kind: string; // Email / QQ / User ...
  /** 原文邮箱（后端算 email-hash）；与 Comment Next 评论表单一致 */
  email?: string;
  /** 个人网站 */
  website?: string;
  annotations?: Record<string, string>;
}

export interface CNextBadge {
  id?: string;
  label?: string;
  icon?: string;
  color?: string;
  title?: string;
}

export interface CNextComment {
  metadata: {
    name: string;
    creationTimestamp: string;
    version?: number;
  };
  spec: {
    raw: string;
    content: string;
    owner: CNextOwner;
    creationTime: string;
    approved: boolean;
    hidden: boolean;
    top?: boolean;
    ipLocation?: string;
    quoteReply?: string;
  };
  /** 顶层 owner：含 role（admin/member/anonymous）与 badges（勋章），由 Comment Next 计算 */
  owner?: {
    displayName: string;
    kind: string;
    role?: string;
    badges?: CNextBadge[];
    activeCommentCount?: number;
  };
  stats?: { upvote?: number };
}

export interface CNextPage {
  page: number;
  size: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  items: CNextComment[];
}

/** 聊天室挂载的 target（建议单独建一个隐藏 Page 作为「聊天室」） */
export interface ChatTarget {
  group: string; // content.halo.run
  kind: string; // Page
  name: string; // 聊天室页面的 metadata.name
}

export interface FetchCommentsOptions extends ChatTarget {
  page?: number;
  size?: number;
  /** 只取该时间点之后的新消息（轮询用） */
  since?: string;
}

/** 拉取消息列表（按时间倒序，最新在前） */
export async function fetchComments(
  opts: FetchCommentsOptions,
): Promise<CNextPage> {
  const params = new URLSearchParams({
    group: opts.group,
    kind: opts.kind,
    name: opts.name,
    version: CNEXT_VERSION,
    page: String(opts.page ?? 1),
    size: String(opts.size ?? 30),
    sort: "createdAt,desc",
  });
  const res = await fetchWithTimeout(
    `${API_BASE}/comments?${params.toString()}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) {
    throw new Error(`拉取消息失败（${res.status}）`);
  }
  const data = (await res.json()) as CNextPage;
  // 轮询时前端按 since 过滤（后端不一定支持 since）
  if (opts.since && data.items) {
    data.items = data.items.filter(
      (c) => c.spec.creationTime > (opts.since as string),
    );
  }
  return data;
}

export interface CNextEmote {
  text: string; // OwO 代码，插入文本用 [text]
  icon: string; // <img ...> HTML
}

export interface CNextEmoteGroup {
  provider: string; // OWO
  type: string; // image
  container: CNextEmote[];
}

/** 拉取表情（OwO 格式，按分组返回） */
export async function fetchEmotes(): Promise<Record<string, CNextEmoteGroup>> {
  const res = await fetchWithTimeout(
    `${API_BASE}/emotes?version=${CNEXT_VERSION}`,
    {
      credentials: "include",
      headers: { Accept: "application/json" },
    },
  );
  if (!res.ok) return {};
  return (await res.json()) as Record<string, CNextEmoteGroup>;
}

/**
 * 读 umami「实时在线访客数」。
 * 走公开分享流：GET {base}/api/share/{shareId} 换 token + websiteId，
 * 再带 x-umami-share-token 调 /api/websites/{id}/active。
 * 未配置 / 未开分享 / 网络异常时返回 null（调用方回退「最近活跃」）。
 */
export async function fetchUmamiActive(
  base: string,
  share: string,
): Promise<number | null> {
  if (!share) return null;
  // share 可能是完整 URL（https://host/share/xxx）或纯 ID，统一提取 base + id
  let origin = (base || "").replace(/\/$/, "");
  let shareId = share.trim();
  const m = shareId.match(/^(https?:\/\/[^/]+)\/share\/([^/?#]+)/);
  if (m) {
    origin = m[1];
    shareId = m[2];
  }
  if (!origin || !shareId) return null;
  try {
    const shareRes = await fetchWithTimeout(
      `${origin}/api/share/${encodeURIComponent(shareId)}`,
      { headers: { Accept: "application/json" } },
    );
    if (!shareRes.ok) return null;
    const shareData = (await shareRes.json()) as {
      token?: string;
      websiteId?: string;
    };
    if (!shareData.token || !shareData.websiteId) return null;
    const activeRes = await fetchWithTimeout(
      `${origin}/api/websites/${shareData.websiteId}/active`,
      {
        headers: {
          Accept: "application/json",
          "x-umami-share-token": shareData.token,
          // umami v3 必需：缺失则 401（分享上下文标记）
          "x-umami-share-context": "1",
        },
      },
    );
    if (!activeRes.ok) return null;
    const data = (await activeRes.json()) as { visitors?: number };
    return typeof data.visitors === "number" ? data.visitors : null;
  } catch {
    return null;
  }
}

/**
 * 上传图片（发给 Comment Next 的 uploads 接口）。
 * 匿名可传（配置里 allowAnonymousUpload=true，上限 2MB）；返回图片 URL。
 */
export async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetchWithTimeout(`${API_BASE}/uploads/-/images`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
    body: fd,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`图片上传失败（${res.status}）${t.slice(0, 120)}`);
  }
  const data = (await res.json()) as Record<string, unknown>;
  const pick = (o: unknown): string => {
    if (!o || typeof o !== "object") return "";
    const r = o as Record<string, unknown>;
    return (
      (typeof r.url === "string" && r.url) ||
      (typeof r.permalink === "string" && r.permalink) ||
      (typeof r.path === "string" && r.path) ||
      pick(r.data) ||
      pick(r.status) ||
      ""
    );
  };
  const url = pick(data);
  if (!url) throw new Error("图片上传成功但未返回地址");
  return url;
}

export interface CNextReaction {
  name: string;
  type?: string;
  value: string;
  label?: string;
  count?: number;
  selected?: boolean;
}

/** 常用反应（对齐 Comment Next 默认集） */
export const DEFAULT_REACTIONS: CNextReaction[] = [
  { name: "like", type: "EMOJI", value: "👍", label: "点赞" },
  { name: "love", type: "EMOJI", value: "❤️", label: "喜欢" },
  { name: "laugh", type: "EMOJI", value: "😂", label: "笑哭" },
  { name: "wow", type: "EMOJI", value: "😮", label: "惊讶" },
  { name: "sad", type: "EMOJI", value: "😢", label: "难过" },
  { name: "angry", type: "EMOJI", value: "😡", label: "生气" },
];

/** 切换一条评论的反应（点赞类） */
export async function toggleReaction(opts: {
  targetType?: "COMMENT" | "REPLY";
  group: string;
  kind: string;
  name: string;
  reaction: string;
}): Promise<void> {
  const res = await fetchWithTimeout(`${API_BASE}/target-reactions`, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      targetType: opts.targetType ?? "COMMENT",
      group: opts.group,
      kind: opts.kind,
      version: "v1alpha1",
      name: opts.name,
      reaction: opts.reaction,
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`反应失败（${res.status}）${t.slice(0, 120)}`);
  }
}

/* ============ 在线状态 / 已读回执（ethereal-companion 插件端点）============ */

const PRESENCE_BASE = "/apis/api.recent-comments.halo.run/v1alpha1";

export interface PresenceUser {
  id: string;
  displayName: string;
  avatar?: string;
  lastSeen?: number;
}

/** 上报一次在线心跳（建议 30s 一次）。 */
export async function sendHeartbeat(user: PresenceUser): Promise<void> {
  try {
    await fetchWithTimeout(`${PRESENCE_BASE}/presence/heartbeat`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(user),
    });
  } catch {
    /* 心跳失败静默 */
  }
}

/** 拉取当前在线用户（服务端 60s 内有心跳的）。 */
export async function fetchPresence(): Promise<PresenceUser[]> {
  try {
    const res = await fetchWithTimeout(`${PRESENCE_BASE}/presence`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: PresenceUser[] };
    return data.items ?? [];
  } catch {
    return [];
  }
}

/** 标记某条消息已读。 */
export async function markRead(opts: {
  messageName: string;
  userId: string;
  displayName: string;
}): Promise<void> {
  try {
    await fetchWithTimeout(`${PRESENCE_BASE}/receipts/read`, {
      method: "POST",
      credentials: "include",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(opts),
    });
  } catch {
    /* 静默 */
  }
}

/** 拉取某条消息的已读名单。 */
export async function fetchReceipts(
  messageName: string,
): Promise<{ id: string; displayName: string; readAt?: number }[]> {
  try {
    const res = await fetchWithTimeout(
      `${PRESENCE_BASE}/receipts?name=${encodeURIComponent(messageName)}`,
      { credentials: "include", headers: { Accept: "application/json" } },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: { id: string; displayName: string; readAt?: number }[];
    };
    return data.items ?? [];
  } catch {
    return [];
  }
}

export interface PostCommentOptions extends ChatTarget {
  content: string;
  owner: CNextOwner;
  /** altcha 验证码，视插件配置而定（allow-anonymous 时可能必填） */
  captchaCode?: string;
}

/**
 * 发送一条消息（创建评论）。
 * ⚠️ 骨架默认实现，实盘需处理 captcha / CSRF；失败时抛错由上层提示。
 */
export async function postComment(
  opts: PostCommentOptions,
): Promise<CNextComment> {
  // 登录用户走 console 接口（Halo 识别 session，owner.role=admin/member）；
  // 匿名走 public 接口（只带填写的 owner 信息）。
  const loggedIn = opts.owner?.kind === "User";
  const apiPath = loggedIn
    ? "/apis/api.console.halo.run/v1alpha1/comments"
    : "/apis/api.halo.run/v1alpha1/comments";
  const body: Record<string, unknown> = {
    raw: opts.content,
    content: opts.content,
    allowNotification: true,
    hidden: false,
    subjectRef: {
      group: opts.group,
      kind: opts.kind,
      name: opts.name,
    },
  };
  // 登录用户不传 owner，由 Halo 以当前登录账号填充（role 自动为 admin/member）
  if (!loggedIn) body.owner = opts.owner;
  const res = await fetchWithTimeout(apiPath, {
    method: "POST",
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`发送失败（${res.status}）${text.slice(0, 160)}`);
  }
  return (await res.json()) as CNextComment;
}

/**
 * 简易轮询：每 intervalMs 拉一次最新消息，回调增量。
 * 返回取消函数。页面隐藏（document.hidden）时自动跳过，省流量。
 */
export function startPolling(
  opts: ChatTarget,
  intervalMs: number,
  onNew: (items: CNextComment[]) => void,
): () => void {
  let lastTime = "";
  let timer: ReturnType<typeof setInterval> | null = null;
  let stopped = false;
  let inFlight = false;

  const tick = async () => {
    if (
      stopped ||
      inFlight ||
      (typeof document !== "undefined" && document.hidden)
    )
      return;
    inFlight = true;
    try {
      const page = await fetchComments({
        ...opts,
        page: 1,
        size: 30,
        since: lastTime || undefined,
      });
      if (page.items.length > 0) {
        lastTime = page.items[0].spec.creationTime;
        onNew(page.items);
      }
    } catch {
      /* 网络抖动忽略，下一轮再试 */
    } finally {
      inFlight = false;
    }
  };

  tick();
  timer = setInterval(tick, intervalMs);
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
  };
}
