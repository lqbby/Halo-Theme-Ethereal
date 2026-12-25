import type { AUTO_MODE, DARK_MODE, LIGHT_MODE } from "../constants/constants";

// ========== 顶层配置 ==========
export interface ThemeConfig {
  layout: Layout;
  style: Style;
  sidebar: Sidebar;
  extendPages: ExtendPages;
  post: Post;
  footer: Footer;
  links: Links;
  external_link: ExternalLink;
  /** 速度优化（图片处理等） */
  performance?: PerformanceConfig;
  /** 杂项设置（认证 / SEO） */
  misc?: MiscConfig;
  /** 魔改开关（「启用魔改」总开关 + 各项魔改） */
  mods?: ModsConfig;
}

/** 速度优化设置 */
export interface PerformanceConfig {
  imageProcessing?: ImageProcessingConfig;
}

export interface ImageProcessingConfig {
  provider?: string;
  custom_format?: string;
  card_cover_width?: number | string;
  article_image_width?: number | string;
  banner_width?: number | string;
  avatar_size?: number | string;
}

/** 杂项设置 */
export interface MiscConfig {
  auth?: AuthConfig;
  seo?: SeoConfig;
}

export interface AuthConfig {
  loginPage?: "theme" | "halo";
  asideContent?: "characters" | "image" | "html";
  asideImage?: string;
  asideHtml?: string;
}

export interface SeoConfig {
  enable_metadata?: boolean;
}

/** 魔改开关组 */
export interface ModsConfig {
  /** 总开关。关闭则该组全部魔改失效，回到上游原版行为 */
  enable?: boolean;
  /** 卡片纹理（细纹理背景） */
  cardPattern?: boolean;
  /** 纹理淡化程度 0.01~0.10 */
  cardPatternOpacity?: number;
  /** 页面纹理 */
  pagePattern?: boolean;
  /** 页面纹理强度 */
  pagePatternOpacity?: number;
  /** 宽屏布局（主容器 112rem） */
  pageWidth?: boolean;
  /**
   * 卡片外壳：全站卡片加 1px 淡蓝主色描边 + 外侧柔和暗晕
   * （即 1.4.73「关于我」页那套卡片效果）。默认关。
   */
  cardShell?: boolean;
  /** 移动端菜单整行展开 */
  menuFullRowExpand?: boolean;
}

/** 扩展页面设置：朋友圈 / 时间轴 / 技能（后台未配置的子组可能缺失，均视为可选） */
export interface ExtendPages {
  friends?: Friends;
  timeline?: Timeline;
  skills?: Skills;
  /** 聊天室页面（extendPages.chat，见 chat.astro） */
  chat?: ChatConfig;
  /** 打赏页面（extendPages.reward，见 reward.astro） */
  reward?: Reward;
  /** 数据看板页面（extendPages.statistics，见 statistics.astro） */
  statistics?: Statistics;
  /** 关于我页面（extendPages.about，见 about.astro） */
  about?: AboutConfig;
  /** 博客更新日志页面（extendPages.blogChangelog，见 blog-changelog.astro） */
  blogChangelog?: BlogChangelogConfig;
}

export interface ChatConfig {
  adminName?: string;
}

export interface AboutConfig {
  identity?: AboutIdentity;
  nav?: AboutNav;
  projects?: AboutProjects;
  githubSnake?: AboutGithubSnake;
  highlights?: AboutHighlights;
  activity?: AboutActivity;
  friends?: AboutFriends;
  server?: AboutServer;
  footer?: AboutFooter;
}

export interface AboutIdentity {
  avatar?: string;
  name?: string;
  roles?: string;
  tagline?: string;
  status?: string;
  actionPrimaryLabel?: string;
  actionPrimaryUrl?: string;
  actionSecondaryLabel?: string;
  actionSecondaryUrl?: string;
  quote?: string;
  intro?: string;
  introSubtitle?: string;
}

export interface AboutNav {
  profileLabel?: string;
  changelogLabel?: string;
  changelogUrl?: string;
  linksLabel?: string;
  linksUrl?: string;
  linksCount?: boolean;
  friendsLabel?: string;
  friendsUrl?: string;
}

export interface AboutProjectItem {
  title?: string;
  icon?: string;
  tone?: string;
  description?: string;
  tags?: string;
  link?: string;
}

export interface AboutProjects {
  enable?: boolean;
  moreLabel?: string;
  moreUrl?: string;
  items?: AboutProjectItem[];
}

export interface AboutGithubSnake {
  enable?: boolean;
  lightUrl?: string;
  darkUrl?: string;
}

export interface AboutHighlightItem extends AboutProjectItem {
  version?: string;
}

export interface AboutHighlights {
  enable?: boolean;
  moreLabel?: string;
  moreUrl?: string;
  count?: number;
  items?: AboutHighlightItem[];
}

export interface AboutActivity {
  enable?: boolean;
  subtitle?: string;
  count?: number;
}

export interface AboutFriends {
  enable?: boolean;
  count?: number;
  note?: string;
  contactEnable?: boolean;
}

export interface AboutServer {
  enable?: boolean;
  badge?: string;
  rows?: string;
  dataUrl?: string;
}

export interface AboutFooterLink {
  label?: string;
  url?: string;
}

export interface AboutFooter {
  eyebrow?: string;
  motto?: string;
  linkItems?: AboutFooterLink[];
}

export interface BlogChangelogMilestone {
  version?: string;
  date?: string;
  label?: string;
}

export interface BlogChangelogDay {
  date?: string;
  version?: string;
  badge?: string;
  title?: string;
  summary?: string;
  detail?: string;
  tags?: string;
  entries?: string;
}

export interface BlogChangelogConfig {
  kicker?: string;
  description?: string;
  versionRule?: string;
  growthTitle?: string;
  growthSubtitle?: string;
  growthNote?: string;
  milestones?: { items?: BlogChangelogMilestone[] };
  days?: { pageSize?: number; items?: BlogChangelogDay[] };
}

/**
 * 「数据看板」设置（settings.yaml 的 extendPages.statistics 组）。
 * 逐面板开关缺省视为开启（模板侧 null → true）；Umami 走公开分享流，
 * shareId/分享链接留空时流量面板渲染未配置占位。旧字段 siteCharts /
 * umami / github 已被逐面板开关替代，历史值仅作惰性残留，不再读取。
 */
export interface Statistics {
  /** 顶部统计卡（今日/总访客与浏览） */
  summary?: boolean;
  /** 访问脉冲（每日浏览/访客趋势） */
  pulse?: boolean;
  /** 推送节奏（GitHub 提交活动） */
  pushRhythm?: boolean;
  /** 访客活跃时间（星期 × 小时热力） */
  activity?: boolean;
  /** 设备与浏览器 */
  devices?: boolean;
  /** 访客地域分布 */
  regions?: boolean;
  /** 流量来源 */
  sources?: boolean;
  /** 最近评论 */
  comments?: boolean;
  /** Umami 实例根地址（默认 https://umami.lqbby.com:1443） */
  umamiBaseUrl?: string;
  /** Umami 分享链接或 shareId；留空 = 未配置 */
  umamiShare?: string;
  /** 推送节奏读取的 GitHub 仓库（owner/repo） */
  githubRepo?: string;
}

// ========== 「打赏页面」设置（上游 0590a1a） ==========
/**
 * 「打赏页面」设置（settings.yaml 的 extendPages.reward 组）。
 * 收款二维码不在此组：与文章打赏模态框同源（post.actionBar.rewardSetting.wechat_qr / alipay_qr），
 * 且改仅读取，不受「文章操作栏 → 启用打赏」开关影响。
 */
export interface Reward {
  /** 页面副标题；留空回落到 i18n `page.reward.subtitle` */
  subtitle?: string;
  /** 打赏用途说明（多行）；留空则不显示说明框 */
  usage?: string;
  /** 打赏者名单（留空则整卡不渲染；头像留空显示昵称首字） */
  sponsors?: RewardSponsor[];
}

export interface RewardSponsor {
  name: string;
  avatar?: string;
  /** 金额（纯文本；前台显示时自动补全 ¥） */
  amount?: string;
  /** 日期（纯文本，如 2026-01-01） */
  date?: string;
}

/** 欢迎弹窗配置 */
export interface WelcomePopupConfig {
  /** 功能总开关 */
  enable?: boolean;
  /** 弹窗位置：top-left / top-right / bottom-left / bottom-right（移动端固定底部居中） */
  position?: string;
  /** 欢迎标题 */
  title?: string;
  /** 欢迎语模板，{location} 为访客 IP 定位占位符 */
  template?: string;
  /** 定位失败时的降级文案（替换 {location}） */
  fallbackLocation?: string;
}

export interface ThemeColor {
  hue: number;
}

/** Banner 样式：类型/图片来源/轮播/位置/版权等 */
export interface BannerStyle {
  /** 展示形态：single 单图/视频（默认）| carousel 多图轮播 */
  mode?: string;
  src: string;
  /** 暗色壁纸（电脑端单图） */
  darkSrc?: string;
  /** 是否显示右下角播放/暂停按钮（视频模式，默认显示；移动端沿用） */
  showPauseBtn?: boolean;
  /** 轮播配置（mode == 'carousel' 时生效） */
  carousel?: BannerCarousel;
  /** 是否启用移动端（<768px）独立来源 */
  useMobileSrc?: boolean;
  /** 移动端独立来源（useMobileSrc 开启时生效）；行为设置沿用电脑端 */
  mobile?: BannerMobile;
  position: string;
  /** 暗色壁纸图片位置（仅配置暗色壁纸时生效） */
  darkPosition?: string;
  credit: Credit;
}

/** 移动端独立来源配置（仅文件与形态，行为设置沿用电脑端） */
export interface BannerMobile {
  /** 移动端展示形态：single 单图/视频（默认）| carousel 多图轮播，可与电脑端不同 */
  mode?: string;
  /** 移动端单图/视频 URL（single 模式） */
  src?: string;
  /** 移动端暗色壁纸（单图） */
  darkSrc?: string;
  /** 移动端轮播图片 URL 数组（carousel 模式） */
  images?: string[];
  /** 移动端暗色轮播图片 URL 数组 */
  darkImages?: string[];
}

/** 多图轮播配置 */
export interface BannerCarousel {
  /** 轮播图片 URL 数组（attachment multiple） */
  images?: string[];
  /** 暗色轮播图片 URL 数组 */
  darkImages?: string[];
  /** 切换效果：fade 淡入淡出（默认）| slide 左右滑动 */
  effect?: string;
  /** 是否显示右下角指示点 */
  dots?: boolean;
  /** 预加载当前图之后的 N 张 */
  preloadCount?: number;
  /** 每张图片停留时长（ms），独立于动画速度档位 */
  dwellMs?: number;
}

export interface BannerText {
  enable?: boolean;
  title?: string;
  titleFontSize?: string;
  subtitles?: string;
  subtitleFontSize?: string;
  links?: { items?: BannerTextLinkItem[] };
  subtitleEffect?: string;
  /** 字体预设：inherit / serif / sans / mono（只作用于 Banner 文字层，均为系统字体栈） */
  fontPreset?: string;
  /** 自定义 CSS font-family 列表，非空时覆盖 fontPreset */
  fontFamily?: string;
  /** 字间距（CSS 值，留空不改） */
  letterSpacing?: string;
}

export interface BannerTextLinkItem {
  icon?: { value?: string } | string;
  name?: string;
  url?: string;
}

/** 首页 Hero 快捷导航（settings.yaml 的 style.heroNav 组） */
export interface HeroNavConfig {
  items?: HeroNavItem[];
}

export interface HeroNavItem {
  name?: string;
  url?: string;
}

export interface Credit {
  enable: boolean;
  text: string;
  url: string;
}

// ========== 布局设置 ==========
export interface Layout {
  /** Banner 布局：仅显示模式切换 + 全屏透明模式的透明度/模糊设置 */
  bannerLayout: BannerLayout;
  /** 菜单栏设置 */
  mobileMenu?: MobileMenuConfig;
  /** 页面布局 */
  pageLayout: PageLayout;
  /** 文章卡片布局 */
  postList?: PostList;
  /** 瞬间条（v1.7.39 起独立分组；旧 postList.showHomeMoments/homeMomentsCount 兼容回退） */
  homeMoments?: HomeMoments;
  /** 浮动导航按钮 */
  floatingButtons?: FloatingButtons;
  /** 欢迎弹窗 */
  welcome?: WelcomePopupConfig;
}

/** Banner 布局：仅显示模式切换 + 全屏透明模式的透明度/模糊设置 */
export interface BannerLayout {
  /** 显示模式：disabled 关闭 | banner 横幅模式（默认，首页延伸 65vh）| fullscreen 全屏模式（首页 100vh）| transparent 全屏透明（无横幅、整屏壁纸背景） */
  displayMode?: "disabled" | "banner" | "fullscreen" | "transparent";
  /** 全屏模式布局：classic 经典（文档流内）| hero 沉浸（壁纸钉视口） */
  fullscreenLayout?: "classic" | "hero";
  /** 全屏透明模式：壁纸整体不透明度（0.3-1，默认 0.8，仅 transparent 模式生效） */
  wallpaperOpacity?: number;
  /** 全屏透明模式：壁纸背景模糊强度（px，0-24，仅 transparent 模式生效） */
  wallpaperBlur?: number;
  /** 全屏透明模式：卡片/导航栏/悬浮按钮的半透明程度（0.3-1，设为 1 即不透明，需开启高级材质，仅 transparent 模式生效） */
  cardOpacity?: number;
}

/** 菜单栏设置 */
export interface MobileMenuConfig {
  /** 菜单栏 Logo：自定义 Logo 图片地址，留空使用主题默认图标 */
  logo?: string;
  /** 深色模式 Logo：深色模式下替换菜单栏 Logo，留空沿用 logo */
  logoDark?: string;
  /** Logo 高度：菜单栏 Logo 显示高度（px），取值与默认值见 settings.yaml；仅导航栏生效，抽屉头部不跟随 */
  logoHeight?: number;
  /** 显示网站名：开启后在 Logo 右侧显示站点标题文字，关闭后菜单栏只显示 Logo（仅影响菜单栏处，缺省视为开启） */
  showTitle?: boolean;
  /** 导航菜单：选择导航栏展示的 Halo 菜单，留空使用主菜单 */
  menu?: string;
  /** 移动端菜单样式：accordion（手风琴）/ drawer（抽屉） */
  style?: "accordion" | "drawer";
  /** 导航栏样式：classic（经典通栏）/ floating_pill（悬浮胶囊，rainzt 风格） */
  navbarStyle?: "classic" | "floating_pill";
  /** 导航栏滚动行为（默认值，访客可在显示设置面板覆盖）：auto_hide（滚动收缩）/ always（始终展开） */
  navbarScroll?: "auto_hide" | "always";
  /** 登录面板：开启后在菜单栏显示登录入口（缺省视为开启） */
  enable_user_panel?: boolean;
  /** 语言切换：开启后在菜单栏显示语言切换按钮（访客可切换站点显示语言） */
  enable_change_language?: boolean;
  /** 配色（深浅色）切换：开启后在菜单栏显示明暗配色切换按钮 */
  enable_change_color_scheme?: boolean;
  /** 访客样式切换 */
  visitorStyle?: VisitorStyleConfig;
}

/** 访客样式切换：控制显示设置面板中访客可自助切换的项，缺省视为开启。
 *  上游 v2.0.0 起由「分项开关」收敛为「标签页级」：外观 / 壁纸 / 特效 */
export interface VisitorStyleConfig {
  /** 总开关：关闭后隐藏面板入口 */
  enable?: boolean;
  /** 外观页：主题色相 + 文章布局（列表/网格）+ 卡片样式 */
  appearance?: boolean;
  /** 壁纸页：壁纸模式 + 壁纸设置（波浪/首页壁纸标题）+ 透明设置 */
  wallpaper?: boolean;
  /** 全屏布局（全屏模式下的经典 / 沉浸 Hero） */
  fullscreenLayout?: boolean;
  /** 特效页：樱花等全站特效 */
  effects?: boolean;
}

/** 页面布局 */
export interface PageLayout {
  layoutMode: string;
  /** 两栏布局下右侧栏模式 */
  rightSidebarMode?: boolean;
  /** 分类导航栏 */
  categoryBar?: boolean;
}

/** 文章卡片布局 */
/**
 * 模块显示范围（v1.7.40 起统一用下拉表达「全局 + 移动端」两个维度）：
 * all 两端都显示（默认）/ desktop 仅桌面端 / mobile 仅移动端 / off 关闭
 */
export type DisplayRange = "all" | "desktop" | "mobile" | "off";

export interface HomeMoments {
  /** 是否显示瞬间条（settings.yaml → layout.homeMoments.show）。缺省视为开启 */
  show?: boolean;
  /** 瞬间条展示条数，缺省 10 */
  count?: number;
}

export interface PostList {
  /** 默认布局：list 列表（默认）/ grid 网格 */
  defaultMode?: "list" | "grid";
  /** 列表模式封面位置：right 右侧（默认）/ left 左侧 */
  coverPosition?: "right" | "left";
  /** 设计型封面裁切：开启后封面 contain 完整显示 + 同图模糊填充（列表/网格都生效）；缺省/未配置视为关 */
  coverContainMode?: boolean;
  /** 简介显示行数，设为 0 不截断 */
  descriptionLines?: number;
  /** @deprecated v1.7.39 起迁到 layout.homeMoments.show（此路径仅作兼容回退） */
  showHomeMoments?: boolean;
  /** @deprecated v1.7.39 起迁到 layout.homeMoments.count（此路径仅作兼容回退） */
  homeMomentsCount?: number;
  /** 首页顶部显示精选两卡行（整行开关；每张卡的范围见下面两个 Display 字段） */
  featuredEnable?: boolean;
  /** 精选右卡来源：recent 最近（默认）/ popular 热门。取值域与 settings.yaml 的 select 一致 */
  featuredSource?: "recent" | "popular";
  /** 右侧文章卡（热门/最近）显示范围（v1.7.40 起；缺省 all） */
  featuredPostDisplay?: DisplayRange;
  /** 「随机一篇文章」卡显示范围（v1.7.40 起；缺省 all） */
  featuredRandomDisplay?: DisplayRange;
  /** 「系列」卡片条显示范围（v1.7.40 起；缺省 all。另需配套插件 >=1.1.0） */
  seriesDisplay?: DisplayRange;
  /** @deprecated v1.7.40 起由 featuredRandomDisplay 取代（仅作兼容回退） */
  featuredRandom?: boolean;
  /** @deprecated v1.7.40 起并入 featuredRandomDisplay（仅作兼容回退） */
  featuredRandomMobile?: boolean;
  /** @deprecated v1.7.40 起并入 featuredPostDisplay（仅作兼容回退） */
  featuredPostMobile?: boolean;
  /** @deprecated v1.7.40 起由 seriesDisplay 取代（仅作兼容回退） */
  seriesEnable?: boolean;
  /** @deprecated v1.7.40 起并入 seriesDisplay（仅作兼容回退） */
  seriesMobile?: boolean;
  /** 系列数量：卡片条顶部渲染几个系列切换按钮。settings.yaml 里限制 1~24，缺省 4 */
  seriesCount?: number;
  /** 网格设置 */
  grid?: PostListGrid;
}

export interface PostListGrid {
  /** 瀑布流：开启后网格卡片高度参差不齐、错落排列 */
  masonry?: boolean;
  /** 封面贴边：开启后封面撑满卡片顶部贴边 */
  coverFullWidth?: boolean;
  /** 封面高度自适应（仅等高网格生效，瀑布流下自动隐藏） */
  coverAutoHeight?: boolean;
}

// ========== 样式 ==========
export interface Style {
  /** Banner 样式：类型/图片来源/轮播/位置/版权等 */
  bannerStyle: BannerStyle;
  /** 标题与副标题 */
  bannerText?: BannerText;
  /** 首页 Hero 快捷导航（style.heroNav 组，后台可配） */
  heroNav?: HeroNavConfig;
  themeColor: ThemeColor;
  colorScheme?: ColorScheme;
  /** 主题语言 */
  language?: ThemeLanguage;
  styleSwitches?: StyleSwitches;
  /** 动画速度 */
  animationSpeed?: AnimationSpeed;
  externalFont?: ExternalFont;
}

/** 主题语言 */
export interface ThemeLanguage {
  /** 默认语言：auto 跟随系统（浏览器）/ zh-CN 简体中文 / zh-TW 繁體中文 / en English */
  defaultLanguage?: "auto" | "zh-CN" | "zh-TW" | "en";
}

/** 动画速度 */
export interface AnimationSpeed {
  /** 速度档位：relaxed 舒缓 / balanced 均衡 / optimal 最优 / snappy 疾速 / custom 自定义 */
  speedTier?: "relaxed" | "balanced" | "optimal" | "snappy" | "custom";
  /** 自定义档时长（ms），仅 speedTier == 'custom' 时生效；marqueeSpeed 为走马灯滚动速度（px/s，无单位） */
  speedCustom?: {
    swup?: number;
    entry?: number;
    entryStep?: number;
    entryMax?: number;
    contentDelay?: number;
    scroll?: number;
    float?: number;
    banner?: number;
    carouselTransition?: number;
    marqueeSpeed?: number;
    themeSwitch?: number;
  };
}

export interface ColorScheme {
  color_scheme: string;
  colorSchemeAnimation?: ColorSchemeAnimation;
}

export interface ColorSchemeAnimation {
  // 切换动画样式：fade 淡入淡出（默认）/ circle 圆形扩散 / wipe 角度擦除 / none 无动画
  style?: "fade" | "circle" | "wipe" | "none";
  // 速度曲线：default 默认 / linear 线性 / ease-in 缓入 / ease-out 缓出 /
  // ease-in-out 缓入缓出 / expo-out 指数缓出 / back-out 回弹
  // 动画时长写死并随曲线自动匹配（EASING_DURATION），不可单独配置
  easing?:
    | "default"
    | "linear"
    | "ease-in"
    | "ease-out"
    | "ease-in-out"
    | "expo-out"
    | "back-out";
  // 仅擦除样式生效：扫动方向（度），0° 从左到右，90° 从上到下
  angle?: number;
}

export interface ExternalFont {
  enable?: boolean;
  fontFile?: string;
  family?: string;
}

export interface StyleSwitches {
  // banner_wave 三选：disabled 关闭 / enabled 开启 / desktop_only 移动端关闭；
  // 保留 boolean 兼容旧版布尔配置（后台存量 true/false）
  banner_wave?: boolean | "enabled" | "disabled" | "desktop_only";
  navbar_blur?: boolean;
  card_hover_lift?: boolean;
  sakura?: boolean;
  enable_random_post?: boolean;
}

export interface FloatingButtons {
  enable_back_to_top?: boolean;
  enable_back_to_home?: boolean;
  enable_back_to_comment?: boolean;
  enable_toc?: boolean;
  customButtons?: FloatingCustomButton[];
}

export interface FloatingCustomButton {
  name: string;
  icon?: { value?: string };
  url: string;
}

// ========== 朋友圈设置 ==========
export interface Friends {
  pageSize: number;
  fetchLimit: number;
  enable_random_fish?: boolean;
}

// ========== 时间轴设置 ==========
export interface Timeline {
  subtitle?: string;
  /** 每页条目数量，0 或不设置则不分页 */
  pageSize?: number;
  entries?: TimelineEntries;
}

export interface TimelineEntries {
  items?: TimelineItem[];
}

export interface TimelineItem {
  title: string;
  type?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  organization?: string;
  position?: string;
  skills?: string;
  achievements?: string;
  links?: string;
  icon?: { value?: string };
  color?: string;
  featured?: boolean;
}

// ========== 技能设置 ==========
export interface Skills {
  subtitle?: string;
  /** 每页卡片数量，0 或不设置则不分页 */
  pageSize?: number;
  entries?: SkillEntries;
}

export interface SkillEntries {
  items?: SkillItem[];
}

export interface SkillItem {
  name: string;
  description?: string;
  icon?: { value?: string };
  category?: string;
  level?: string;
  years?: number;
  months?: number;
  color?: string;
}

// ========== 侧边栏 ==========
export interface Sidebar {
  widgetsConfig: WidgetsConfig;
  profile: SidebarProfile;
  announcement?: AnnouncementConfig;
}

export interface WidgetsConfig {
  widgets: Widget[];
  mobileWidgets?: Widget[];
  rightWidgets?: Widget[];
}

export interface AnnouncementConfig {
  enable?: boolean;
  position?: string;
  content?: string;
  enable_html?: boolean;
  content_height?: number;
  closable?: boolean;
  link?: AnnouncementLink;
}

export interface AnnouncementLink {
  enable?: boolean;
  text?: string;
  url?: string;
  external?: boolean;
}

export interface SidebarProfile {
  enable_profile?: boolean;
  display_position?: string;
  name: string;
  bio: string;
  avatar: string;
  url: string;
  /** 在线状态设置（后台「在线状态」子配置组） */
  statusSettings?: SidebarProfileStatusSettings;
  social_media: SocialMedum[];
}

export interface SidebarProfileStatusSettings {
  /** 功能总开关：关闭后隐藏状态表情与相关设置 */
  enable?: boolean;
  /** 当前状态：online 在线 / busy 忙碌 / dnd 勿扰 / sleep 睡觉 / away 离开 */
  status?: string;
  /** 各状态自定义文案（平级字段，留空使用默认） */
  online?: string;
  energetic?: string;
  emo?: string;
  study?: string;
  busy?: string;
  dnd?: string;
  sleep?: string;
  away?: string;
  /** @deprecated 历史嵌套结构，仅作兼容回退读取 */
  statusText?: SidebarProfileStatusText;
}

export interface SidebarProfileStatusText {
  online?: string;
  energetic?: string;
  emo?: string;
  study?: string;
  busy?: string;
  dnd?: string;
  sleep?: string;
  away?: string;
}

export interface Widget {
  value: string;
  sticky?: boolean;
  html?: string;
  title?: string;
  server?: string;
  type?: string;
  id?: string;
  play_mode?: string;
  volume?: number;
  api?: string;
  // music_api / hitokoto_api：原两者共用 api 字段，切换部件时值会互相覆盖；
  // 拆分后旧配置仍由模板以 music_api ?: api 回退读取
  music_api?: string;
  hitokoto_api?: string;
  site_start_date?: string;
  // 站点统计小组件展示项开关：原 6 项默认开启（未配置时字段为 null，!= false 即显示），
  // 新增的访问量 / 点赞数 / 评论数默认关闭（== true 才显示）
  show_posts?: boolean;
  show_categories?: boolean;
  show_tags?: boolean;
  show_total_words?: boolean;
  show_last_activity?: boolean;
  show_running_days?: boolean;
  show_visits?: boolean;
  show_upvotes?: boolean;
  show_comments?: boolean;
  tencent_key?: string;
  default_city?: string;
  fallback_text?: string;
  fallback_source?: string;
  counter_source?: string;
  counter_name?: string;
  counter_api?: string;
  counter_theme?: string;
  counter_padding?: number | string;
  limit?: number | string;
  steam_recent_count?: number | string;
  steam_show_stats?: boolean;
  steam_enable_link?: boolean;
}

// ========== 社交媒体 ==========
export interface SocialMedum {
  social_icon?: { value?: string };
  icon?: string;
  url: string;
  text?: string;
  url_type?: string;
  name?: string;
  custom_icon?: string;
}

// ========== 文章 ==========
export interface Post {
  license: License;
  contentDisplay: ContentDisplay;
  toc: Toc;
  summary?: PostSummary;
  /** 文章操作栏：点赞/分享/打赏 */
  actionBar?: PostActionBar;
}

export interface PostActionBar {
  /** 总开关 */
  enable?: boolean;
  /** 点赞 */
  like?: boolean;
  /** 分享 */
  share?: boolean;
  /** 打赏 */
  reward?: boolean;
  /** 打赏设置 */
  rewardSetting?: {
    title?: string;
    wechat_qr?: string;
    alipay_qr?: string;
    page_enable?: boolean;
    page_url?: string;
  };
}

export interface License {
  enable: boolean;
  name: string;
  url: string;
}

export interface ContentDisplay {
  showCover?: boolean;
  content_size: string;
  content_theme: string;
}

export interface Toc {
  enable_toc: boolean;
  toc_depth: number;
  /** 三栏布局下目录位置：right 右侧栏 / left 左侧栏 */
  position?: "right" | "left";
}

export interface PostSummary {
  enable_summary: boolean;
  summary_title: string;
  summaryEffect?: string;
}

// ========== 页脚 ==========
export interface Footer {
  /** 页脚样式：classic 经典 / card 卡片（魔改） */
  style?: "classic" | "card";
  beian: Beian;
  displayLinks: FooterDisplayLinks;
  customLinks?: FooterCustomLinks;
  friendLinks?: FooterFriendLinks;
}

/**
 * 页脚友情链接卡片墙。
 *
 * 数据链路（2026-09-14 起）：列表**不再服务端直出**，改由 footer-friends.js 调
 * 「Ethereal 配套」插件的随机端点 friends/random 取 N 条随机友链填入；服务端只输出
 * 外壳（标题 / 申请按钮 / 总数 / 空容器）。因此 Links 插件与配套插件
 * （metadata.name = `ethereal-companion`）同时可用、且总开关打开时才渲染。
 */
export interface FooterFriendLinks {
  /** 总开关，默认关闭 */
  enable_friend_links?: boolean;
  /**
   * 是否仅在首页页脚显示（默认关闭，即所有页面显示）。
   * 判定依据是 `<body class="is-home">`：该 class 服务端（Astro 的 isHomePage）
   * 输出首帧初值，运行期由 utils/banner-sync.ts 的 syncHomeClass 在每次
   * Swup page:view / 首屏初始化时按路径重算，因此 Swup 无刷新换页也准确。
   */
  is_home_only?: boolean;
  /** 是否显示「申请友链」按钮（默认开启），固定跳转 /links */
  show_apply_btn?: boolean;
  /**
   * 随机展示条数（每次从全部友链里随机挑这么多条）；0 / 空表示不带 size 参数，
   * 由插件侧 `friendsRandom.defaultSize` 决定条数。
   * 注意：Halo FormKit 的 number 字段实际存出来的可能是字符串，模板侧必须
   * 先做类型转换（见 FooterFriendLinks.astro 的 hbfMaxItems）再参与比较，
   * 所以这里放宽为 number | string，避免写出看似安全的数值比较。
   */
  max_items?: number | string;
  /** 移动端不显示页脚友链块（默认开启） */
  mobile_hidden?: boolean;
}

export interface FooterCustomLinks {
  items?: FooterCustomLink[];
}

export interface Beian {
  gongan_link: string;
  icp_link: string;
  gongan_text: string;
  icp_text: string;
}

export interface FooterDisplayLinks {
  enable_privacy: boolean;
  privacy_url: string;
  enable_rss: boolean;
  enable_sitemap: boolean;
  enable_theme_credit?: boolean;
}

export interface FooterCustomLink {
  name: string;
  url: string;
  html?: string;
}

// ========== 友链设置 ==========
export interface Links {
  features: LinksFeatures;
  ownerInfo: LinksOwnerInfo;
  applyFlow?: LinksApplyFlow;
  accordionPanel?: LinksAccordionPanel;
}

export interface LinksApplyFlow {
  applySteps?: ApplyStep[];
}

export interface ApplyStep {
  title: string;
  desc: string;
}

export interface LinksAccordionPanel {
  accordions?: AccordionItem[];
}

export interface AccordionItem {
  title: string;
  icon?: { value?: string };
  content: string;
}

export interface LinksFeatures {
  enable_comment: boolean;
  enable_apply_btn: boolean;
  enable_search?: boolean;
  enable_random_visit: boolean;
  /**
   * 头像排列最大数量（1~20，默认 10）。
   * 注意：Halo FormKit 的 number 字段实际存出来的可能是字符串，模板侧需先经
   * #conversions.convert(..., 'java.lang.Integer') 再参与比较。
   */
  avatar_max?: number | string;
  random_visit_groups: string;
}

export interface LinksOwnerInfo {
  owner_avatar: string;
  owner_name: string;
  owner_description: string;
  owner_url: string;
  owner_rss: string;
}

// ========== 外链跳转 ==========
export interface ExternalLink {
  enable_redirect?: boolean;
  redirect_delay?: number;
  redirect_prompt?: string;
  avatar?: string;
  open_new_window?: boolean;
  whitelist?: string;
}

export type LIGHT_DARK_MODE =
  typeof LIGHT_MODE | typeof DARK_MODE | typeof AUTO_MODE;
