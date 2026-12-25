<script lang="ts">
  import {
    getDefaultHue,
    getHue,
    setHue,
    isHueFixed,
    getVisitorSwitches,
    getStoredPostListLayout,
    setPostListLayout,
    getDefaultPostListLayout,
    getDefaultNavbarBlur,
    getStoredNavbarBlur,
    setNavbarBlur,
    getDefaultNavbarScroll,
    getStoredNavbarScroll,
    setNavbarScroll,
    resetNavbarScroll,
    getDefaultPageWide,
    getStoredPageWide,
    setPageWide,
    resetPageWide,
    getDefaultCardPattern,
    getStoredCardPattern,
    setCardPattern,
    resetCardPattern,
    getDefaultCardShell,
    getStoredCardShell,
    setCardShell,
    resetCardShell,
    getDefaultSakuraEnabled,
    getStoredSakuraEnabled,
    setSakuraEnabled,
    resetSakura,
    getDefaultPostListMasonry,
    getStoredPostListMasonry,
    setPostListMasonry,
    getDefaultWallpaperParams,
    getStoredWallpaperParams,
    setWallpaperParam,
    getDefaultBannerDisplay,
    getStoredBannerDisplay,
    setBannerDisplay,
    getDefaultWave,
    getStoredWave,
    setWave,
    getDefaultBannerTitle,
    getStoredBannerTitle,
    setBannerTitle,
    resetPostListLayout,
    resetCardStyle,
    resetWallpaperParams,
    resetWallpaperMode,
    getDefaultFullscreenLayout,
    getStoredFullscreenLayout,
    setFullscreenLayout,
    resetFullscreenLayout,
    type FullscreenLayoutMode,
    resetWave,
    resetBannerTitle,
    type PostListLayoutMode,
    type NavbarScrollMode,
    type BannerDisplayMode,
  } from "../../utils/setting-utils";
  import { t } from "../../utils/i18n";
  import { toast } from "../../utils/toast";

  /* ── 主题色（原有） ── */
  let hue = $state(getHue());
  const defaultHue = getDefaultHue();
  const hueFixed = isHueFixed();

  function notifyReset() {
    toast(t("display.resetDone", "已恢复默认"), "success");
  }

  function resetHue() {
    hue = getDefaultHue();
    notifyReset();
  }

  $effect(() => {
    setHue(hue);
  });

  /* ── 访客样式切换：分区可见性（上游 v2.0.0 标签页级：外观 / 壁纸 / 特效） ──
     后台由「分项开关」收敛为三个标签页开关：外观（色相 + 文章布局 + 卡片样式）、
     壁纸（壁纸模式 + 壁纸设置 + 透明设置）、特效（樱花等） */
  const switches = getVisitorSwitches();
  const showAppearance = switches.appearance;
  const showLayout = switches.appearance;
  const showCardStyle = switches.appearance;
  const showEffects = switches.effects;

  /* ── 壁纸模式 / 壁纸设置（首页壁纸标题 + 波浪）状态 ── */
  let wallpaperMode = $state<BannerDisplayMode>(getStoredBannerDisplay());
  let fullscreenLayout = $state<FullscreenLayoutMode>(
    getStoredFullscreenLayout(),
  );
  const defaultFullscreenLayout = getDefaultFullscreenLayout();
  const dirtyFullscreenLayout = $derived(
    fullscreenLayout !== defaultFullscreenLayout,
  );
  let wave = $state(getStoredWave());
  let bannerTitle = $state(getStoredBannerTitle());
  const defaultBannerDisplay = getDefaultBannerDisplay();
  const defaultWave = getDefaultWave();
  const defaultBannerTitle = getDefaultBannerTitle();
  const dirtyWallpaperMode = $derived(wallpaperMode !== defaultBannerDisplay);
  const dirtyWallpaperSettings = $derived(
    wave !== defaultWave || bannerTitle !== defaultBannerTitle,
  );

  // 壁纸参数区跟随访客当前生效模式（仅全屏透明时显示），而非服务端初值
  const showWallpaperMode = switches.wallpaper;
  // 壁纸设置区（横幅/全屏：首页壁纸标题 + 波浪开关）：访客壁纸页开关 + 任一后台项
  // 可用（首页壁纸标题或波浪）且访客可切壁纸模式时可见，具体渲染还取决于当前模式
  const showWallpaperSettings =
    showWallpaperMode && (defaultWave || defaultBannerTitle);
  // 壁纸参数区：全屏透明模式全显示；「全屏 + 沉浸（hero）」下也显示（背景模糊度 =
  // 首页斜坡封顶/非首页固定值，卡片透明度 = 磨砂强度）；壁纸透明度只对透明模式有意义
  const showWallpaper = $derived(
    switches.wallpaper &&
      (wallpaperMode === "transparent" ||
        (wallpaperMode === "fullscreen" && fullscreenLayout === "hero")),
  );
  /* 全屏布局（经典 / 沉浸 Hero）：访客开关开启 + 当前为全屏模式时显示 */
  const showFullscreenLayout = $derived(
    switches.fullscreenLayout && wallpaperMode === "fullscreen",
  );
  const fullscreenLayouts: {
    value: FullscreenLayoutMode;
    icon: string;
    key: string;
    label: string;
  }[] = [
    {
      value: "classic",
      icon: "icon-[material-symbols--view-day-outline-rounded]",
      key: "display.fullscreenLayoutClassic",
      label: "经典模式",
    },
    {
      value: "hero",
      icon: "icon-[material-symbols--desktop-landscape-outline-rounded]",
      key: "display.fullscreenLayoutHero",
      label: "沉浸模式",
    },
  ];

  /* ── 面板 Tab（外观 / 壁纸 / 特效，参考 firefly + 上游 v2.0.0） ── */
  const hasAppearanceContent = $derived(!hueFixed || showLayout || showCardStyle);
  const hasWallpaperContent = $derived(showWallpaperMode || showWallpaper);
  const hasEffectsContent = $derived(showEffects);
  const showTabBar = $derived(
    [hasAppearanceContent, hasWallpaperContent, hasEffectsContent].filter(
      Boolean,
    ).length > 1,
  );
  type PanelTab = "appearance" | "wallpaper" | "effects";
  let activeTab = $state<PanelTab>("appearance");

  // 当前 Tab 不可用时自动切换到第一个可用 Tab
  $effect(() => {
    const available: PanelTab[] = [];
    if (hasAppearanceContent) available.push("appearance");
    if (hasWallpaperContent) available.push("wallpaper");
    if (hasEffectsContent) available.push("effects");
    if (!available.includes(activeTab)) activeTab = available[0] ?? "appearance";
  });

  /* ── 文章布局：当前生效值 = localStorage 覆盖 ?? 服务端默认 ──
     服务端默认取自 ConfigCarrier（body 首元素），**不能**读
     #post-list-container：本面板是 client:only 岛，在 parse 到 PostList
     之前就已初始化（实测 t≈99ms vs 容器 t≈176ms），那时读容器会一律
     落到 "list" 兜底，导致「站点默认就是网格」被判成偏离默认、还原
     按钮常显。容器只在存在时作为运行期真值使用。 */
  function currentLayout(): PostListLayoutMode {
    const stored = getStoredPostListLayout();
    if (stored) return stored;
    const container = document.getElementById("post-list-container");
    if (container) {
      return container.classList.contains("post-grid-mode") ? "grid" : "list";
    }
    return getDefaultPostListLayout();
  }

  let layout = $state<PostListLayoutMode>(currentLayout());
  let navbarBlur = $state(getStoredNavbarBlur());
  let navbarScroll = $state(getStoredNavbarScroll());
  let pageWide = $state(getStoredPageWide());
  let cardPattern = $state(getStoredCardPattern());
  let cardShell = $state(getStoredCardShell());
  /* 樱花特效：与后台「样式开关 → 樱花特效」默认值联动（可切换时 localStorage 覆盖） */
  let sakura = $state(getStoredSakuraEnabled());
  let postListMasonry = $state(getStoredPostListMasonry());
  // 面板里透明度类参数以百分比展示（存储为 0–1）
  const storedWallpaper = getStoredWallpaperParams();
  let wallpaperOpacity = $state(Math.round(storedWallpaper.opacity * 100));
  let wallpaperBlur = $state(Math.round(storedWallpaper.blur));
  let wallpaperCardAlpha = $state(Math.round(storedWallpaper.cardAlpha * 100));
  // 各分区是否偏离默认（用于标题旁「恢复默认」按钮显隐）。
  // 判定与主题色一致：对比当前值与默认值，手动切回默认即自动隐藏。
  const defaultLayout = getDefaultPostListLayout();
  const defaultNavbarBlur = getDefaultNavbarBlur();
  const defaultNavbarScroll = getDefaultNavbarScroll();
  const defaultPageWide = getDefaultPageWide();
  const defaultCardPattern = getDefaultCardPattern();
  const defaultCardShell = getDefaultCardShell();
  const defaultPostListMasonry = getDefaultPostListMasonry();
  const defaultWallpaper = getDefaultWallpaperParams();
  const dirtyLayout = $derived(layout !== defaultLayout);
  const dirtyNavbarScroll = $derived(navbarScroll !== defaultNavbarScroll);
  const dirtyCard = $derived(
    navbarBlur !== defaultNavbarBlur ||
      pageWide !== defaultPageWide ||
      cardPattern !== defaultCardPattern ||
      cardShell !== defaultCardShell ||
      postListMasonry !== defaultPostListMasonry,
  );
  const showMasonry = $derived(showCardStyle && layout === "grid");
  const dirtyWallpaper = $derived(
    wallpaperOpacity !== Math.round(defaultWallpaper.opacity * 100) ||
      wallpaperBlur !== Math.round(defaultWallpaper.blur) ||
      wallpaperCardAlpha !== Math.round(defaultWallpaper.cardAlpha * 100),
  );

  const modes: {
    value: BannerDisplayMode;
    icon: string;
    key: string;
    label: string;
  }[] = [
    {
      value: "disabled",
      icon: "icon-[material-symbols--hide-image-outline-rounded]",
      key: "display.wallpaperModeDisabled",
      label: "纯色背景",
    },
    {
      value: "banner",
      icon: "icon-[material-symbols--image-outline-rounded]",
      key: "display.wallpaperModeBanner",
      label: "横幅壁纸",
    },
    {
      value: "fullscreen",
      icon: "icon-[material-symbols--wallpaper-rounded]",
      key: "display.wallpaperModeFullscreen",
      label: "全屏壁纸",
    },
    {
      value: "transparent",
      icon: "icon-[material-symbols--full-coverage-outline-rounded]",
      key: "display.wallpaperModeTransparent",
      label: "全屏透明",
    },
  ];

  function chooseMode(mode: BannerDisplayMode) {
    wallpaperMode = mode;
    setBannerDisplay(mode);
  }

  function toggleWave() {
    wave = !wave;
    setWave(wave);
  }

  function toggleBannerTitle() {
    bannerTitle = !bannerTitle;
    setBannerTitle(bannerTitle);
  }

  function chooseFullscreenLayout(mode: FullscreenLayoutMode) {
    fullscreenLayout = mode;
    setFullscreenLayout(mode);
  }
  function resetFullscreenLayoutBtn() {
    resetFullscreenLayout();
    fullscreenLayout = getDefaultFullscreenLayout();
    notifyReset();
  }

  function resetWallpaperModeBtn() {
    resetWallpaperMode();
    wallpaperMode = getDefaultBannerDisplay();
    notifyReset();
  }

  function resetWallpaperSettingsBtn() {
    resetWave();
    resetBannerTitle();
    wave = getDefaultWave();
    bannerTitle = getDefaultBannerTitle();
    notifyReset();
  }

  function chooseLayout(mode: PostListLayoutMode) {
    layout = mode;
    setPostListLayout(mode);
  }

  function resetLayout() {
    resetPostListLayout();
    layout = getDefaultPostListLayout();
    notifyReset();
  }

  function chooseNavbarScroll(mode: NavbarScrollMode) {
    navbarScroll = mode;
    setNavbarScroll(mode);
  }

  function resetNavbarScrollBtn() {
    resetNavbarScroll();
    navbarScroll = getDefaultNavbarScroll();
    notifyReset();
  }

  function toggleNavbarBlur() {
    navbarBlur = !navbarBlur;
    setNavbarBlur(navbarBlur);
  }

  function togglePageWide() {
    pageWide = !pageWide;
    setPageWide(pageWide);
  }

  function toggleCardPattern() {
    cardPattern = !cardPattern;
    setCardPattern(cardPattern);
  }

  function toggleCardShell() {
    cardShell = !cardShell;
    setCardShell(cardShell);
  }

  function toggleSakura() {
    sakura = !sakura;
    setSakuraEnabled(sakura);
  }

  function toggleMasonry() {
    postListMasonry = !postListMasonry;
    setPostListMasonry(postListMasonry);
  }

  function resetCard() {
    resetCardStyle();
    navbarBlur = getDefaultNavbarBlur();
    resetPageWide();
    pageWide = getDefaultPageWide();
    resetCardPattern();
    cardPattern = getDefaultCardPattern();
    resetCardShell();
    cardShell = getDefaultCardShell();
    postListMasonry = getDefaultPostListMasonry();
    notifyReset();
  }

  function applyOpacity() {
    setWallpaperParam("wallpaperOpacity", wallpaperOpacity / 100);
  }

  function applyBlur() {
    setWallpaperParam("wallpaperBlur", wallpaperBlur);
  }

  function applyCardAlpha() {
    setWallpaperParam("wallpaperCardAlpha", wallpaperCardAlpha / 100);
  }

  function resetWallpaper() {
    resetWallpaperParams();
    const p = getDefaultWallpaperParams();
    wallpaperOpacity = Math.round(p.opacity * 100);
    wallpaperBlur = Math.round(p.blur);
    wallpaperCardAlpha = Math.round(p.cardAlpha * 100);
    notifyReset();
  }
</script>

<div id="display-setting" class="float-panel float-panel-closed absolute w-80 right-4 px-4 pb-4 pt-0">
  {#if showTabBar}
    <div class="panel-tabs" role="tablist">
      {#if hasAppearanceContent}
        <button type="button" class="panel-tab" class:panel-tab-on={activeTab === "appearance"}
                role="tab" aria-selected={activeTab === "appearance"} on:click={() => (activeTab = "appearance")}>
          <span>{t("display.tabAppearance", "外观")}</span>
        </button>
      {/if}
      {#if hasWallpaperContent}
        <button type="button" class="panel-tab" class:panel-tab-on={activeTab === "wallpaper"}
                role="tab" aria-selected={activeTab === "wallpaper"} on:click={() => (activeTab = "wallpaper")}>
          <span>{t("display.tabWallpaper", "壁纸")}</span>
        </button>
      {/if}
      {#if hasEffectsContent}
        <button type="button" class="panel-tab" class:panel-tab-on={activeTab === "effects"}
                role="tab" aria-selected={activeTab === "effects"} on:click={() => (activeTab = "effects")}>
          <span>{t("display.tabEffects", "特效")}</span>
        </button>
      {/if}
    </div>
  {/if}

  <div class="panel-sections" class:pt-3={!showTabBar}>
    {#if activeTab === "appearance"}
      <!-- 主题色 -->
      {#if !hueFixed}
        <div class="flex flex-row gap-2 mb-3 items-center justify-between">
          <div class="section-title">
            {t("theme.color", "主题色相")}
            <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md  active:scale-90"
                    class:opacity-0={hue === defaultHue} class:pointer-events-none={hue === defaultHue} on:click={resetHue}>
              <div class="text-(--btn-content)">
                <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
              </div>
            </button>
          </div>
          <div class="flex gap-1">
            <div id="hueValue" class="transition bg-(--btn-regular-bg) w-10 h-7 rounded-md flex justify-center
                  font-bold text-sm items-center text-(--btn-content)">
              {hue}
            </div>
          </div>
        </div>
        <div class="w-full h-6 rounded select-none overflow-hidden">
          <!-- aria-label 原为写死的 "11"（当前值），屏幕阅读器会误读；改为固定语义标签
               "主题色"，当前值由 range 的 aria-valuenow 自动暴露 -->
          <input aria-label={t("theme.color", "主题色相")} type="range" min="0" max="360" bind:value={hue}
                 class="display-setting-slider" id="colorSlider" step="5" style="width: 100%">
        </div>
      {/if}

      <!-- 文章布局 -->
      {#if showLayout}
        <div class="section-title mb-3">
          {t("display.layout", "文章布局")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyLayout} class:pointer-events-none={!dirtyLayout} on:click={resetLayout}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <div class="seg-control" role="group" aria-label={t("display.layout", "文章布局")}>
          <button type="button" class="seg-item" class:seg-on={layout === "list"}
                  aria-pressed={layout === "list"} on:click={() => chooseLayout("list")}>
            <span class="icon-[material-symbols--view-list-outline-rounded] text-lg"></span>
            <span>{t("display.layoutList", "列表")}</span>
          </button>
          <button type="button" class="seg-item" class:seg-on={layout === "grid"}
                  aria-pressed={layout === "grid"} on:click={() => chooseLayout("grid")}>
            <span class="icon-[material-symbols--grid-view-outline-rounded] text-lg"></span>
            <span>{t("display.layoutGrid", "网格")}</span>
          </button>
        </div>
      {/if}

      <!-- 导航栏滚动行为 -->
      {#if showLayout}
        <div class="section-title mb-3">
          {t("display.navbarScroll", "导航栏滚动行为")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyNavbarScroll} class:pointer-events-none={!dirtyNavbarScroll} on:click={resetNavbarScrollBtn}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <!-- 导航栏滚动行为：rainzt 式选项卡片（预览壳 + 标题 + 说明，选中态主色描边） -->
        <div class="card-decoration-options" role="group" aria-label={t("display.navbarScroll", "导航栏滚动行为")}>
          <button type="button" class="card-decoration-option" class:card-decoration-option-active={navbarScroll === "auto_hide"}
                  aria-pressed={navbarScroll === "auto_hide"} on:click={() => chooseNavbarScroll("auto_hide")}>
            <span class="card-decoration-preview" aria-hidden="true">
              <span class="navbar-preview-shell navbar-preview-shell-compact">
                <span class="navbar-preview-item navbar-preview-item-active"></span>
              </span>
            </span>
            <span class="card-decoration-label">{t("display.navbarScrollAutoHide", "滚动收缩")}</span>
            <span class="card-decoration-description">{t("display.navbarScrollAutoHideDesc", "下滚收缩，上滚展开")}</span>
          </button>
          <button type="button" class="card-decoration-option" class:card-decoration-option-active={navbarScroll === "always"}
                  aria-pressed={navbarScroll === "always"} on:click={() => chooseNavbarScroll("always")}>
            <span class="card-decoration-preview" aria-hidden="true">
              <span class="navbar-preview-shell navbar-preview-shell-expanded">
                <span class="navbar-preview-item navbar-preview-item-active"></span>
                <span class="navbar-preview-item"></span>
                <span class="navbar-preview-item"></span>
                <span class="navbar-preview-item"></span>
                <span class="navbar-preview-item"></span>
              </span>
            </span>
            <span class="card-decoration-label">{t("display.navbarScrollAlways", "始终展开")}</span>
            <span class="card-decoration-description">{t("display.navbarScrollAlwaysDesc", "滚动时保持完整导航")}</span>
          </button>
        </div>
      {/if}

      <!-- 卡片样式 -->
      {#if showCardStyle}
        <div class="section-title mb-3">
          {t("display.cardStyle", "卡片样式")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyCard} class:pointer-events-none={!dirtyCard} on:click={resetCard}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <!-- 卡片悬浮效果：上游 v2.0.0 起改为**仅后台控制**（「样式开关 → 卡片悬浮效果」），
             前台不再提供开关 ⇒ 此处不做 toggle（getStoredCardHoverLift 恒取后台默认） -->
        <button type="button" class="toggle-row" class:toggle-on={navbarBlur} role="switch" aria-checked={navbarBlur} on:click={toggleNavbarBlur}>
          <span class="icon-[material-symbols--blur-on-rounded] toggle-icon"></span>
          <span class="toggle-label">{t("display.navbarBlur", "高级材质")}</span>
          <span class="toggle" class:toggle-on={navbarBlur}><span class="toggle-knob"></span></span>
        </button>
        <button type="button" class="toggle-row" class:toggle-on={pageWide} role="switch" aria-checked={pageWide} on:click={togglePageWide} title={t("display.pageWideDesc", "将页面主容器宽度放宽为 112rem")}>
          <span class="icon-[material-symbols--width-wide-rounded] toggle-icon"></span>
          <span class="toggle-label">{t("display.pageWide", "宽屏布局")}</span>
          <span class="toggle" class:toggle-on={pageWide}><span class="toggle-knob"></span></span>
        </button>
        <button type="button" class="toggle-row" class:toggle-on={cardPattern} role="switch" aria-checked={cardPattern} on:click={toggleCardPattern}>
          <span class="icon-[material-symbols--texture-rounded] toggle-icon"></span>
          <span class="toggle-label">{t("display.cardPattern", "卡片纹理")}</span>
          <span class="toggle" class:toggle-on={cardPattern}><span class="toggle-knob"></span></span>
        </button>
        <button type="button" class="toggle-row" class:toggle-on={cardShell} role="switch" aria-checked={cardShell} on:click={toggleCardShell}>
          <span class="icon-[material-symbols--select-all-rounded] toggle-icon"></span>
          <span class="toggle-label">{t("display.cardShell", "卡片外壳")}</span>
          <span class="toggle" class:toggle-on={cardShell}><span class="toggle-knob"></span></span>
        </button>
        {#if showMasonry}
          <button type="button" class="toggle-row" class:toggle-on={postListMasonry} role="switch" aria-checked={postListMasonry} on:click={toggleMasonry}>
            <span class="icon-[material-symbols--waterfall-chart-rounded] toggle-icon"></span>
            <span class="toggle-label">{t("display.masonry", "瀑布流")}</span>
            <span class="toggle" class:toggle-on={postListMasonry}><span class="toggle-knob"></span></span>
          </button>
        {/if}
      {/if}
    {/if}

    {#if activeTab === "effects"}
      <!-- 特效（上游 v2.0.0 标签页级开关：effects） -->
      <div class="section-title mb-3">
        {t("display.effectsSettings", "特效")}
      </div>
        <button type="button" class="toggle-row" class:toggle-on={sakura} role="switch" aria-checked={sakura} on:click={toggleSakura} title={t("display.sakuraDesc", "飘落樱花特效（Web Worker 绘制，可关）")}>
          <span class="icon-[material-symbols--local-florist-rounded] toggle-icon"></span>
          <span class="toggle-label">{t("display.sakura", "樱花特效")}</span>
          <span class="toggle" class:toggle-on={sakura}><span class="toggle-knob"></span></span>
        </button>
    {/if}

    {#if activeTab === "wallpaper"}
      <!-- 壁纸模式（纯色背景/横幅/全屏/全屏透明） -->
      {#if showWallpaperMode}
        <div class="section-title mb-3">
          {t("display.wallpaperMode", "壁纸模式")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyWallpaperMode} class:pointer-events-none={!dirtyWallpaperMode} on:click={resetWallpaperModeBtn}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <div class="mode-grid" role="group" aria-label={t("display.wallpaperMode", "壁纸模式")}>
          {#each modes as m}
            <button type="button" class="mode-item" class:mode-on={wallpaperMode === m.value}
                    aria-pressed={wallpaperMode === m.value} on:click={() => chooseMode(m.value)}>
              <span class="{m.icon} mode-icon"></span>
              <span>{t(m.key, m.label)}</span>
            </button>
          {/each}
        </div>
      {/if}

      <!-- 全屏布局（经典 / 沉浸 Hero）：访客开关开启 + 当前为全屏模式时显示；
           classic 壁纸随页滚动移出首屏、hero 钉住视口 + 首页滚动模糊斜坡 + 标题淡出 -->
      {#if showFullscreenLayout}
        <div class="section-title mb-3">
          {t("display.fullscreenLayout", "全屏布局")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyFullscreenLayout} class:pointer-events-none={!dirtyFullscreenLayout} on:click={resetFullscreenLayoutBtn}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <div class="mode-grid" role="group" aria-label={t("display.fullscreenLayout", "全屏布局")}>
          {#each fullscreenLayouts as f}
            <button type="button" class="mode-item" class:mode-on={fullscreenLayout === f.value}
                    aria-pressed={fullscreenLayout === f.value} on:click={() => chooseFullscreenLayout(f.value)}>
              <span class="{f.icon} mode-icon"></span>
              <span>{t(f.key, f.label)}</span>
            </button>
          {/each}
        </div>
      {/if}

      <!-- 壁纸设置（横幅/全屏：首页壁纸标题 + 波浪开关，参考 firefly 的壁纸设置分区） -->
      {#if showWallpaperSettings && (wallpaperMode === "banner" || wallpaperMode === "fullscreen")}
        <div class="section-title mb-3">
          {t("display.wallpaperSettings", "壁纸设置")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyWallpaperSettings} class:pointer-events-none={!dirtyWallpaperSettings} on:click={resetWallpaperSettingsBtn}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        {#if defaultBannerTitle}
          <button type="button" class="toggle-row" class:toggle-on={bannerTitle} role="switch" aria-checked={bannerTitle} on:click={toggleBannerTitle}>
            <span class="icon-[material-symbols--title-rounded] toggle-icon"></span>
            <span class="toggle-label">{t("display.bannerTitle", "首页壁纸标题")}</span>
            <span class="toggle" class:toggle-on={bannerTitle}><span class="toggle-knob"></span></span>
          </button>
        {/if}
        {#if defaultWave}
          <button type="button" class="toggle-row" class:toggle-on={wave} role="switch" aria-checked={wave} on:click={toggleWave}>
            <span class="icon-[material-symbols--water-lux-rounded] toggle-icon"></span>
            <span class="toggle-label">{t("display.wave", "波浪")}</span>
            <span class="toggle" class:toggle-on={wave}><span class="toggle-knob"></span></span>
          </button>
        {/if}
      {/if}

      <!-- 透明设置（全屏透明模式） -->
      {#if showWallpaper}
        <div class="section-title mb-3">
          {t("display.wallpaper", "透明设置")}
          <button aria-label={t("theme.resetDefault", "Reset to Default")} class="btn-regular w-7 h-7 rounded-md active:scale-90"
                  class:opacity-0={!dirtyWallpaper} class:pointer-events-none={!dirtyWallpaper} on:click={resetWallpaper}>
            <div class="text-(--btn-content)">
              <div icon="fa6-solid:arrow-rotate-left" class="icon-[fa6-solid--arrow-rotate-left] text-[0.875rem]"></div>
            </div>
          </button>
        </div>
        <div class="slider-row">
          <div class="slider-label">
            <span>{t("display.wallpaperOpacity", "壁纸透明度")}</span>
            <span class="value-badge">{wallpaperOpacity}%</span>
          </div>
          <input aria-label={t("display.wallpaperOpacity", "壁纸透明度")} type="range" min="30" max="100" step="5"
                 bind:value={wallpaperOpacity} on:input={applyOpacity} class="wallpaper-slider">
        </div>
        <div class="slider-row">
          <div class="slider-label">
            <span>{t("display.wallpaperBlur", "模糊度")}</span>
            <span class="value-badge">{wallpaperBlur}px</span>
          </div>
          <input aria-label={t("display.wallpaperBlur", "模糊度")} type="range" min="0" max="24" step="1"
                 bind:value={wallpaperBlur} on:input={applyBlur} class="wallpaper-slider">
        </div>
        <div class="slider-row">
          <div class="slider-label">
            <span>{t("display.wallpaperCardAlpha", "卡片透明度")}</span>
            <span class="value-badge">{wallpaperCardAlpha}%</span>
          </div>
          <input aria-label={t("display.wallpaperCardAlpha", "卡片透明度")} type="range" min="30" max="100" step="5"
                 bind:value={wallpaperCardAlpha} on:input={applyCardAlpha} class="wallpaper-slider">
        </div>
      {/if}
    {/if}
  </div>
</div>


<style>
  /* 分区标题：沿用主题色区的装饰条样式 */
  #display-setting .section-title {
    display: flex;
    gap: 0.5rem;
    font-weight: 700;
    font-size: 1.125rem;
    line-height: 1.75rem;
    color: rgb(23 23 23);
    position: relative;
    margin-left: 0.75rem;
    margin-top: 0.75rem;
    align-items: center;
  }
  /* 每个 Tab 的第一个分区标题不带上边距，保证与顶部装饰线距离一致 */
  #display-setting .panel-sections > :first-child,
  #display-setting .panel-sections > :first-child .section-title {
    margin-top: 0;
  }
  :global(.dark) #display-setting .section-title {
    color: rgb(245 245 245);
  }
  #display-setting .section-title::before {
    content: "";
    width: 0.25rem;
    height: 1rem;
    border-radius: 0.375rem;
    background: var(--primary);
    position: absolute;
    left: -0.75rem;
    top: 50%;
    translate: 0 -50%;
  }

  /* 面板内滚动：覆盖 .float-panel 的 overflow-hidden，避免内容超出视口被裁切 */
  #display-setting {
    max-height: 80vh;
    overflow-y: auto;
  }

  /* Tab 栏（外观/壁纸）：参考状态模态框的居中标题 + 主题色短横线样式 */
  #display-setting .panel-tabs {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 1.5rem;
    margin: 0 -1rem;
    padding: 0.875rem 1rem 0.75rem;
  }
  #display-setting .panel-tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem 0.5rem;
    font-size: 1.0625rem;
    font-weight: 700;
    /* 未选中用主题次级文字色（黑/白 + 透明度，参考页面的 text-black/50），
       比固定浅灰在磨砂面板（透出黑灰壁纸）上对比度更好 */
    color: rgb(0 0 0 / 0.55);
    transition: color 0.15s ease-in-out;
  }
  :global(.dark) #display-setting .panel-tab {
    color: rgb(255 255 255 / 0.55);
  }
  #display-setting .panel-tab:hover {
    color: rgb(23 23 23);
  }
  :global(.dark) #display-setting .panel-tab:hover {
    color: rgb(245 245 245);
  }
  #display-setting .panel-tab::after {
    content: "";
    width: 0;
    height: 0.25rem;
    border-radius: 9999px;
    background: var(--primary);
    transition: width 0.15s ease-in-out;
  }
  #display-setting .panel-tab.panel-tab-on {
    color: rgb(23 23 23);
  }
  :global(.dark) #display-setting .panel-tab.panel-tab-on {
    color: rgb(245 245 245);
  }
  #display-setting .panel-tab.panel-tab-on::after {
    width: 1.25rem;
  }

  /* 列表/网格分段控件 */
  #display-setting .seg-control {
    display: flex;
    gap: 0.5rem;
  }
  #display-setting .seg-item {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    height: 2.25rem;
    border-radius: 0.5rem;
    background: var(--btn-regular-bg);
    color: var(--btn-content);
    font-size: 0.875rem;
    font-weight: 500;
    transition: background 0.15s ease-in-out, color 0.15s ease-in-out,
      scale 0.15s ease-in-out;
  }
  #display-setting .seg-item:hover {
    background: var(--btn-regular-bg-hover);
  }
  /* 选中态：主色底 + --on-primary 文字（原 color:white 在本主题亮/暗两种主色
     ——oklch(0.7/0.75 0.14 hue) 均为亮蓝——下对比度仅约 2.2:1，不达 WCAG AA 4.5:1；
     --on-primary 语义即"主色之上的文字"，明暗两模式对比度均 >5:1） */
  #display-setting .seg-item.seg-on {
    background: var(--primary);
    color: var(--on-primary);
  }

  /* 导航栏滚动方式选项卡片（rainzt 式：预览壳 + 标题 + 说明；描边/文字用本主题令牌） */
  #display-setting .card-decoration-options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
  #display-setting .card-decoration-option {
    display: flex;
    min-width: 0;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.35rem;
    padding: 0.6rem;
    border: 1px solid var(--line-divider);
    border-radius: 0.75rem;
    background: transparent;
    color: var(--primary);
    opacity: 0.7;
    text-align: left;
    transition: border-color 0.18s ease, background-color 0.18s ease,
      color 0.18s ease, opacity 0.18s ease, transform 0.18s ease;
  }
  #display-setting .card-decoration-option:hover {
    opacity: 1;
    transform: translateY(-1px);
  }
  #display-setting .card-decoration-option:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 2px;
  }
  #display-setting .card-decoration-option-active {
    opacity: 1;
    border-color: var(--primary);
    font-weight: 700;
  }
  #display-setting .card-decoration-preview {
    display: flex;
    width: 100%;
    height: 2.4rem;
    align-items: center;
    justify-content: center;
    border-radius: 0.5rem;
    background: color-mix(in oklab, var(--card-bg) 82%, var(--primary) 4%);
  }
  #display-setting .card-decoration-label {
    font-size: 0.78rem;
    font-weight: 500;
  }
  #display-setting .card-decoration-description {
    color: var(--btn-content);
    opacity: 0.7;
    font-size: max(0.64rem, 11px);
    line-height: 1.35;
  }
  /* 预览壳：胶囊里的圆点即菜单项；收缩态只剩 1 项，展开态 5 项 */
  #display-setting .navbar-preview-shell {
    box-sizing: border-box;
    display: flex;
    height: 1.55rem;
    align-items: center;
    justify-content: center;
    gap: 0.1rem;
    padding: 0.17rem;
    border: 1px solid color-mix(in oklab, var(--btn-content) 22%, var(--card-bg));
    border-radius: 999px;
    background: var(--card-bg);
    box-shadow: 0 0.1rem 0.28rem color-mix(in oklab, var(--btn-content) 8%, transparent);
  }
  #display-setting .navbar-preview-shell-compact {
    width: 2.8rem;
  }
  #display-setting .navbar-preview-shell-expanded {
    width: 7.4rem;
    justify-content: space-between;
  }
  #display-setting .navbar-preview-item {
    box-sizing: border-box;
    width: 1.12rem;
    height: 1rem;
    flex: none;
    border: 1px solid color-mix(in oklab, var(--btn-content) 34%, var(--card-bg));
    border-radius: 999px;
    background: var(--card-bg);
  }
  #display-setting .navbar-preview-item-active {
    width: 1.65rem;
    border-color: color-mix(in oklab, var(--primary) 55%, var(--card-bg));
    background: color-mix(in oklab, var(--primary) 48%, var(--card-bg));
  }

  /* 壁纸模式 2×2 网格（参考 firefly：图标 + 文字，当前模式主题色高亮） */
  #display-setting .mode-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.5rem;
  }
  #display-setting .mode-item {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    height: 2.25rem;
    border-radius: 0.5rem;
    background: var(--btn-regular-bg);
    color: var(--btn-content);
    font-size: 0.875rem;
    font-weight: 500;
    transition: background 0.15s ease-in-out, color 0.15s ease-in-out,
      scale 0.15s ease-in-out;
  }
  #display-setting .mode-item:hover {
    background: var(--btn-regular-bg-hover);
  }
  #display-setting .mode-item.mode-on {
    background: var(--primary);
    color: var(--on-primary);
  }
  /* 主题常用点击内凹动效（同 active:scale-95），作用于整行按钮背景 */
  #display-setting .seg-item:active,
  #display-setting .mode-item:active,
  #display-setting .toggle-row:active {
    scale: 0.95;
  }
  #display-setting .mode-icon {
    font-size: 1.125rem;
    flex-shrink: 0;
  }

  /* 开关行（卡片式整行，参考 firefly：开启时主题色背景 tint + 图标 + 开关） */
  #display-setting .toggle-row {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: var(--btn-regular-bg);
    color: var(--btn-content);
    font-size: 0.875rem;
    font-weight: 500;
    transition: background 0.15s ease-in-out, color 0.15s ease-in-out,
      scale 0.15s ease-in-out;
  }
  #display-setting .toggle-row:hover {
    background: var(--btn-regular-bg-hover);
  }
  #display-setting .toggle-row.toggle-on {
    background: var(--btn-regular-bg-hover);
  }
  #display-setting .toggle-row + .toggle-row {
    margin-top: 0.25rem;
  }
  #display-setting .toggle-icon {
    font-size: 1.25rem;
    flex-shrink: 0;
  }
  #display-setting .toggle-label {
    flex: 1;
    text-align: left;
  }
  #display-setting .toggle {
    width: 2.25rem;
    height: 1.25rem;
    border-radius: 9999px;
    /* 未开启轨道用比行背景更深的按钮色（参考 firefly），避免与行底色重合 */
    background: var(--btn-regular-bg-active);
    position: relative;
    flex-shrink: 0;
    transition: background 0.15s ease-in-out;
  }
  #display-setting .toggle.toggle-on {
    background: var(--primary);
  }
  #display-setting .toggle-knob {
    position: absolute;
    top: 0.125rem;
    left: 0.125rem;
    width: 1rem;
    height: 1rem;
    border-radius: 9999px;
    background: var(--btn-content);
    transition: translate 0.15s ease-in-out, background 0.15s ease-in-out;
  }
  #display-setting .toggle.toggle-on .toggle-knob {
    translate: 1rem 0;
    background: white;
  }

  /* 壁纸参数滑块行 */
  #display-setting .slider-row {
    margin-bottom: 0.5rem;
  }
  #display-setting .slider-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.875rem;
    color: rgb(64 64 64);
    margin-bottom: 0.125rem;
  }
  :global(.dark) #display-setting .slider-label {
    color: rgb(212 212 212);
  }
  #display-setting .value-badge {
    background: var(--btn-regular-bg);
    color: var(--btn-content);
    border-radius: 0.375rem;
    min-width: 2.5rem;
    height: 1.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0 0.375rem;
  }

  /* 透明设置滑块：样式同主题色相滑块（1.5rem 高轨道 + 小圆角直角 + 白色矩形滑块），
  轨道用比开关行开启态背景再深一档的按钮色（btn-regular-bg-active） */
  #display-setting input[type="range"].wallpaper-slider {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 1.5rem;
    border-radius: 0.25rem;
    background: var(--btn-regular-bg-active);
    transition: background 0.15s ease-in-out;
  }
  #display-setting input[type="range"].wallpaper-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }
  #display-setting input[type="range"].wallpaper-slider::-webkit-slider-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }
  #display-setting input[type="range"].wallpaper-slider::-webkit-slider-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }
  #display-setting input[type="range"].wallpaper-slider::-moz-range-thumb {
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    border-width: 0;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }
  #display-setting input[type="range"].wallpaper-slider::-moz-range-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }
  #display-setting input[type="range"].wallpaper-slider::-moz-range-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }
  #display-setting input[type="range"].wallpaper-slider::-ms-thumb {
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }
  #display-setting input[type="range"].wallpaper-slider::-ms-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }
  #display-setting input[type="range"].wallpaper-slider::-ms-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }

  #display-setting input[type="range"].display-setting-slider {
    -webkit-appearance: none;
    height: 1.5rem;
    background-image: var(--color-selection-bar);
    transition: background-image 0.15s ease-in-out;
  }

  #display-setting input[type="range"].display-setting-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"].display-setting-slider::-webkit-slider-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"].display-setting-slider::-webkit-slider-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }

  #display-setting input[type="range"].display-setting-slider::-moz-range-thumb {
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    border-width: 0;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"].display-setting-slider::-moz-range-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"].display-setting-slider::-moz-range-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }

  #display-setting input[type="range"].display-setting-slider::-ms-thumb {
    height: 1rem;
    width: 0.5rem;
    border-radius: 0.125rem;
    background: rgba(255, 255, 255, 0.7);
    box-shadow: none;
  }

  #display-setting input[type="range"].display-setting-slider::-ms-thumb:hover {
    background: rgba(255, 255, 255, 0.8);
  }

  #display-setting input[type="range"].display-setting-slider::-ms-thumb:active {
    background: rgba(255, 255, 255, 0.6);
  }
</style>
