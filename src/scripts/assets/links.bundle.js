import { guardOnce } from "../../utils/once";
import {
  lockPageScroll,
  resetPageScrollLock,
  unlockPageScroll,
} from "../../utils/scroll-lock";
import { copyText } from "../../utils/clipboard";
import { toast } from "../../utils/toast";
import { fetchWithTimeout } from "../../utils/fetch-timeout";
// #7：i18n 统一到 src/utils/i18n（与 Layout 注入的 __etherealI18n 同源同义，
// 直接读 window.i18nResources，不依赖全局助手已注入）
import { t } from "../../utils/i18n";
// 友链页脚本合并（构建产物：public/assets/links.bundle.js，源码在 src/scripts/assets/，esbuild 编译，勿手改产物）
// 由 requirements / collapse / copy / link-apply / random-visit / link-filter 合并，各 IIFE 守卫独立保留；
// link-apply 与 random-visit 的原 th:if 门控移除，改由内部守卫（元素不存在即不绑定/不执行）

// 渲染友链须知和免责申明列表
(function () {
  function render() {
    var lists = document.querySelectorAll(
      ".requirements-list, .disclaimer-list",
    );
    lists.forEach(function (list) {
      if (list.dataset.rendered) return;
      list.dataset.rendered = "true";
      var text = list.getAttribute("data-text");
      if (text) {
        var lines = text.split("\n");
        lines.forEach(function (line) {
          if (line.trim()) {
            var li = document.createElement("li");
            li.textContent = line.trim();
            list.appendChild(li);
          }
        });
      }
    });
  }

  // 初始化
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }

  // 换页后重新渲染由 SwupScriptsPlugin 重执行覆盖；
  // 原 swup:contentReplaced 监听删除（v3 事件名从未触发）。
})();

// 折叠面板交互（平滑展开/收起动画）
(function () {
  function init() {
    document.querySelectorAll(".collapse-content").forEach(function (c) {
      if (c.dataset.transitionBound) return;
      c.dataset.transitionBound = "true";
      c.style.transition = "max-height 0.35s ease";
      c.addEventListener("transitionend", function (e) {
        if (e.propertyName === "max-height") {
          if (c.classList.contains("open")) {
            c.style.overflow = "visible";
            c.style.maxHeight = "";
          }
        }
      });
    });

    var headers = document.querySelectorAll("[data-collapse-target]");
    headers.forEach(function (header) {
      if (header.dataset.collapseBound) return;
      header.dataset.collapseBound = "true";

      header.addEventListener("click", function () {
        var targetId = header.getAttribute("data-collapse-target");
        var content = document.getElementById(targetId);
        var icon = header.querySelector(".collapse-icon");
        if (!content) return;

        var isOpen = content.classList.contains("open");

        document
          .querySelectorAll(".collapse-content.open")
          .forEach(function (c) {
            if (c !== content) {
              closePanel(c);
              var otherIcon = (
                c.parentElement || c.closest(".collapse-item")
              ).querySelector(".collapse-icon");
              if (otherIcon) otherIcon.classList.remove("is-expanded");
            }
          });

        if (!isOpen) {
          openPanel(content, icon);
        } else {
          closePanel(content, icon);
        }
      });
    });

    document.querySelectorAll(".collapse-content.open").forEach(function (c) {
      c.style.maxHeight = c.scrollHeight + "px";
      c.style.overflow = "visible";
    });
    document
      .querySelectorAll(".collapse-content:not(.open)")
      .forEach(function (c) {
        c.style.maxHeight = "0px";
        c.style.overflow = "hidden";
      });
  }

  function openPanel(content, icon) {
    content.style.overflow = "hidden";
    content.classList.add("open");
    content.style.maxHeight = content.scrollHeight + "px";
    if (icon) icon.classList.add("is-expanded");
  }

  function closePanel(content, icon) {
    var currentHeight = content.scrollHeight;
    content.style.overflow = "hidden";
    if (currentHeight <= 0) {
      content.style.maxHeight = "0px";
      content.classList.remove("open");
      if (icon) icon.classList.remove("is-expanded");
      return;
    }
    content.style.maxHeight = currentHeight + "px";
    content.offsetHeight;
    content.style.maxHeight = "0px";
    content.classList.remove("open");
    if (icon) icon.classList.remove("is-expanded");
  }

  // 初始化
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Swup 页面切换后重新初始化
  // 换页后重新初始化由 SwupScriptsPlugin 重执行覆盖；
  // 原 swup:contentReplaced 监听删除（v3 事件名从未触发）。
})();

// 复制功能
(function () {
  function init() {
    var buttons = document.querySelectorAll(".copy-btn");
    buttons.forEach(function (btn) {
      if (btn.dataset.copyBound) return;
      btn.dataset.copyBound = "true";

      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy-text");
        if (!text) {
          var container = btn.closest(".flex");
          if (container) {
            var link = container.querySelector("a");
            if (link) {
              text = link.href || link.textContent;
            }
          }
        }

        if (text) {
          text = text.trim();
          var iconSpan = btn.querySelector(
            ".icon-\\[material-symbols--content-copy-outline-rounded\\]",
          );
          var originalClasses = iconSpan ? iconSpan.className : "";
          // 复制按钮含「复制」文字 span（CopyButton.astro，非图标 span），需同步
          // 切换为「已复制」反馈，否则只有图标变对勾、文字静止（视觉反馈缺失）。
          var spans = btn.querySelectorAll("span");
          var labelSpan = null;
          for (var i = 0; i < spans.length; i++) {
            if (spans[i] !== iconSpan) labelSpan = spans[i];
          }
          var originalText = labelSpan ? labelSpan.textContent : "";

          if (iconSpan)
            iconSpan.className =
              "icon-[material-symbols--check-rounded] text-sm";
          if (labelSpan) labelSpan.textContent = "已复制";
          btn.disabled = true;
          btn.classList.add("text-(--primary)");

          function restore() {
            setTimeout(function () {
              if (iconSpan) iconSpan.className = originalClasses;
              if (labelSpan) labelSpan.textContent = originalText;
              btn.disabled = false;
              btn.classList.remove("text-(--primary)");
            }, 2000);
          }

          // #5：统一到 copyText（Clipboard API + execCommand 兜底）；
          // restore 无论成败都要跑，仅失败时告警
          copyText(text).then(function (ok) {
            if (ok) {
              toast(t("post.copied", "已复制!"), "success");
            } else {
              console.warn("[Copy] Clipboard write failed");
              toast(t("common.copyFailed", "复制失败"), "error");
            }
            restore();
          });
        }
      });
    });
  }

  // 初始化
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Swup 页面切换后重新初始化
  // 换页后重新绑定由 SwupScriptsPlugin 重执行覆盖；
  // 原 swup:contentReplaced 监听删除（v3 事件名从未触发）。
})();

// 申请友链 - 模态框交互 + REST API 提交
// 事件委托，兼容 Swup 无刷新切换；模态框 HTML 由 links 页面渲染
(function () {
  var API_BASE = "/apis/api.link.halo.run/v1alpha1/link-applications";

  // 稳定错误类型 → 展示文案（依据 plugin-links 文档按 status + type 判断）
  var ERROR_MESSAGES = {
    "400 https://halo.run/probs/invalid-link-application":
      "请检查申请内容是否填写正确",
    "400 https://halo.run/probs/invalid-link-application-captcha":
      "验证码错误或已过期，请重新输入",
    "403 https://halo.run/probs/link-application-disabled": "友链申请暂未开放",
    "409 https://halo.run/probs/duplicate-link-application":
      "该链接已经提交过申请，请勿重复提交",
    "409 https://halo.run/probs/link-application-capacity-reached":
      "待审核申请已满，请稍后再试",
    "429 https://halo.run/probs/request-not-permitted":
      "提交过于频繁，请稍后再试",
    "503 https://halo.run/probs/link-application-unavailable":
      "服务暂时不可用，请稍后再试",
  };

  var DEFAULT_ERROR = "暂时无法提交，请稍后再试";

  // 状态挂 window 共享：本脚本会被 SwupScriptsPlugin 在换页时克隆重执行，
  // 新闭包必须操作同一份状态（监听器只在首次执行绑定一次，见文末守卫），
  // 否则多个各持独立 state 的闭包会同时响应同一事件（重复提交/重复刷新验证码）。
  var state =
    window.__linkApplyState ||
    (window.__linkApplyState = {
      challengeId: null,
      submitting: false,
      // 点击冷却：防止连点刷出并发请求触发插件限流
      captchaCooldownUntil: 0,
      // 验证码是否已加载过：仅首次打开自动加载，之后打开面板不刷新，手动点击图片才刷新
      captchaLoaded: false,
    });

  function getModal() {
    return document.getElementById("link-apply-modal");
  }

  // 将模态框挂载到 <body> 下：
  // swup-container 内 #content-wrapper 的 onload-animation 动画使用了 translate 属性，
  // translate 会创建包含块，导致 position: fixed 相对内容区而非视口定位（弹出位置错误）。
  // 挂到 body 后 fixed 恢复正常，与分享/打赏/外链模态框的处理方式一致。
  function mountModalToBody() {
    var modal = document.getElementById("link-apply-modal");
    if (modal && modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
  }

  // 获取 / 刷新验证码：每次获取都产生新的挑战，旧的挑战自动失效
  function refreshCaptcha() {
    // 1.5 秒点击冷却，防止连点刷出并发请求触发插件限流
    var now = Date.now();
    if (now < state.captchaCooldownUntil) return;
    state.captchaCooldownUntil = now + 1500;

    fetchWithTimeout(API_BASE + "/captcha", {
      method: "POST",
      credentials: "omit",
    })
      .then(function (res) {
        // 插件对验证码生成限流（每 IP 每分钟 10 次），直接给简单提示
        if (res.status === 429) {
          toast("操作太频繁，稍后再试", "error");
          throw new Error("captcha-rate-limited");
        }
        if (!res.ok) throw new Error("captcha unavailable");
        return res.json();
      })
      .then(function (payload) {
        state.challengeId = payload.challengeId || null;
        state.captchaLoaded = true;
        var img = document.getElementById("link-apply-captcha-img");
        if (img) {
          if (payload.image) {
            img.setAttribute("src", payload.image);
          } else {
            img.removeAttribute("src");
          }
        }
        var code = document.getElementById("link-apply-captcha-code");
        if (code) code.value = "";
      })
      .catch(function (err) {
        state.challengeId = null;
        var img = document.getElementById("link-apply-captcha-img");
        // 移除 src 后由 CSS 隐藏图片，不显示破图图标
        if (img) img.removeAttribute("src");
        // 限流提示已在 429 分支给出，此处不再覆盖
        if (!err || err.message !== "captcha-rate-limited") {
          toast("验证码加载失败，请稍后重试", "error");
        }
      });
  }

  function openModal() {
    var modal = getModal();
    if (!modal || state.submitting) return;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    lockPageScroll();
    // 仅在首次打开时自动加载验证码，之后打开保留上次验证码不刷新
    if (!state.captchaLoaded) refreshCaptcha();
    var input = modal.querySelector('input[name="displayName"]');
    if (input) {
      setTimeout(function () {
        input.focus();
      }, 50);
    }
  }

  function closeModal() {
    var modal = getModal();
    if (!modal || state.submitting || !modal.classList.contains("is-open")) {
      return;
    }
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    unlockPageScroll();
    // 保留验证码与挑战 ID：再次打开时直接沿用，不重新请求；点击图片刷新才更新
  }

  function setSubmitting(submitting) {
    state.submitting = submitting;
    var submitBtn = document.getElementById("link-apply-submit");
    var closeBtn = document.getElementById("link-apply-close");
    if (submitBtn) {
      submitBtn.disabled = submitting;
      var text = submitBtn.querySelector(".link-apply-submit-text");
      if (text) text.textContent = submitting ? "提交中..." : "提交申请";
    }
    if (closeBtn) closeBtn.disabled = submitting;
  }

  function submitApplication() {
    var form = document.getElementById("link-apply-form");
    if (!form || state.submitting) return;

    var url = form.elements.url.value.trim();
    var displayName = form.elements.displayName.value.trim();
    var captchaCode = form.elements.captchaCode.value.trim();

    if (!url || !displayName) {
      toast("请填写必填项（网站地址、网站名称）", "error");
      return;
    }
    if (!captchaCode) {
      toast("请输入验证码", "error");
      return;
    }
    if (!state.challengeId) {
      toast("验证码加载失败，请点击验证码重试", "error");
      return;
    }

    // 每行一个 RSS 地址 → 字符串数组
    var feedUrls = (form.elements.feedUrls.value || "")
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);

    var payload = {
      url: url,
      displayName: displayName,
      logo: form.elements.logo.value.trim(),
      description: form.elements.description.value.trim(),
      email: form.elements.email.value.trim(),
      backlink: form.elements.backlink.value.trim(),
      feedUrls: feedUrls,
      challengeId: state.challengeId,
      captchaCode: captchaCode,
    };

    setSubmitting(true);

    fetchWithTimeout(API_BASE, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (res) {
        if (res.status === 201) {
          toast("申请已提交，请等待审核", "success");
          form.reset();
          return;
        }
        return res
          .json()
          .then(function (problem) {
            var key = problem.status + " " + problem.type;
            var text =
              ERROR_MESSAGES[key] ||
              (problem.detail ? String(problem.detail) : "") ||
              DEFAULT_ERROR;
            toast(text, "error");
          })
          .catch(function () {
            toast(DEFAULT_ERROR, "error");
          });
      })
      .catch(function () {
        toast(DEFAULT_ERROR, "error");
      })
      .finally(function () {
        setSubmitting(false);
        // 验证码挑战每次提交都会被消费，无论成败都重新获取
        refreshCaptcha();
      });
  }

  // document 级监听器只绑一次（防重执行后多闭包重复响应，见文件头 state 注释）
  if (!guardOnce("link-apply")) {
    // 点击事件委托（兼容 Swup 重建 DOM）
    document.addEventListener("click", function (e) {
      var target = e.target;
      if (!(target instanceof Element)) return;

      if (target.closest("#link-apply-btn")) {
        e.preventDefault();
        openModal();
        return;
      }
      if (target.closest("#link-apply-close")) {
        closeModal();
        return;
      }
      if (target.closest("#link-apply-backdrop")) {
        closeModal();
        return;
      }
      if (target.closest("#link-apply-captcha-img")) {
        e.preventDefault();
        refreshCaptcha();
        return;
      }
    });

    // 表单提交委托
    document.addEventListener("submit", function (e) {
      var form = e.target;
      if (form && form.id === "link-apply-form") {
        e.preventDefault();
        submitApplication();
      }
    });

    // Esc 关闭
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });

    // 换页后重置状态：模态框挂载在 body 下、不随 Swup 容器替换。
    // 用 @swup/astro 文档化的 astro:after-swap（每次换页后分发）替代原
    // swup:contentReplaced 监听——那是 Swup v3 事件名，v4 分发 swup:{hook}，从未触发。
    document.addEventListener("astro:after-swap", function () {
      resetPageScrollLock();
      state.submitting = false;
      state.challengeId = null;
      // 页面切换后模态框 DOM 被重建（图片无 src），需重新加载验证码
      state.captchaLoaded = false;
      // 新页面若仍渲染了申请模态框（links 页面），重新挂载到 body
      mountModalToBody();
      // 离开 links 页面时，清理残留的模态框 DOM
      if (!document.getElementById("link-apply-btn")) {
        var modal = document.getElementById("link-apply-modal");
        if (modal) modal.remove();
      }
    });
  }

  // 首次加载时将模态框挂载到 body（换页场景由上方 astro:after-swap 覆盖）
  mountModalToBody();
})();

// 随机访问友链 - 从页面已渲染的友链卡片中随机选择
// 事件委托，不受 Swup 无刷新切换影响
// 点击后图标匀速旋转 1.5 秒再执行随机跳转，增加趣味性
(function () {
  // 只绑定一次：本脚本在 links 页面内（Swup 容器），每次进出该页都会被
  // SwupScriptsPlugin 克隆重执行——不守卫则多个闭包各持独立 spinning 标志，
  // 换页 N 次后一次点击会触发 N 个委托、打开 N 个随机链接。
  if (guardOnce("random-visit")) return;

  var SPIN_DELAY = 1500; // 旋转等待时长（ms）
  var spinning = false; // 防止重复点击
  var spinTimer = null;

  // 通过临时 <a> 元素点击，让外链跳转模态框拦截
  function openViaAnchor(url) {
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // 停止旋转，恢复按钮
  function stopSpin(btn) {
    spinning = false;
    if (spinTimer) {
      clearTimeout(spinTimer);
      spinTimer = null;
    }
    btn.classList.remove("spinning");
    var label = btn.querySelector(".random-visit-label");
    if (label) label.textContent = t("page.links.randomVisit", "随机访问");
  }

  // 旋转动画：匀速慢转（1s/圈，由 CSS 默认值控制），到时执行跳转
  function startSpin(btn, callback) {
    btn.classList.add("spinning");
    var label = btn.querySelector(".random-visit-label");
    if (label) label.textContent = t("page.links.drawing", "抽取中...");
    spinTimer = setTimeout(function () {
      spinTimer = null;
      // Swup 换页后旧按钮已脱离文档：复位旋转态并跳过回调，避免卡死或误开标签
      if (!btn.isConnected) {
        stopSpin(btn);
        return;
      }
      callback();
    }, SPIN_DELAY);
  }

  // 换页时若旋转计时器仍挂起，清掉并复位（避免旧回调在新页误触发）
  document.addEventListener("astro:after-swap", function () {
    if (spinTimer) {
      clearTimeout(spinTimer);
      spinTimer = null;
      spinning = false;
    }
  });

  // 从页面已渲染的友链卡片中收集链接。
  // 友链 <a> 带 data-link-group（分组显示名），与后台「随机访问分组」填写的名称一致，
  // 避免 REST API group 参数（匹配 metadata.name）与显示名不匹配的问题。
  function collectUrls(btn) {
    var allowed = (btn.getAttribute("data-random-groups") || "").trim();
    var groups = null;
    if (allowed) {
      groups = allowed
        .split(/[\n,]/)
        .map(function (g) {
          return g.trim();
        })
        .filter(Boolean);
    }

    var urls = [];
    var anchors = document.querySelectorAll("a[data-link-group]");
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      if (!a.href) continue;
      if (groups && groups.indexOf(a.getAttribute("data-link-group")) === -1) {
        continue;
      }
      // 只收集 http/https 链接（a.href property 已解析为绝对 URL），
      // javascript: 等危险 scheme 不进随机访问池
      if (!/^https?:\/\//i.test(a.href)) continue;
      urls.push(a.href);
    }
    return urls;
  }

  // 执行随机访问
  function doRandomVisit(btn) {
    var urls = collectUrls(btn);
    if (urls.length === 0) {
      toast(t("page.links.noRandomLinks", "暂无可随机访问的友链"), "info");
      stopSpin(btn);
      return;
    }
    openViaAnchor(urls[Math.floor(Math.random() * urls.length)]);
    stopSpin(btn);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("#random-visit-btn");
    if (!btn || spinning) return;

    spinning = true;
    startSpin(btn, function () {
      doRandomVisit(btn);
    });
  });
})();

// 友链就地筛选（搜索框 + 分组胶囊）：点击/输入即就地刷新卡片列表，不跳转、不重载。
// 交互参考 cuteleaf/friends 的 friend-filter 自定义元素（点击分类胶囊就地重渲染 + 淡入）。
// 关键设计：
//  - 分组筛选完全在客户端做 ⇒ 全部分组恒渲染（links.astro 已去掉 param.group 的 SSR 过滤），
//    任何过滤状态都能就地还原，不受 URL 参数影响。
//  - 卡片 = a[data-link-group]，分组区 = section[data-link-section]，均由 SSR 输出。
//  - 事件委托 + guardOnce：Swup 换页后 DOM 重建，委托依然生效，逻辑只绑一次；
//    换页后靠 astro:after-swap 把新页面重置回初始态（全部 + 空搜索）。
(function () {
  // 只绑一次：同 random-visit，不守卫会让多个闭包各持状态重复响应。
  if (guardOnce("link-filter")) return;

  // 「全部」胶囊的哨兵值（与 SSR 的 data-link-group-filter="__all__" 对应）
  var ALL = "__all__";

  // 激活态样式由页面级 CSS 的 .link-chip.is-active 承担（见 links.astro <style is:global>），
  // 这里只维护状态钩子与 aria-pressed。
  function filterEl() {
    return document.getElementById("links-filter");
  }

  function setActive(btn) {
    var filter = filterEl();
    if (!filter) return;
    var chips = filter.querySelectorAll("[data-link-group-filter]");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i] === btn;
      chips[i].classList.toggle("is-active", on);
      chips[i].setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function currentGroup() {
    var filter = filterEl();
    if (!filter) return ALL;
    var active = filter.querySelector("[data-link-group-filter].is-active");
    return active ? active.getAttribute("data-link-group-filter") : ALL;
  }

  // animate：true 才重播卡片入场动画（用户点击/输入触发）；
  // 初次挂载为 false，避免与页面 .onload-animation 的入场动画打架。
  function applyFilter(animate) {
    var grid = document.getElementById("links-grid");
    if (!grid) return;

    var group = currentGroup();
    var input = document.getElementById("links-search");
    var query = ((input && input.value) || "").trim().toLowerCase();

    var sections = grid.querySelectorAll("[data-link-section]");
    var visibleTotal = 0;
    // 🔴 两趟走（原先每张卡 `void card.offsetWidth` ⇒ N 次 reflow）：
    // 循环内只「移除类 + 收集要播的卡」→ 全部遍历完一次强制回流 → 统一加类。
    var toEnter = [];

    for (var s = 0; s < sections.length; s++) {
      var section = sections[s];
      var groupName = section.getAttribute("data-link-section") || "";
      var groupOk = group === ALL || group === groupName;
      var cards = section.querySelectorAll("a[data-link-group]");
      var shown = 0;

      for (var c = 0; c < cards.length; c++) {
        var card = cards[c];
        // 命中范围 = 卡片全文（名称/描述/URL）+ 所属分组名
        // （等价参考页的 name / desc / tags 三路匹配）
        var haystack = (
          (card.textContent || "") +
          " " +
          groupName
        ).toLowerCase();
        var match = groupOk && (!query || haystack.indexOf(query) !== -1);

        if (match) {
          card.style.display = "";
          card.classList.remove("link-card-enter");
          if (animate) {
            toEnter.push(card);
          }
          shown++;
        } else {
          card.style.display = "none";
          card.classList.remove("link-card-enter");
        }
      }

      section.style.display = groupOk && shown > 0 ? "" : "none";
      visibleTotal += shown;
    }

    if (toEnter.length) {
      void toEnter[0].offsetWidth; // 一次强制回流，让所有卡的动画从头重播
      for (var t = 0; t < toEnter.length; t++) {
        toEnter[t].classList.add("link-card-enter");
      }
    }

    var clearBtn = document.getElementById("links-search-clear");
    if (clearBtn) clearBtn.classList.toggle("hidden", !query);

    var empty = document.getElementById("links-empty");
    if (empty) empty.classList.toggle("hidden", visibleTotal > 0);
  }

  // 重置为新页面初始态：首个胶囊 =「全部」（SSR 默认），搜索清空
  function reset() {
    var filter = filterEl();
    if (!filter) return;
    var chips = filter.querySelectorAll("[data-link-group-filter]");
    if (!chips.length) return;
    setActive(chips[0]);
    var input = document.getElementById("links-search");
    if (input) input.value = "";
    applyFilter(false);
  }

  document.addEventListener("click", function (e) {
    var target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest("#links-search-clear")) {
      e.preventDefault();
      var input = document.getElementById("links-search");
      if (input) {
        input.value = "";
        input.focus();
      }
      applyFilter(true);
      return;
    }
    var btn = target.closest("[data-link-group-filter]");
    if (!btn) return;
    var filter = filterEl();
    if (!filter || !filter.contains(btn)) return;
    e.preventDefault();
    setActive(btn);
    applyFilter(true);
  });

  document.addEventListener("input", function (e) {
    var target = e.target;
    if (!target || target.id !== "links-search") return;
    applyFilter(true);
  });

  // 初始化
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", reset);
  } else {
    reset();
  }

  // 换页后重置（SwupScriptsPlugin 会重执行本脚本，但已被 guardOnce 拦下 ⇒ 靠此监听每次重新应用）
  document.addEventListener("astro:after-swap", reset);
})();

// 页头「申请友链」锚点钮：平滑滚到申请流程卡片顶部。
// 捕获阶段拦截：Swup 的点击委托挂在 document 冒泡阶段且按元素顶边滚动（不认偏移），
// 不拦住会被它再滚一次并压到固定导航栏下方。（上游 2419fc3）
(function () {
  if (window.__linkApplyAnchorBound) return;
  window.__linkApplyAnchorBound = true;

  // 与 moment.astro 的 #comment 落位同口径：导航栏 4.5rem + 1.5rem 留白
  var NAV_OFFSET = 6 * 16;

  document.addEventListener(
    "click",
    function (e) {
      var target = e.target;
      if (!(target instanceof Element)) return;
      if (!target.closest("#link-apply-anchor")) return;
      var flow = document.getElementById("link-apply-flow");
      if (!flow) return;
      e.preventDefault();
      e.stopPropagation();
      window.scrollTo({
        top: Math.max(
          0,
          flow.getBoundingClientRect().top + window.scrollY - NAV_OFFSET,
        ),
        behavior: "smooth",
      });
    },
    true,
  );
})();
