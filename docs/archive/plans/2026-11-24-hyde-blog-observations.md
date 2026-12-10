> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../../README.md)。

# Hyde Blog 第二轮学习笔记

核对日期：2026-11-24。用于指导安秀博客后续改版，与[实施清单](./2026-11-24-hyde-blog-checklist.md)配套。本轮先研究和补充计划，没有把下面这些能力直接上线。

## 证据如何阅读

- **实看：** 已在浏览器中打开并观察到的公开页面或交互。只证明当时看到的状态，不证明所有端、所有异常都正常。
- **源码：** 固定在公开仓库提交 `0fbffca1962e2b3654e172884e5e048f18b52f84`；说明代码包含某种实现，不等于确认线上采用相同版本，或后台已经部署可用。
- **建议：** 为本站提出的改进与验收，可能比参考站更严格，不写成参考站已有事实。

研究范围包括首页、两篇重点文章，以及归档、系列、书签、友链、友链漫游、动态、设备、项目、时间线、博客相册入口和外观面板。没有提交友链申请、发布评论、登录后台、解锁受保护相册或操作他人的私人内容。

源码总入口：[本次核对版本](https://github.com/Seasir-Hyde/Firefly-hyde/tree/0fbffca1962e2b3654e172884e5e048f18b52f84)。线上页面与这个提交可能不同，特别是近期更新和开关默认值。

## 1. 整体的完成度来自一致性

**实看：** 多种页面沿用横幅、资料卡、分类条和侧栏。中间内容换了，周围的视觉语言仍一致。文章、归档、书签和系列页不是各写一套独立小网站。

**值得学：** 统一内容宽度、卡片内边距、标题层级、图标底色和文字密度，再把不同模块接入。单独增加“时钟”“天气”不能替代这一层一致性。

**建议：** 先形成首页、清单文章、教程三张样板，再扩展其他页；样板必须同时看默认、交互展开、深色和手机状态。关联 B、K、J01–J04。

## 2. 字体是设计的一部分

**源码：** 配置区分正文、横幅标题、副标题、导航和代码字体；包含圆体与系统字体切换、字体子集处理。**实看：** 外观面板能看到默认字体与筑紫 A 丸两个选项，本轮没有更改其选中值。

**值得学：** 中文圆体的亲和感、拉丁文数字和等宽代码的清晰度分别处理；字体一变，行高、卡片高度和目录密度也会变化。

**建议：** 选择许可明确的字体后实测中英文和标点。低速加载、系统回退和用户切换都要验收；不将第三方字体文件随代码默认搬过来。关联 K01–K03。

来源：[字体配置](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/config/fontConfig.ts)、[字体切换](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/FontSwitch.svelte)、[字体子集脚本](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/subset-fonts.ts)。

## 3. 外观面板不只是一个深浅色按钮

**实看：** 面板分“外观”“壁纸”“特效”。外观含主题色相、字体、列表/网格、卡片装饰及边框选项；壁纸含横幅、全屏、覆盖透明、纯色及轮播、标题、波浪、渐变；特效页显示樱花开关。本轮切换的是面板标签，没有更改这些偏好。

**源码：** 保存和默认值读取集中于设置工具，部分控件按壁纸模式出现；BrowserChrome 将页面背景同步到浏览器主题色。

**建议：** 本站已经有壁纸功能，后续应整合入口与状态，加入明确的恢复默认，不能另做一套互相覆盖的存储。设置不应误删任务或照片。关联 Q、K07、L06。

来源：[外观面板](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/DisplaySettingsIntegrated.svelte)、[设置工具](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/setting-utils.ts)、[浏览器颜色同步](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/layout/BrowserChrome.astro)。

## 4. 归档、分类、系列分别解决不同问题

**实看：** [归档](https://seasir.top/archive/)按年份列日期与标题，年份可折叠并标篇数；[系列](https://seasir.top/series/)按专题折叠，展开后有顺序编号和文章链接。本轮展开了“开源项目”分组。

**值得学：** 时间回顾、主题筛选和连续教程不挤成一个页面。文章里的系列入口应与系列页使用同一份排序。

**建议：** 年度和分类的篇数基于过滤后的真实结果；没有内容的统计可隐藏。折叠项不能只在视觉上消失而仍被 Tab 聚焦。关联 M04–M05、C05。

来源：[归档面板](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/ArchivePanel.astro)、[系列页源码](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/series/index.astro)。

## 5. 搜索体验还藏在请求和页码里

**源码：** 搜索在用户交互时加载 Pagefind，有防抖与请求序号，避免迟到结果覆盖新输入；页码跳转区分桌面省略号输入与手机当前页输入，处理数字、边界、Enter 和 Esc。这里是代码核对，未声称已在真实手机完整验证。

**建议：** 用快速连续输入、清空、中文输入法、加载失败、越界页码和后退恢复验收。输入状态与 URL 应有一致规则。关联 M01–M03、M06、L01。

来源：[搜索](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/controls/Search.svelte)、[页码跳转](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/PageJump.svelte)。

## 6. 书签页重在用途和分组

**实看：** [书签导航](https://seasir.top/booknav/)有搜索、分组跳转、图标、名称和用途短句。输入 Astro 后，无匹配分组收起，保留相关站点。

**值得学：** 写出“这个站能帮我做什么”，比单纯堆网址有价值。统一图标、描述长度和分组让页面容易扫读。

**建议：** 本站先整理已经在用的工具；增加 favicon 回退、空结果与站外链接提示。搜索的分组计数明确是总数还是匹配数。关联 I07、M07。

来源：[书签页源码](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/booknav.astro)。

## 7. 友链页是完整的交往入口

**实看：** [友链](https://seasir.top/friends/)除了卡片，还有头像快捷访问、搜索和标签、随机访问、本站信息单项/整组复制，以及分步骤申请说明和表单。这里只观察了入口，没有发送申请，也没有测试实际审核结果。

**值得学：** 让来访者容易找到朋友，也容易拿到准确的本站资料；公开展示与后台审核是两段流程。

**建议：** 先做准确的本站资料和可用的联系渠道，再接真实申请服务。未接后端时不显示会“成功”的假表单。关联 O01–O03、I01、I08。

**实看：** [友链漫游](https://seasir.top/links/)是独立全屏视觉页，提示长按或空格随机访问、Esc 返回，画面有头像墙与隧道效果。本轮未触发随机跳转。

**建议：** 漫游保留为可选增强，基础随机链接先做好；有明确出口、普通链接回退和低动态模式。关联 O04。

来源：[头像条](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/friends/FriendAvatarMarquee.astro)、[漫游实现](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/friends/FriendsMagicPortal.astro)。

## 8. 朋友圈的质量在抓取与维护

**源码：** 订阅处理覆盖 RSS/Atom、URL 规范化、源发现、并发限制、超时和旧缓存；另有探测与异常处理脚本。该部分是源码研究，本轮未逐条验证线上订阅或探测的准确性。

**值得学：** 来源清楚、旧数据能保留、失败能解释，比卡片数量多更重要。网页无法跨域访问也不等于对方站点离线。

**建议：** 抓取发布时间、抓取时间和探测结果分开；连续失败后人工复核，不凭单次请求给友链下结论。把参考站硬编码 API 替换为自己的服务。关联 O05–O07。

来源：[订阅处理](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/friends-feed.ts)、[异常维护](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/friend-remediation.ts)、[刷新脚本](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/refresh-friends-feed.ts)。

## 9. 动态页有独立的阅读节奏

**实看：** [动态](https://seasir.top/dynamic/)加载后显示短记录，有年份筛选、搜索、置顶、作者、时间、地点、多图网格和评论展开入口；多图末格显示剩余张数。本轮未发布动态或展开评论。

**源码：** 有分页 URL、hash 定位跨页记录、图片查看及评论按需初始化；支持不同内容来源。源码存在不保证每个数据源都已正确配置。

**建议：** 本站用真实开发记录起步；分享链接能直接找到某条动态。单图、多图、无图、长文和加载失败都要看。关联 P01–P03、I03。

来源：[动态流](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/DynamicFeed.svelte)、[图片查看](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/dynamic-gallery.ts)、[评论初始化](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/pages/dynamic/dynamic-inline-comments.ts)。

## 10. 作品、设备、时间线可以互相佐证

**实看：** [项目](https://seasir.top/projects/)有状态筛选、搜索、日期、技术栈与源码/文档/详情入口；[设备](https://seasir.top/devices/)按类别展示图片、规格、用途相关信息和外链；[时间线](https://seasir.top/timeline/)有分类、时间区段和里程碑。

**需要筛选：** 项目页仍有“示例项目”和异常的示例日期，时间线存在模板学校、任职、成绩及 example.com 链接。不能把这些当作作者真实履历，更不能复制为自己的内容。

**建议：** 用自己的桌面待办、网页工具和游戏串起作品与迭代时间线。设备页写真实体验；不要为展示完整而编造购买价、经历或技能百分比。关联 P04–P07、I05–I07。

来源：[项目页源码](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/projects/index.astro)、[时间线源码](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/pages/timeline.astro)。

## 11. 教程需要更丰富、也更稳定的表达

**源码：** Steps/StepItem、TabGroup、CodeGroupManager 和 WikiLink 分别支撑步骤、内容标签、代码分组和站内简写链接；代码标签包含方向键、Home/End 和选中状态处理。触摸复制单独处理无悬停设备，宽表格与公式在切页和内容解锁后重新检查溢出。

**值得学：** 同一教程的不同安装路线能收在代码标签里，提示块补充容易忽视的前提，步骤末尾告诉读者如何确认结果。不是所有文章都需要这些组件。

**建议：** 先给作者一份可复制的最小写作示例，再做含代码标签、嵌套提示、宽表格和大图的真实教程样板；手机复制、键盘切换和内容解锁后均检查。关联 N、E05–E11。

来源：[步骤组件](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/common/Steps.astro)、[代码分组](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/features/CodeGroupManager.astro)、[触摸复制](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/touch-copy-utils.ts)、[宽内容处理](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/content-overflow-utils.ts)。

## 12. 顺滑切页背后是状态管理

**源码：** Swup 切页管理涉及进度条、导航可见性、侧栏、壁纸同步及内容替换后初始化；导航工具处理内部链接和锚点。另有标签页离开时改标题的个性化组件。

**值得学：** 把过渡与初始化放到统一生命周期，避免每次切页重复绑定事件。小动效应服务方向感，而不是遮住失败。

**建议：** 连续往返多个页面、返回搜索结果、加载失败以及中途取消都要测。趣味标题可能影响文章标题恢复，列为低优先级可选项。关联 L、J04、H01。

来源：[切页管理](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/swup-transitions.ts)、[导航工具](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/navigation-utils.ts)、[标题组件](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/components/features/TitleChange.astro)。

## 13. 待办和私人相册要沿用已确认的目标

**实看与源码：** 《待办》是一篇静态 Markdown 勾选清单；博客[相册入口](https://seasir.top/gallery/)有搜索、标签、封面、日期、地点和进入相册按钮，包含受保护入口。本轮没有解锁它。ChronoFrame 教程所指的独立相册服务与博客相册不是同一套系统。

**已经确认的本站目标：** 用户需要真正的待办管理与私人相册，而不只模仿文章外观。需要补足新增、修改、保存、同步范围、备份、删除恢复及访问权限。

**建议：** 公开建设清单、私人任务和照片权限分别落地。静态资源若仍可公开直达，给 HTML 加口令不等于照片已经私有；参考加密实现也不能直接当作新存储设计。具体问题与路线保留在 F、G。

来源：[参考待办原文](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/content/posts/Todo/Todo.md)、[ChronoFrame 官方项目](https://github.com/HoshinoSuzumi/chronoframe)。

## 14. 后台值得研究，但不是复制前端就能运行

**源码与文档：** 有独立后台，包含 Markdown 编辑、图片上传、配置表单与未保存状态、构建进度，以及部分内容管理；依赖平台函数、Git 服务、KV、认证与图床配置。本轮未登录后台，未验证它在当前线上部署的完整可用性。

**值得学：** 让写文章、改配置、看构建和维护友链形成闭环；保存内容、提交代码、构建和发布应该给出不同状态。

**建议：** 本站先核对部署平台和内容维护习惯，再选最小后台范围。参考 README 与根构建脚本之间的接线仍需实施时验证，不能默认替换地址即可。关联 R、I08。

来源：[后台说明](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/README.md)、[文章编辑](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/PostEditorPage.tsx)、[构建页](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/BuildsPage.tsx)、[配置未保存状态](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/admin/src/pages/siteConfigDirtyStore.ts)。

## 15. 资源和发布细节决定长期体验

**源码：** 同 URL 的在途请求会复用；失败封面记录有数量上限；GitHub 卡片可构建时取数据并保留旧缓存；部署校验除构建指纹外还检查正常首页 HTML 的 build-version，识别旧缓存。

**值得学：** 访客不必重复请求相同数据；外部服务出错不应拖垮全文；“部署成功”之后还要确认访客拿到的是新版本。

**建议：** 本站按实际平台适配，不搬运 EdgeOne 专属假设。正常 URL 与缓存探针都检查，不能只绕过缓存验证一次。请求失败应能恢复，而不是永久记住失败。关联 S、J06–J10。

来源：[请求去重](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/fetch-dedup.ts)、[坏封面缓存](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/src/utils/failed-covers.ts)、[仓库卡片数据](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/generate-github-card-data.ts)、[部署校验](https://github.com/Seasir-Hyde/Firefly-hyde/blob/0fbffca1962e2b3654e172884e5e048f18b52f84/scripts/verify-deploy.ts)。

## 下一步如何使用这些笔记

按清单的实施顺序推进；K–S 的细项随对应主任务一起做，不另开一轮“先堆功能、以后补细节”。每批只选择能完成验证的一组，记录截图、行为、构建与线上结果。内容不够的页面先整理真实资料，可选特效先评估价值。以上观察仍是研究依据，不是本站已完成的功能声明。
