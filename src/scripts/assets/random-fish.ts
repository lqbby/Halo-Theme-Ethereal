// @ts-nocheck —— 从 MainGridLayout.astro 内联脚本迁入（保持 ES5 原样，不做类型改造）
// 注意：@ts-nocheck 必须在文件最顶端（任何 import 之前）才生效。
import { onSwupHook } from "../../utils/once";
// #7：i18n 统一到 src/utils/i18n（与 Layout 注入的 __etherealI18n 同源同义，
// 直接读 window.i18nResources，不依赖全局助手已注入）
import { t } from "../../utils/i18n";
import { toast } from "../../utils/toast";
// 随机钓鱼 - 点击按钮鱼钩摇摆 1.5 秒后随机跳转朋友圈文章
// 放到 swup-container 外部 + 事件委托，保证直接访问和 Swup 导航都生效
// 构建产物：public/assets/random-fish.js（esbuild 编译，勿手改产物）
(function () {
  var SPIN_DELAY = 1500; // 摇摆等待时长（ms）
  var spinning = false; // 防止重复点击
  var swingTimer = null;

  // 只接受解析后协议为 http(s) 的链接（站内相对路径解析后同样放行）
  function safeHref(href) {
    if (!href || href === "#") return "";
    try {
      var url = new URL(href, location.href);
      return url.protocol === "http:" || url.protocol === "https:"
        ? url.href
        : "";
    } catch (e) {
      return "";
    }
  }

  // 收集当前页面已渲染的朋友圈文章链接（兼容不同朋友圈插件标题类名）
  function getUrls() {
    var links = document.querySelectorAll(
      ".friends-item-title, .moment-item-title, .friend-item-title",
    );
    var urls = [];
    for (var i = 0; i < links.length; i++) {
      var href = safeHref(links[i].getAttribute("href"));
      if (href) urls.push(href);
    }
    return urls;
  }

  // 停止摇摆，恢复按钮
  function stopSwing(btn) {
    spinning = false;
    if (swingTimer) {
      clearTimeout(swingTimer);
      swingTimer = null;
    }
    btn.classList.remove("spinning");
    var label = btn.querySelector(".random-fish-label");
    if (label) label.textContent = t("page.friends.randomFish", "随机钓鱼");
  }

  // 鱼钩摇摆动画
  function startSwing(btn, callback) {
    var icon = btn.querySelector(".random-fish-icon");
    var label = btn.querySelector(".random-fish-label");
    btn.classList.add("spinning");
    if (label) label.textContent = t("page.friends.fishing", "正在钓...");
    if (icon) icon.style.setProperty("--swing-duration", "0.5s");
    swingTimer = setTimeout(function () {
      swingTimer = null;
      // Swup 换页后旧按钮已脱离文档：复位摇摆态并跳过回调，避免卡死或误触发
      // fetchFriendUrls/遮罩/swup.navigate（旧计时器不跨换页清理的兜底）。
      if (!btn.isConnected) {
        stopSwing(btn);
        return;
      }
      callback();
    }, SPIN_DELAY);
  }

  // 换页时若摇摆计时器仍挂起，清掉并复位（避免旧回调在新页误触发）
  window.addEventListener("astro:after-swap", function () {
    if (swingTimer) {
      clearTimeout(swingTimer);
      swingTimer = null;
      spinning = false;
    }
  });

  // 移除跳转遮罩（幂等：不存在时 no-op）
  function removeOverlay() {
    var ov = document.getElementById("random-fish-overlay");
    if (ov) ov.remove();
  }

  // ─────────── 【1.4.64 修复】遮罩清理的三层保险 ───────────
  // 症状：首页点鱼钩 → 遮罩「正在前往神秘区域」→ 跳到别处 → 返回，遮罩还在。
  // 真机时间线（CDP + MutationObserver 实测，2026-09-11）：
  //   +1777ms  OVERLAY_ADDED
  //   +2280ms  NAVIGATE_CALLED https://www.nanzhiy.cn/archives/NVObtSwG   ← 跨域！
  //   +2739ms  PAGEHIDE persisted=true      ← 带着遮罩进 bfcache（全程无 OVERLAY_REMOVED）
  //   +12131ms PAGESHOW persisted=true      ← 返回时 bfcache 原样恢复 → 遮罩重现
  // 根因两条（都不是 CDN 缓存，是**浏览器 bfcache**）：
  //   ① 朋友圈插件聚合的是**外站** RSS 条目 —— 实测该站 59/59 条候选全是跨域 URL。
  //      Swup 只接管同源导航，喂它跨域 URL 时连 visit:start 都不触发（实测），
  //      浏览器直接整页跳转 ⇒ 原代码唯一清理点 visit:end **永不执行**。
  //   ② 遮罩挂在 document.body 上，而 Swup 只替换 #swup-container ⇒ 一旦漏清就永久残留，
  //      且会被 bfcache 连文档一起存档（pagehide 时 DOM 什么样，返回时就什么样）。
  // 契约：**「页面即将隐藏」和「页面重新显示」两个时刻，文档内都必须没有遮罩。**
  //   - pagehide：治本。在页面被冻进 bfcache 之前清掉，快照就是干净的。
  //   - pageshow：兜底。万一快照已被存脏（旧版本遗留 / pagehide 未跑到），恢复时立刻抹掉。
  // 两者都幂等，且对正常加载/导航是 no-op。
  window.addEventListener("pagehide", removeOverlay);
  window.addEventListener("pageshow", removeOverlay);

  // 显示「正在前往神秘区域」跳转遮罩（符合 Ethereal 空灵主题）
  function showGoOverlay() {
    if (document.getElementById("random-fish-overlay")) return;
    var ov = document.createElement("div");
    ov.id = "random-fish-overlay";
    ov.className = "random-fish-overlay";
    ov.innerHTML =
      '<div class="random-fish-overlay-card">' +
      '<svg class="random-fish-overlay-icon" viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" stroke="none"/></svg>' +
      '<span class="random-fish-overlay-text">正在前往神秘区域</span>' +
      "</div>";
    document.body.appendChild(ov);
    // 双 rAF 确保淡入过渡生效
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        ov.classList.add("show");
      });
    });
  }

  // 随机挑一篇并打开
  // newTab=true（朋友圈页内，摇摆期间仍在激活窗口）→ 新标签打开（走外链模态框拦截）
  // newTab=false（fetch 异步回调后，新标签易被弹窗拦截）→ 先显示跳转动画，再同标签导航，保证必跳
  function openRandom(urls, btn, newTab) {
    var chosen = urls[Math.floor(Math.random() * urls.length)];
    // 新标签打开：朋友圈页内点击（newTab=true）始终新标签打开，让当前窗口留在
    // 朋友圈页。站内链接是根相对路径（如 /friends/...），原 /^https?:\/\//
    // 判定永远不进、导致「新标签」意图被下方同标签 SPA 导航分支静默吞掉，此处放行。
    if (newTab) {
      var a = document.createElement("a");
      a.href = chosen;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      showGoOverlay();
      setTimeout(function () {
        // 同源判定：只有同源目标才交给 Swup 做 SPA 导航。
        // 跨域目标 Swup 接管不了（实测连 visit:start 都不触发就整页跳转），
        // 喂给它毫无意义且会白挂一个永不消费的 visit:end 处理器（每次点击累积）。
        var sameOrigin = true;
        try {
          sameOrigin =
            new URL(chosen, location.href).origin === location.origin;
        } catch (e) {
          sameOrigin = false;
        }

        if (sameOrigin) {
          // ⚠️ 注册必须在 navigate() **之前**：navigate() 里若走极速路径（预取命中），
          //    visit:end 可能在返回值落定前就已派发，晚注册直接漏掉本次清理（时序竞态）。
          onSwupHook("visit:end", "random-fish", removeOverlay, { once: true });
          // 兜底：任何异常路径（visit 被中止 / 目标不可达 / 图片级失败）都不许把遮罩
          // 永久留在文档里。3s 后无条件清理；正常路径下 handler 已先跑过，此处是幂等 no-op。
          setTimeout(removeOverlay, 3000);
          if (window.swup && window.swup.navigate) window.swup.navigate(chosen);
          else window.location.href = chosen;
        } else {
          // 跨域：直接整页跳转。遮罩由 pagehide（跳转时）/ pageshow（返回恢复时）兜底清理，
          // 不依赖 visit:end —— 跨域根本不会产生 Swup visit。
          window.location.href = chosen;
        }
      }, 500);
    }
    stopSwing(btn);
  }

  // 当前页无朋友圈文章（不在朋友圈页）时：抓取朋友圈页 HTML 解析文章链接，
  // 保证首页等任意页面点击钩子都能直接随机到一篇朋友圈文章（无需先跳转页面）
  function fetchFriendUrls(btn) {
    // 请求超时兜底：连接挂起时 fetch 永不落定，按钮会一直卡「正在钓」旋转态；
    // AbortController + setTimeout（8s）保证超时后进 catch → stopSwing 恢复按钮。
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, 8000);
    function clearTimer() {
      clearTimeout(timer);
    }
    // 朋友圈页 URL = Halo 后台「独立页面」的 slug。
    // ⚠️ 2026-09-11 起后台 slug 已统一为 /friends（原先自动生成的是 /peng-you-quan）。
    //    若日后又改名，这里必须同步 —— 但**同一主题包内该值是固定的**（不随访客数据变化）。
    fetch("/friends?t=" + Date.now(), { signal: controller.signal })
      .then(function (r) {
        // 定时器不在此清：超时须覆盖正文下载阶段，拿到响应头就清会让
        // 慢 trickle 正文无限挂住按钮；正文读完后在下一环清。
        if (!r.ok) throw new Error("http " + r.status);
        return r.text();
      })
      .then(function (html) {
        clearTimer();
        var doc = new DOMParser().parseFromString(html, "text/html");
        var urls = [];
        var links = doc.querySelectorAll(
          ".friends-item-title, .moment-item-title, .friend-item-title",
        );
        for (var i = 0; i < links.length; i++) {
          var href = safeHref(links[i].getAttribute("href"));
          if (href) urls.push(href);
        }
        if (!urls.length) {
          toast(
            t("page.friends.noRandomPosts", "暂无朋友圈文章可随机跳转"),
            "info",
          );
          stopSwing(btn);
          return;
        }
        // 换页后旧按钮已脱离文档：不再触发遮罩/导航，并复位按钮状态
        if (!btn.isConnected) {
          stopSwing(btn);
          return;
        }
        openRandom(urls, btn, false); // 异步回调后：同标签导航，避免弹窗拦截
      })
      .catch(function (err) {
        clearTimer();
        console.warn("[random-fish] fetch friends page failed:", err);
        toast(
          t("page.friends.randomFishFailed", "获取朋友圈文章失败，请稍后重试"),
          "error",
        );
        stopSwing(btn);
      });
  }

  function doRandomFish(btn) {
    var urls = getUrls();
    if (urls.length > 0) {
      openRandom(urls, btn, true); // 朋友圈页：新标签（原行为）
      return;
    }
    fetchFriendUrls(btn); // 其他页（含首页）：抓取后同标签跳
  }

  function handleClick(e) {
    var btn = e.target.closest("#random-fish-btn, #random-post-btn");
    if (!btn || spinning) return;
    e.preventDefault();

    spinning = true;
    startSwing(btn, function () {
      doRandomFish(btn);
    });
  }

  var bound = false;

  function ensureBound() {
    if (bound) return;
    document.addEventListener("click", handleClick);
    bound = true;
  }

  // 初始加载
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureBound);
  } else {
    ensureBound();
  }

  // Swup 页面切换后重新确认（事件委托已在 document 上；
  // SwupScriptsPlugin 换页重执行时 ensureBound 跳过——冗余注册已删除）。
})();
