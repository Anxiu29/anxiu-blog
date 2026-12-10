> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../../README.md)。

> 当前状态见 [2026-11-26 交付记录](../../site-status.md)。本文件保留为历史基线或参考研究池，旧的待验收描述不能直接代表今天的实现状态。

# 参照 Hyde Blog 的博客优化清单

更新时间：2026-11-25。目标是把安秀博客的整体完成度、阅读体验和日常功能做上来。优先恢复与利用现有 Firefly 能力，再有选择地移植 Hyde 的增强实现，减少继续叠加样式补丁。

用户已确认：希望认真模仿 `seasir.top`，并增加真正可用的待办和私人相册。清单研究完成后开始分批实施；第一批为首页与文章阅读样板，见[实施与验收记录](./2026-11-24-hyde-phase1.md)。尚未接入、未经验证的原型不记为完成。

## 2026-11-25 整站收尾记录

已合并阅读工具、动态目录、真实封面配置、版本化公告、侧栏收起、收藏分组搜索、教程步骤与代码分组、安全草稿创建，以及列表偏好和壁纸降级。逐项状态、验证证据、保留限制见[本地收尾验收记录](./2026-11-25-hyde-completion.md)，写作方式见[本地写作说明](../../authoring.md)。

浏览器控制在用户重启应用并打开正常页面后恢复，已完成首页五种宽度、搜索、手机导航、阅读工具、大图、收藏和音乐起播的部分实机抽查，见收尾记录的后续补充。J01–J04 等全站综合验收仍未全部完成；同标签连续播放、歌词、在线管理后台、外部聚合与公开相册仍未完成。此清单包含可选研究项，不把缺少真实数据或服务的模块伪装成已实现。

## 已核实的参考与当前状态

- [x] 确认参考仓库为 [Seasir-Hyde/Firefly-hyde](https://github.com/Seasir-Hyde/Firefly-hyde)。其 `src/config/siteConfig.ts` 的 `site_url` 为 `https://seasir.top`。
- [x] 检查线上[首页](https://seasir.top/)、[《待办》](https://seasir.top/posts/todo/)和[《ChronoFrame 私人相册部署教程》](https://seasir.top/posts/ChronoFrame/)的实际布局、文章结构与交互入口。
- [x] 固定源码核对版本：[0fbffca1962e2b3654e172884e5e048f18b52f84](https://github.com/Seasir-Hyde/Firefly-hyde/tree/0fbffca1962e2b3654e172884e5e048f18b52f84)，提交时间为 2026-11-20。线上页面与公开仓库这个版本存在差异，例如分享海报配置与线上按钮表现不完全一致；实施时以具体组件和浏览器验证为准。
- [x] 参考仓库声明 Firefly `6.16.9`、Astro `7.3.2`、pnpm `11.22.0`；本地项目声明 `6.12.3`、Astro `6.4.8`、pnpm `9.14.4`。需要逐项适配，不能直接覆盖依赖、锁文件和部署配置。来源：[参考 package.json](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/package.json)。
- [x] 本地仍保留 `MainGridLayout`、`PostCard`、用户资料、日历、目录、分享海报、相册卡片等原主题组件。新版主要使用 `JournalLayout`，没有接上许多原主题能力；配置开关打开不等于新版页面已经显示。
- [x] 上一轮音乐最小版本已实现并验证。当前仍有跳页后点击续播、外部音源依赖等限制，后续音乐增强继续列为待办。

**两个重要区别：**

1. Hyde 的《待办》是[一篇 Markdown 勾选清单](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/content/posts/Todo/Todo.md)，不是增删改查任务应用。本站需要同时考虑“公开的小站建设清单”和“自己的任务管理工具”。
2. ChronoFrame 是[独立的自托管相册项目](https://github.com/HoshinoSuzumi/chronoframe)。Hyde 的教程把它接到独立相册站点；博客自己的 `/gallery/` 则是扫描静态图片目录的另一套相册。不能把文章、静态相册与真正的私人照片服务混为一个功能。

完成标记的含义：源码存在、界面出现、交互通过、生产构建通过、部署验证完成是不同阶段。以下任务只有满足各自验收条件才勾选。

## A 架构与迁移基础

- [ ] **A01 建立隔离的参考预览。** 保留当前工作区及音乐改动，另建可回退的预览分支或目录。先复现参考站的首页和一篇文章，再推进全站。
- [ ] **A02 确定统一布局入口。** 对比恢复 `MainGridLayout` 与适配现有 `JournalLayout` 的成本，选一个主入口；避免长期维护两套导航、主题、侧栏和搜索逻辑。
- [ ] **A03 梳理主题组件依赖。** 移植前列出组件所依赖的配置、类型、图标、工具函数、样式、内容集合和初始化事件，避免只复制单个 `.astro` 文件后不断补缺口。
- [ ] **A04 合并视觉规则。** 当前 `JournalLayout` 依次导入九份样式文件。统一颜色、字体、圆角、阴影、间距、层级和断点，把已过时的覆盖规则移除。
- [ ] **A05 保住现有内容与功能。** 文章 URL、RSS、工具下载、WebHID、键位对齐、作品试玩、壁纸设置继续可用；原主题示例仍与正式内容区分。
- [ ] **A06 分开做依赖升级。** 先验证需要的功能能否在现有版本实现；若必须升级 Astro、Svelte 或 pnpm，单独处理依赖、CI 与部署兼容，不与视觉重构混在同一次大改中。

参考：[MainGridLayout](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/layouts/MainGridLayout.astro)、[配置说明](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/README.md)。

## B 整体视觉与首页结构

- [x] **B01 完整的横幅首屏。** 标题居中、简介和社交入口组合，内容区上接横幅；不再让作品介绍占满首页的主要视觉位置。沿用自己的壁纸与品牌。
- [x] **B02 横幅与内容衔接。** 借鉴波浪、渐变或柔和遮罩的过渡方式，控制高度与卡片重叠量；正文区域始终可读。
- [x] **B03 首页三栏。** 桌面显示左侧博主资料、中间文章流、右侧日常组件；平板保留一侧，手机回到清晰的单列。逐个断点检查列宽，而非机械缩小桌面布局。
- [ ] **B04 精简而完整的导航。** 按首页、文章、工具作品、日常、逛逛、关于组织入口。待办和相册可直接找到，不照搬没有内容的菜单。
- [x] **B05 下拉菜单的细节。** 图标、说明、悬停状态、点击外部收起、Esc 关闭、键盘焦点和手机导航一致；同一时刻避免展开多个互相遮挡的面板。
- [x] **B06 分类快捷栏。** 借鉴首页、归档数量、分类数量与主要分类的胶囊导航；选中状态明确，窄屏可滚动，数字来自真实内容。
- [x] **B07 统一卡片材质。** 背景灰蓝、柔和圆角、克制阴影、标题强调、图标底色与间距形成同一套规则。明暗主题都检查层次与文字对比。
- [ ] **B08 顶栏搜索。** 桌面提供清晰搜索入口与快捷键提示，移动端压缩为图标；保留标题、摘要、标签与工具搜索能力。
- [x] **B09 页脚完成度。** 统一版权、Astro/Firefly 署名、RSS 与联系入口；借鉴参考站的收尾层次。装饰图只用自己的或许可明确的素材。
- [ ] **B10 轻量动效。** 入场、封面缩放、按钮反馈与横幅动画统一节奏；尊重减少动态效果偏好。打字机和欢迎提示列为可关闭增强，不阻挡正文。

参考：[首页](https://seasir.top/)、[首页横幅文字](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/layout/BannerHomeTextOverlay.astro)、[导航配置](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/navBarConfig.ts)。

## C 文章卡片与内容组织

2026-11-25 第七批补充封面加载失败的替代提示，省去相关推荐中被 CSS 隐藏的图片，并整理相关推荐卡片布局，见[封面与卡片记录](./2026-11-25-hyde-covers.md)。代码、构建和 HTTP 检查通过；真实浏览器视觉与性能测量仍待完成，综合项保持未勾选。

- [x] **C01 大封面文章卡片。** 借鉴参考站封面在上、标题和信息在下的组织方式；保留列表模式作为选择，避免把所有文章都排成小缩略图。
- [ ] **C02 真实封面管理。** 每篇文章能配置封面与裁切位置，宽高比稳定；没有封面时使用明确的无图卡片，不给文章随意配不相干的项目截图。
- [ ] **C03 卡片信息层次。** 置顶、标题、日期、分类、摘要、标签、字数与阅读时间有清楚顺序。控制摘要行数，悬停和触摸状态一致。
- [x] **C04 置顶的小站手记。** 增加自己的公开建设清单，记录功能、问题和改进；借鉴《待办》的组织方式，完成状态跟随事实更新。
- [ ] **C05 分类、标签与专题互通。** 首页分类、归档筛选、文章标签和专题目录跳转一致；前进后退保留筛选条件。
- [ ] **C06 分页与发现。** 分页状态清晰，相关推荐与随机文章有不同目的；不推荐草稿、加密正文或模板演示。
- [ ] **C07 封面加载与失败回退。** 首张重点图合理优先加载，其他图懒加载；提供固定尺寸和失败替代，避免首屏抖动和长时间空白。

参考：[PostCard](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/layout/PostCard.astro)、[封面处理组件](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/CoverImage.astro)。

## D 两侧小组件

- [x] **D01 博主资料卡。** 背景封面、头像叠层、名字、简介、社交图标和真实文章统计组成完整资料卡；素材使用自己的。
- [ ] **D02 公告卡。** 可关闭、低干扰的欢迎与站点说明；关掉后按约定记忆，不在每次导航时反复弹出。
- [x] **D03 侧栏音乐入口。** 与顶栏和迷你条共用一个播放器状态，显示真实曲目与播放状态，不再另起独立音频实例。
- [ ] **D04 分类与标签组件。** 真实数量、展开收起、选中和悬停状态一致，数量较多时不无限拉长侧栏。
- [x] **D05 问候、时钟与日期。** 时间来自访客浏览器，文案随时段变化；切页和后台恢复后仍正确，无需请求访客 IP。
- [x] **D06 日历与文章热力图。** 能切换月份、回到今天，标出有文章的日期并跳转。复用本地已有 Calendar，先验证再补参考站增强。
- [x] **D07 动态与站点统计。** 展示真实开发动态、文章数、分类数、字数和最近更新；访客/浏览量没有后端数据时不显示虚构数字。
- [ ] **D08 可选的生活组件。** 今日一言、时间进度、天气可按价值逐项加入。天气需要可靠接口与失败状态；恋爱计时、番剧或游戏记录仅在有自己的真实资料时启用。

参考：[侧栏配置](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/sidebarConfig.ts)、[Calendar](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/widget/Calendar.astro)、[TimeGreeting](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/widgets/TimeGreeting.astro)。

## E 文章详情与阅读细节

2026-11-25 第四批已修复提示框/图片样式导入遗漏、字号级联冲突，整理正文样式并增加图片切换与动态内容增强，见[阅读改进记录](./2026-11-25-hyde-reading.md)。代码、构建与HTTP检查通过；本轮浏览器工具不可用，综合视觉和交互验收项保持待完成。

- [ ] **E01 文章横幅。** 按文章展示封面、标题与简介，和首页横幅形成统一风格；避免标题在横幅与正文重复占据过多高度。
- [x] **E02 标题和信息区。** 字数、阅读时间、发布时间、更新时间、分类、标签采用一致图标与间距；不显示一直加载的无数据浏览量。
- [x] **E03 正文导读卡。** 借鉴参考站摘要区的层次。人工摘要明确标注为导读或人工编写；只有真实生成且有来源记录时才标作 AI 摘要。
- [x] **E04 系列文章导航。** 文章开头可展开所属系列、当前位置及其他篇目，底部保留上一篇和下一篇；顺序可配置，不仅按发布时间猜测。
- [ ] **E05 正文排版。** 标题强调线、行高、段距、链接、行内代码、列表、引用、分隔线和脚注统一。以《待办》的清单和《ChronoFrame》的教程结构分别验收。
- [x] **E06 清单呈现。** 公开 Markdown 任务清单清楚区分未完成与已完成；不能把静态勾选标记伪装成会保存的任务应用。
- [ ] **E07 增强代码块。** 语言标识、文件名、复制反馈、长代码横向滚动和折叠一致，手机不会撑破正文。复用本地 Expressive Code 能力。
- [ ] **E08 提示块与仓库卡片。** 借鉴 Note、Tip、Important 等提示块和 GitHub 卡片。仓库数据请求失败时保留可用链接，不让整篇构建失败。
- [ ] **E09 双形态目录。** 桌面侧栏粘性目录、窄屏浮动/折叠目录、当前章节高亮、滚动定位与长标题换行均可用。
- [ ] **E10 沉浸阅读。** 可进入/退出、保留必要目录与退出按钮；字号调整、专注状态和滚动进度互不冲突。
- [ ] **E11 图片体验。** 点击查看大图、说明文字、键盘关闭、多图切换及适当缩放；退出后回到原来的阅读位置。
- [ ] **E12 文章底部。** 分享、复制链接、可选分享海报、作者、原文地址与许可形成完整收尾，不把打赏作为必需入口。
- [ ] **E13 更新与相关内容。** 真实的最后修改时间、适用条件提醒、上一篇/下一篇、相关推荐与随机发现。不是只因文章较旧就断言内容失效。
- [ ] **E14 浮动工具。** 目录、专注阅读、评论跳转、返回首页、返回顶部与环形进度形成一致工具组；手机不遮挡正文和音乐条。

参考：[文章页源码](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/posts/%5B...slug%5D.astro)、[摘要组件](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/widget/AiSummary.astro)、[沉浸阅读](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/immersive-reading-utils.ts)、[分享海报](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/misc/SharePoster.svelte)。

## F 真正可用的待办

这部分是用户要求的新增应用，参考仓库没有现成的任务管理实现可直接迁移。

- [x] **F01 定义数据与同步范围。** 区分自己的私人任务与公开的小站建设清单。明确先用浏览器本地存储，还是需要登录与跨设备同步；本地版不称为云端待办。
- [x] **F02 基本操作。** 添加、编辑、完成、恢复任务；支持 Enter 添加与明确的保存反馈，刷新后记录仍在。
- [x] **F03 整理任务。** 重要标记、截止日期、逾期提示、搜索和进行中/已完成筛选，排序规则稳定。
- [x] **F04 回收站。** 删除先进入回收站，能恢复；批量操作有清晰影响范围。
- [x] **F05 备份与迁移。** 导出、导入、结构校验、重复任务合并；导入失败不覆盖原数据。
- [x] **F06 侧栏与独立页面。** 首页轻量快速记录，完整页面管理任务；两者读写同一份数据。
- [ ] **F07 异常与可访问性。** 存储禁用、空间不足、损坏数据、空状态、长任务、键盘与手机操作都有处理。
- [x] **F08 与现有桌面项目区分。** 博客网页待办和 Windows 桌面待办项目分别说明；没有导入/同步协议前，不宣称共享任务数据。

## G 私人相册与 ChronoFrame

**已选路线（2026-11-25）：** 用户批准独立 ChronoFrame 方案，先准备本机运行、博客入口和备份恢复，不公开部署。G01/G02 代表用途和部署评估已经落定，已改用原生 Node 路线；上传、权限和真实照片恢复仍需独立验收。

- [x] **G01 确定相册用途。** 分清公开作品相册、仅自己可见、指定人分享，以及是否需要跨设备同步；权限和存储方案据此选择。
- [x] **G02 评估 ChronoFrame 部署。** 核对官方当前版本、原生 Node 运行、持久化目录、HTTPS、管理员账号、照片存储和升级恢复流程。服务器、域名和存储服务确定前不产生开支或公开部署。
- [ ] **G03 相册首页。** 封面卡片、名称、简介、日期、照片数量、标签、搜索与筛选；没有自己的照片时不冒充已有私人相册。
- [ ] **G04 照片浏览。** 瀑布流、缩略图、原图大图、上一张/下一张、缩放与手机手势。大量照片时按需加载。
- [ ] **G05 上传与整理。** 多图上传、相册归类、日期与标题编辑、进度、失败重试、重复文件处理；区分拍摄时间、文件时间和添加时间。
- [ ] **G06 真正的访问控制。** 私人照片的原图、缩略图、EXIF 与下载地址都受保护；不能只锁住 HTML，然后把原图留在公开的 `public/gallery`。
- [ ] **G07 加密实现独立评估。** 参考仓库的 `crypto-utils.ts` 按口令和 slug 确定性生成盐和 IV，不能原样当作新私人存储方案。若做本地加密版，使用每次加密独立的随机 IV，验证错误口令、篡改、锁定与内存清理。
- [ ] **G08 回收站与备份。** 误删可恢复，原图与数据库/元数据一起备份；实际演练一次新环境恢复，而不只检查“导出”按钮能点击。
- [ ] **G09 EXIF、位置与实况照片。** 若接入 ChronoFrame，逐项验证时间轴、拍摄参数、地图、Live/Motion Photo 等能力；公开分享前决定是否移除精确位置。
- [ ] **G10 迁移和运行边界。** 本地预览、正式域名和子域名的浏览器数据互相隔离；云端访问还取决于存储/CDN 权限。文案要说明实际范围。

参考：[博客静态相册页面](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/gallery/%5Balbum%5D.astro)、[图片目录扫描](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/gallery-utils.ts)、[参考加密实现](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/crypto-utils.ts)、[ChronoFrame 官方项目与部署说明](https://github.com/HoshinoSuzumi/chronoframe)。官方也说明：相册口令不能替代公开 S3、OpenList 或 CDN 原图链接本身的访问控制。

## H 音乐进一步打磨

2026-11-25 第五批已接入独立音乐页，复用一个播放器并提供明确的新标签阅读入口，见[音乐页实施记录](./2026-11-25-hyde-music-page.md)。本轮代码、构建和 HTTP 检查通过；真实浏览器实播与视觉待验收。同一标签内换页连续播放、歌词与可视化尚未实现，因此综合项目保持未勾选。

- [ ] **H01 多入口共享状态。** 顶栏面板、侧栏卡片、底部迷你条与可选独立音乐页都对应同一个音频实例。
- [ ] **H02 歌词与歌单。** 列表、循环/随机、歌词开关、滚动定位、封面失败回退；跨域歌词需要实际可用的来源或构建时处理。
- [ ] **H03 跨页面连续播放。** 评估恢复主题已有 Swup 生命周期和持久播放器；必须回归搜索、主题、目录、壁纸和第三方组件，避免只为音乐接入路由后破坏整站。
- [ ] **H04 控制与反馈。** 加载、缓冲、失败、重试、切歌竞态、Media Session、音量和静音状态一致。
- [ ] **H05 稳定且合适的音源。** 外链可用不代表长期稳定或获得再分发许可；为正式站配置合适音源，不未经许可把参考站 MP3 打包进本站。
- [ ] **H06 独立音乐页与可视化。** 作为后续增强评估，控制 Three.js、音频分析及动画开销；手机和减少动态效果偏好提供轻量模式。

参考：[MusicManager](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/features/MusicManager.astro)、[独立音乐页](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/music/index.astro)。

## I 社交、发现与个人内容

- [ ] **I01 友链页。** 搜索、标签、推荐说明、头像回退和随机发现；收藏与实际互换友链的关系标注准确。
- [ ] **I02 友链朋友圈。** 订阅真实 RSS/Atom，显示作者、来源、发布时间与抓取状态；缓存、去重、失效源和定时更新一并设计。
- [ ] **I03 动态。** 从现有开发动态起步，借鉴图片、短记录、置顶和独立详情组织；需要实时发布时再评估 Markdown、Memos 或管理端数据源。
- [ ] **I04 评论与留言。** 本地当前为 `type: none`。确定评论服务、管理入口与反垃圾策略后再接入，不能沿用参考站的服务地址。
- [ ] **I05 足迹与设备。** 可按真实资料整理地图、去过的地方与常用设备；精确位置、购买日期等内容由自己决定是否公开。
- [ ] **I06 作品展示。** 借鉴项目卡片、状态、技术栈、筛选、详情与外部链接的层次，保留安秀已有工具和作品入口。
- [ ] **I07 书签与阅读记录。** 从现有站点收藏扩展成分类清楚的书签导航；书影音、番剧和游戏记录仅在有真实数据时加入。
- [ ] **I08 管理端与监测。** 后台发文、友链申请、探测服务、访问统计作为独立服务能力评估；清楚列出认证、凭据、定时任务及维护需求。

参考：[朋友圈实现](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/moments.astro)、[动态配置](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/dynamicConfig.ts)、[服务配置](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/serviceConfig.ts)。

## J 每一批改动的验收

- [ ] **J01 定点视觉对照。** 首页、公开待办文章、教程文章、任务页、相册入口和相册大图各有截图；与参考站比较宽度、留白、层次和交互状态。
- [ ] **J02 多尺寸。** 320、390、768、1024、1280 和宽屏检查，无横向溢出、导航挤压、卡片断裂和浮层遮挡。
- [ ] **J03 明暗与壁纸。** 明暗主题、浅色/深色壁纸、动态壁纸、无壁纸和本地图片都检查正文可读性；切页后设置不丢失。
- [ ] **J04 键盘与触摸。** 焦点可见，Tab 顺序清楚，Esc 能关闭，关闭后焦点合理返回；大图、目录、输入与浮层均可操作。
- [ ] **J05 数据保护回归。** 不同浏览器、刷新、离线、存储禁用、容量不足、损坏备份、错误口令和误删恢复分别验证。
- [ ] **J06 外部服务失败。** 音源、封面、天气、GitHub、评论与 RSS 抓取失败时都有可读回退，不无限加载或阻断正文。
- [ ] **J07 搜索与收录。** Pagefind、RSS、canonical、OG、JSON-LD、sitemap 与 robots 一致；私人数据不进入索引、RSS、源码仓库或构建产物。
- [ ] **J08 性能。** 固定图片尺寸、缩略图、懒加载、按需交互；装饰和可视化不会让首屏必须下载重型脚本。真实测量后再决定是否保留增强效果。
- [x] **J09 工程验证。** 每个独立批次完成类型检查、适当的行为测试、项目代码质量检查和完整构建；新错误与既有告警分开记录。
- [ ] **J10 发布验证。** 本地预览、提交、部署和线上验证分别记录。上线后抽查文章、工具、下载、待办、相册、音乐与手机布局，不以“构建成功”代替“线上可用”。


## 第二轮深挖：从功能清单到可验收的体验

本轮继续实看归档、系列、书签、友链、漫游、动态、设备、项目、时间线、相册入口及外观面板，并检查相应源码。逐页观察、源码依据与取舍记录在[学习笔记](./2026-11-24-hyde-blog-observations.md)。

A–J 保留为主任务；K–S 是对它们的细化、遗漏流程和工程支撑，**不按条数计算新增功能或完成比例**。以下都是待实现、待验收的要求；写着“借鉴”不代表已经迁移。与参考站不同的验收要求，是对本站的建议，不能反过来当作参考站已经实现的事实。

## K 字体、视觉节奏与微细节

深化 B07、E05，先建立少量统一规则，再覆盖不同组件。

- [ ] **K01 中文、拉丁文与代码字体分工。** 借鉴参考站对正文圆体、横幅副标题和等宽代码分别配置的方式；先用许可明确的字体，检查英文、数字、标点及中英混排，不默认搬运它的字体文件。
- [ ] **K02 字体加载过程。** 验证慢网时先显示可读文字、字体替换后标题不严重跳行；按实际字符与字重评估子集，切换字体后目录和卡片高度能重新适应。
- [ ] **K03 统一间距与对齐。** 记录卡片内边距、图标与基线、标题与摘要距离、标签间距、栏间距，形成可复用变量；用首页卡片和教程信息区同时验收。
- [ ] **K04 交互状态的视觉层级。** 分别设计默认、悬停、按下、焦点、选中和不可用状态；不能只给所有状态统一变色。深色主题也能辨认边框、链接与辅助文字。
- [ ] **K05 长内容的边界。** 用超长标题、多行标签、长英文 URL、没有摘要和无封面文章验收；在合理位置换行，不能为保齐卡片而截掉关键信息。
- [ ] **K06 装饰的使用边界。** 页脚装饰、卡片边框、横幅波浪与主题色遵循同一风格；装饰不接收无意义焦点，不挤占主要信息，关闭装饰后布局仍完整。
- [ ] **K07 浏览器外壳颜色。** 借鉴 BrowserChrome 将 theme-color、color-scheme 与实际页面背景同步的方式；手机浏览器切主题、切页后工具栏颜色协调。桌面与手机分别实测。

参考：[fontConfig.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/fontConfig.ts)、[BrowserChrome.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/layout/BrowserChrome.astro)、[home-card-decor.css](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/styles/home-card-decor.css)、[subset-fonts.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/subset-fonts.ts)。

## L 导航连续性与组件生命周期

深化 A02、B05、H01、J04；页面切换是否自然，直接影响整站的完成度。

- [ ] **L01 返回列表保留上下文。** 从分类或搜索进入文章，再后退时保留筛选、页码和合理滚动位置；刷新或分享 URL 也能重现同一列表。不要只测试从首页点击一次。
- [ ] **L02 页内锚点与固定顶栏。** 目录链接、脚注、带 hash 的外链直达均定位到可见标题；前进后退不会把目标遮在顶栏下，标题变化后的旧链接有可理解的回退。
- [ ] **L03 切页过程反馈。** 借鉴轻量顶部进度与导航状态恢复；慢页面有反馈，失败可走正常链接。结束、取消和快速连点后不会残留进度条或空白正文。
- [ ] **L04 初始化和销毁。** 搜索、代码复制、图片查看器、目录、计时器和事件监听统一处理切页生命周期；往返同页多次，点击仍只执行一次，音频仍只有一个实例。
- [ ] **L05 浮层协同。** 搜索、主题设置、导航、播放器和移动目录建立关闭顺序；打开新浮层能合理收起旧浮层，Esc 关闭最上层，焦点回到触发按钮。
- [ ] **L06 状态存储分级。** 区分 URL 状态、会话状态和长期偏好；任务数据另行保护。存储被禁用或旧版本值无效时采用默认值，不能导致整个页面初始化失败。
- [ ] **L07 页面身份正确更新。** 切页后标题、canonical、社交元信息和阅读位置正确；如加入离开标签页的趣味标题，必须使用当前文章标题并可关闭，不能恢复成首次打开的标题。

参考：[swup-transitions.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/swup-transitions.ts)、[navigation-utils.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/navigation-utils.ts)、[TitleChange.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/features/TitleChange.astro)。

## M 搜索、归档、专题与分页的完整流程

2026-11-25 第八批修复归档筛选历史、中文组词、失效分类及状态区样式遗漏，见[归档筛选记录](./2026-11-25-hyde-archive.md)。归档7项、构建、既有功能及HTTP检查通过；真实浏览器返回、原生选择框、手机与辅助技术验收保持待完成。

2026-11-25 第六批为现有搜索补充正文匹配片段、关键词高亮、中文组词处理、键盘导航和 URL 恢复，见[搜索实施记录](./2026-11-25-hyde-search.md)。本轮行为、构建及 HTTP 检查通过；尚无真实浏览器 IME、焦点与视觉证据，因此综合项保持未勾选。M01 的按需索引迁移尚未实施。

深化 C05–C06、B08；关注找得到、看得懂、回得去。

- [ ] **M01 搜索按需加载及可恢复状态。** 借鉴 Pagefind 在交互时加载的方式；区分未输入、加载中、无结果、失败及结果列表，失败能重试，输入框保留用户输入。
- [ ] **M02 快速输入不会出现旧结果。** 借鉴防抖和请求序号；连续输入 A、B，再清空时，A 的迟到结果不能覆盖 B 或重新填回空面板。支持中文输入法组合过程。
- [ ] **M03 搜索结果的定位信息。** 显示有意义的标题、摘要和匹配片段，避免突出导航或页脚；可搜索范围清楚，公开文章与工具可发现，私人内容和草稿不得混入。
- [ ] **M04 归档年度折叠。** 借鉴年度标题、篇数、日期与文章标题的对应关系；折叠状态可辨认，空年份不出现，分类或标签筛选后数量与实际结果一致。
- [ ] **M05 专题顺序与当前位置。** 借鉴系列页折叠目录、篇数和顺序编号；文章里的专题导航与系列页共用顺序，当前篇醒目标记，折叠后的隐藏链接不接受键盘焦点。
- [ ] **M06 页码直接跳转。** 借鉴桌面省略号输入、手机当前页/总页数输入和固定宽度；只接收合理页码，越界有明确处理，Enter 确认、Esc 取消，筛选后页数变化正确。
- [ ] **M07 书签的分组搜索。** 借鉴站点图标、用途短句、分组跳转与分类搜索；无匹配分组隐藏，零结果有反馈。统一 favicon 失败回退，不能只按名字搜索而漏掉用途描述。

参考：[Search.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/Search.svelte)、[ArchivePanel.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/ArchivePanel.astro)、[PageJump.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/PageJump.svelte)、[index.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/series/index.astro)、[booknav.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/booknav.astro)。

## N 教程表达与内容创作能力

深化 E05–E08：好看还来自内容结构，不只是给正文换皮。

- [ ] **N01 教程前置条件。** 参考 ChronoFrame 教程的分节组织，为自己的教程写清适用版本、环境、准备项、成本前提和预期结果；步骤结束有验证方法，不能只有一长串命令。
- [ ] **N02 步骤组件。** 评估 Steps/StepItem 表达有顺序的安装流程；步骤编号、标题、代码与说明属于同一步，窄屏连续阅读，屏幕阅读器也能理解顺序。
- [ ] **N03 代码分组。** 借鉴多个系统、包管理器或配置版本的代码标签页；键盘方向键、Home/End 可切换，aria-selected 与可见内容同步，复制只复制当前代码。
- [ ] **N04 提示块内的内容标签页。** 评估 TabGroup 在 MDX 提示块内组织替代步骤的方式；验证嵌套语法，提供最小作者示例，构建失败能定位内容文件。
- [ ] **N05 手机代码复制。** 借鉴无悬停设备点按代码区显示复制按钮的方式；按钮有合适触摸面积，复制反馈清楚，权限失败有替代操作，点其他地方能收起。
- [ ] **N06 宽表格、公式与图表。** 借鉴只让宽内容自身横向滚动的处理；长表格、KaTeX、Mermaid 和长代码不会撑宽页面。切页及解锁后重新处理但不重复套容器。
- [ ] **N07 站内知识链接。** 评估 WikiLink 等简写，稳定映射文章 slug 和章节；缺失目标在构建时提示，重命名有处理。不为语法便利破坏现有公开 URL。

参考：[Steps.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/Steps.astro)、[TabGroup.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/TabGroup.svelte)、[CodeGroupManager.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/features/CodeGroupManager.astro)、[touch-copy-utils.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/touch-copy-utils.ts)、[content-overflow-utils.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/content-overflow-utils.ts)、[remark-wiki-link.js](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/plugins/remark-wiki-link.js)。

## O 友链从展示到维护的完整流程

深化 I01、I02、I08；公开列表、申请、内容订阅和日常维护分别验收。

- [ ] **O01 头像快捷访问。** 借鉴友链头像条连接卡片与站点的方式；站点名称和可访问标签齐全，悬停或聚焦可识别，减少动态效果时停下，不把关键链接只放进自动滚动条。
- [ ] **O02 可复制的本站信息。** 为站名、说明、网址、头像和 RSS 提供单项及整组复制；公开复制内容来自配置，复制反馈不移动布局，和首页元信息保持一致。
- [ ] **O03 清楚的友链申请说明。** 页面说明申请步骤、信息字段和处理状态；表单验证、提交中、成功、失败和重复申请都有设计。后端未接入前展示可用联系渠道，不做假提交。
- [ ] **O04 随机访问与漫游。** 把普通随机友链按钮作为基础，独立漫游页作为可选增强；学习长按/空格与 Esc 返回提示。提供普通链接与低动态模式，不自动把访客带离本站。
- [ ] **O05 朋友圈可追溯。** 每条外站文章标出作者、原站、发布时间和原文链接；搜索、分页和来源筛选围绕真实内容，抓取时间不冒充发布时间，更新失败不抹掉旧数据。
- [ ] **O06 订阅与探测分开。** 借鉴 RSS/Atom 发现、并发限制、超时与旧缓存；区分浏览器无法跨域、探测超时、文章订阅失效和网站实际离线，避免一次失败就给朋友挂异常标签。
- [ ] **O07 维护与提醒。** 定时更新、连续失败次数、人工复核和恢复状态可追踪；参考站 API 地址替换为自己的服务。公开页只展示必要状态，管理信息留在管理端。

参考：[FriendAvatarMarquee.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/friends/FriendAvatarMarquee.astro)、[FriendsMagicPortal.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/friends/FriendsMagicPortal.astro)、[links.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/links.astro)、[friends-feed.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/friends-feed.ts)、[friend-remediation.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/friend-remediation.ts)、[refresh-friends-feed.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/refresh-friends-feed.ts)。

## P 日常内容与个人页面的可信度

深化 I03、I05–I07；这些页面要有持续维护的真实内容，不能只增加导航入口。

- [ ] **P01 短动态的信息层次。** 借鉴置顶、作者、时间、正文、地点与图片的顺序；明确时区，长文可展开，图片和正文缺省时仍成形，不把构建时间当发布时刻。
- [ ] **P02 动态图片组合。** 借鉴单图、多图网格与多余数量提示；点开能看全组，图片有缩略图和失败反馈，关闭回到原动态，不一次下载全部原图。
- [ ] **P03 动态直达和评论按需加载。** 带 hash 的动态链接可定位跨分页记录，刷新仍可找到；评论折叠区按需初始化，反复展开与切页不会重复建立评论实例。
- [ ] **P04 项目展示的真实状态。** 以自己的工具和游戏为内容，明确开发中、已发布、归档等状态；技术栈、更新日期、体验、源码和文档入口各有用途，过滤结果与 URL 状态一致。
- [ ] **P05 时间线与技能的证据。** 时间线优先记录真实项目迭代和学习过程，技能连接对应作品或文章；不照搬参考页的示例院校、任职、成绩和占位链接，也不凭空填写熟练度数字。
- [ ] **P06 设备、书影音与足迹的维护。** 设备写真实用途与体验，记录可按类别筛选；阅读观看进度来源明确，足迹选择合适位置粒度。没有持续内容的模块先不放进主导航。
- [ ] **P07 关于页与整站身份。** 关于页、资料卡、社交、邮箱、作品作者和 RSS 用同一份身份配置；分别验证 mailto、站外链接和无障碍名称，防止把邮箱错拼成站内路径。

参考：[DynamicFeed.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/DynamicFeed.svelte)、[dynamic-gallery.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/dynamic-gallery.ts)、[dynamic-inline-comments.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/dynamic-inline-comments.ts)、[index.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/projects/index.astro)、[timeline.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/timeline.astro)、[devices.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/devices.astro)、[about.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/about.astro)。

## Q 可选择的外观与媒体体验

深化 B10、J03、H 与既有壁纸能力；不再为同一偏好增加互不相通的入口。

- [ ] **Q01 外观面板的信息组织。** 借鉴外观、壁纸、特效三组；常用设置优先，控件有当前值和含义，手机面板不超出视口，可通过键盘进入和退出。
- [ ] **Q02 偏好保存与恢复默认。** 主题色、字体、文章列表/网格、卡片样式可保存；默认值来自统一配置。提供可理解的恢复默认操作，只重置外观，不误删待办或相册数据。
- [ ] **Q03 壁纸模式的完整切换。** 整合已有横幅、全屏、透明覆盖、纯色模式；背景与卡片透明度、模糊、布局选项按模式出现，切模式后隐藏选项不继续产生错误影响。
- [ ] **Q04 轮播与动态背景的节制。** 横幅轮播、全屏轮播、视频、波浪、渐变和樱花各自可控；隐藏标签页、减少动态效果、节省流量场景有合理降级。读文章时不因换图闪烁正文。
- [ ] **Q05 封面偏好与列表模式配合。** 卡片封面、文章横幅和壁纸是不同用途，开关名称写清范围；切换列表/网格后保留正确页码、图片裁切和加载策略，手机默认值可单独确定。
- [ ] **Q06 媒体的浏览器限制。** 音乐首播、视频背景自动播放、音量与续播分别处理浏览器限制；加载、播放中、暂停和被阻止不能混为一种状态，不用虚假进度掩盖播放失败。
- [ ] **Q07 定位与个性化适度。** 天气允许手动选择城市或关闭。欢迎提示若需要位置信息，说明数据来源和用途；不因参考站展示地名，就默认复制访客 IP 定位服务。

参考：[DisplaySettingsIntegrated.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/DisplaySettingsIntegrated.svelte)、[FontSwitch.svelte](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/FontSwitch.svelte)、[setting-utils.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/setting-utils.ts)、[WallpaperSection.astro](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/layout/WallpaperSection.astro)。

## R 作者后台与发布闭环

深化 I08、J10；参考实现包含平台服务依赖，先评估适配，再决定接入范围。

- [ ] **R01 写作与元数据统一编辑。** 评估参考后台的 Markdown/MDX 编辑、预览与 frontmatter 管理；草稿、封面、slug、分类、标签、系列和发布日期有校验，编辑器预览尽量符合正式渲染。
- [ ] **R02 未保存状态与冲突。** 借鉴配置脏状态管理；切页、关闭前能识别未保存内容，保存失败不清空编辑区。多人或多设备编辑时识别版本冲突，不默默覆盖远端。
- [ ] **R03 图片上传的完整反馈。** 选择、上传中、成功、失败和取消都有反馈；成功插入正确资源路径，正文替换图片不直接删除仍被其他文章使用的文件。文件大小和支持格式说明清楚。
- [ ] **R04 配置编辑的可控范围。** 常用站点配置可表单化，复杂配置保留源码入口；提交前校验，出错指出字段。后台修改配置与本地仓库之间有明确同步和回退方式。
- [ ] **R05 保存、提交、构建和发布分开。** 后台明确区分内容保存成功、Git 提交成功、构建进行中、部署成功和线上验证成功；展示对应版本和错误，不把一个绿色提示代表全部完成。
- [ ] **R06 服务与认证适配。** 梳理参考后台的 EdgeOne、CNB、KV、JWT 与图床依赖，映射本站实际平台；仅服务端保管写入凭据，未配置的表单说明状态，不硬编码参考站端点。
- [ ] **R07 维护工具集中但不越权。** 友链申请、公告、短动态、设备和探测结果可逐步接入后台；按内容和维护职责限制操作，记录变更与恢复方法。先验证最常用发文流程，再扩展管理项。

参考：[README.md](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/README.md)、[PostEditorPage.tsx](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/PostEditorPage.tsx)、[BuildsPage.tsx](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/BuildsPage.tsx)、[SiteConfigPage.tsx](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/SiteConfigPage.tsx)、[siteConfigDirtyStore.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/siteConfigDirtyStore.ts)、[QiniuUpload.tsx](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/components/QiniuUpload.tsx)、[middleware.js](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/middleware.js)。

## S 资源、性能与部署的隐藏细节

深化 C07、J06–J10；这些不是首屏装饰，但决定博客能否长期稳定使用。

- [ ] **S01 重复请求合并。** 借鉴同 URL 的在途请求共享；侧栏和正文请求同一数据时不重复下载，失败后清理缓存并允许重试，不长期缓存一个失败的 Promise。
- [ ] **S02 坏图与替代资源。** 借鉴有数量上限的失败封面记录；回退图可用，已修复图片能重新尝试，存储失败无碍渲染。外部头像、图片防盗链和来源策略按资源分别配置。
- [ ] **S03 构建期数据缓存。** 借鉴 GitHub 卡片构建时获取、超时及旧缓存回退；访客不必为每张卡片消耗实时接口配额。显示必要更新时间，不把旧缓存假作实时数据。
- [ ] **S04 字体和媒体预算。** 记录首页必须下载的字体、图片、视频和脚本；按实际测量优化子集、尺寸及懒加载。播放器和图表按需加载，选择不保留收益不足的特效。
- [ ] **S05 失败与空状态统一表达。** 天气、统计、评论、朋友圈、相册和任务列表共用清晰的状态规范；无内容、请求失败、权限不足和等待加载不同，失败后停止无限转圈。
- [ ] **S06 构建指纹与真实缓存验证。** 借鉴构建版本信息与线上 HTML 版本对照；同时验证不带随机查询参数的正常首页，不能只靠绕过缓存的探针宣布更新已生效。
- [ ] **S07 路由与回归矩阵。** 新页面逐项验证直接打开、刷新、站内切页、返回、带 hash、分页及尾斜杠；部署平台重写、错误页和资源路径符合本站。记录实际测试结果与剩余问题。

参考：[fetch-dedup.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/fetch-dedup.ts)、[failed-covers.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/failed-covers.ts)、[generate-github-card-data.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/generate-github-card-data.ts)、[verify-deploy.ts](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/verify-deploy.ts)。

## 取舍与样板验收

- **先比较真实页面，再决定功能。** 首页、公开建设清单、技术教程、归档/搜索、任务应用和相册入口作为样板。每个样板记录参考截图、当前截图、差距、关联任务及通过条件，避免只凭记忆说“像了”。
- **首轮就处理细节。** K 的字体与间距、L 的返回和切页、M 的查找、N 的代码与宽内容，随主布局一起验收，不等功能全部铺开再统一补。
- **把可选内容留成可选。** 漫游、樱花、趣味标签页标题、书影音和复杂统计依赖真实内容、维护时间及性能测量；没有这些也应是一套完整博客。
- **参考站也需要筛选。** 本轮实际看到项目页和时间线中的示例内容；部分导航在当前宽度下拥挤。学习组织和表达方式，替换成本站真实资料并修正窄屏表现。
- **私人功能有独立边界。** F、G 的存储、备份、认证和权限先落定。后台、相册服务、评论、RSS 抓取不是打开一个前端开关就完成；每项写清服务成本和维护归属。

## 建议实施顺序

1. **先还原整体完成度：** A01–A05、B01–B09、C01–C04。先拿首页与两类文章做样板，确定布局和设计规则。
2. **补齐文章阅读：** E01–E14，连同 C05–C07、D01–D07。先复用已经存在的主题组件，解决“零散功能都有，但没有串起来”。
3. **完成自己的待办：** F01–F08。公开建设清单和私人任务应用分开验收。
4. **落定私人相册方案：** G01–G10。先确定本地、云端或独立 ChronoFrame，再补上传、浏览、备份与权限；不在用途未定时重写整套相册服务。
5. **逐项增强日常与社交：** H、I 和 D08。跨页面音乐、评论、朋友圈、天气、可视化分别做，不把所有外部依赖一次接入。
6. **将 K–S 的细项附到对应批次；每批都完成 J 的相关项。** 清单不等到全部做完才验收；每批形成可看、可用、可回退的结果。

## 复用范围与实施约束

Firefly-hyde 的代码使用 MIT 许可，迁移代码需保留原有版权和许可说明。文章、照片、头像、背景、音乐和个人身份信息不因代码开源就自动获得同样授权；本站使用自己的内容与合适素材。来源：[参考 LICENSE](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/LICENSE)。

ChronoFrame 当前官方项目另有自己的许可与部署边界，采用时按官方说明处理，不能把 Firefly 的 MIT 许可套用到它。源码版本与线上页面差异、服务器资源、评论服务、访问统计和跨设备同步方案均在对应任务中落实，不先假定已经具备。

第一批首页、共用导航、文章阅读和公开建设清单已接入博客主项目，并完成本地验收。第二批已接入真正可保存、编辑、完成及备份的浏览器本地待办，见[待办实施与验收记录](./2026-11-24-hyde-phase2.md)。第三批接入 `/photos/` 状态入口及 ChronoFrame 本机准备工具，见[第三批验收记录](./2026-11-25-hyde-phase3.md)。服务启动、管理员初始化和真实照片恢复待验证；浏览器控制在 Work 设置中被禁用，视觉验收也保持待验证。此前相册原型不计为完成。其余未完成项保持未勾选，局部细项即使已有实现也不代表整项验收通过。当前为本地预览，尚未部署。
