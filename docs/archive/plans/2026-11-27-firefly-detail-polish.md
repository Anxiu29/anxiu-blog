> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../../README.md)。

# Firefly 对照优化实施计划

**目标：** 借鉴上游成熟的图文列表、目录跟随和响应式图片，保留个人博客已有布局与偏好。
**架构：** 延用 Astro、Vue、原生 CSS 和现有 ClientRouter；不替换主题或升级框架。
**设计方向：** 面向技术文章读者的个人博客，保留蓝色主题与现有内容，改善阅读和信息密度。DESIGN_VARIANCE=5，MOTION_INTENSITY=2，VISUAL_DENSITY=5。

## 对照依据

- https://github.com/CuteLeaf/Firefly/blob/master/src/components/layout/PostCard.astro ：标题优先、图文列表、摘要截断。
- https://github.com/CuteLeaf/Firefly/blob/master/src/styles/toc.css ：目录滚动边界、层级、当前项。
- https://github.com/CuteLeaf/Firefly/blob/master/src/components/common/ImageWrapper.astro ：尺寸化图片和响应式资源。
- 官方演示 https://firefly.cuteleaf.cn/ 已在浏览器检查；参考的是呈现细节，并不复制演示内容。

## 实施顺序

- [x] 文章布局：扩展 post-view.ts、预渲染偏好恢复和外观设置；在 journal-display.css 中添加图文列表。原卡片与紧凑视图保持可用，不覆盖保存的偏好。先验证存储/跨标签回归。
- [x] 图片：新增 JournalImage.astro，复用现有三张项目原图的构建副本；Astro Image 生成 WebP/srcset，封面和作品卡使用合适 sizes。公开原图路径不删除。
- [x] 目录：journal-reading.ts 只在当前章节改变时滚动侧栏容器；保持正文滚动位置与移动目录行为。覆盖上下越界、容器无溢出和边界钳制。
- [x] 验收：首页/归档三种视图、深浅色、390px 手机视口、文章锚点和目录；检查生成图片尺寸与文件体积，运行相关回归与完整构建。

## 保留约束

头像共用 profileConfig；四叶草仅用于 favicon；今日一言保持打字后停留 7 秒；不自动播放音乐；保留音乐宠物、已批准的 HID B 布局、相册和本地数据。此次不推送或公开部署。

- [x] 浏览器追加发现：二级页横幅重复页面标题，保留内容卡片的唯一可见标题，将壁纸过渡缩短为桌面 150px、手机 110px；首页一言与文章标题不变。

- [x] 验收追加修复：BlogSidebar 推荐列表的层级样式仅存在于未加载的 wallpaper-layout.css，将所需规则归入已加载的 journal-discovery-completion.css；不重新引入旧全局布局。

## 验收结果（2026-11-27）

- Astro check：243 个文件，0 errors、0 warnings；保留已有 journal-search.ts 的 keyCode 兼容提示。
- 完整 pnpm build 成功；pnpm check:journal：26/26 脚本通过。
- 图文列表偏好恢复、切换和跨标签更新通过；原卡片模式可切回，最终恢复浏览器原有 compact 偏好。
- 390×844 图文列表无根横向溢出；二级页横幅高度 110px、仅一个 h1。
- 1280×620 文章目录在正文进入末章后当前项为“参考资料”，目录自身滚动，当前项在容器范围内。
- 深浅主题均实际查看；归档搜索 WebHID 得到 3 篇，清空后恢复 9 篇。
- 归档 Anxiu 封面实际选择 480px WebP 17,274 bytes；原 JPG 153,187 bytes，约减少 88.7%。这是单张图片在该显示尺寸的资源差异，并非整站性能评分。
- 首页首个精选图片 eager/high，其余 lazy；图片具有 srcset，已保留公开原图路径。
- Sidebar 推荐链接为 grid，标题为 block，分类/标题/摘要分开显示。
- 首页音乐仍暂停、今日一言保留、头像同步；正文没有四叶草图片。
- 测试窗口缩放中有一条浏览器 View Transition “Viewport size changed” 中止记录；稳定尺寸下重新打开首页无应用错误。
- 截图：<本机工作区>/tmp/firefly-refinement-final.png、firefly-list-mobile.png、firefly-list-dark.png。综合检查日志：firefly-final-journal-check.log。

## 后续对照范围

本轮落实文章显示、阅读目录、图片及发现区细节。没有升级上游依赖、恢复模板演示内容、增加远程统计或评论服务；性能未做物理手机与线上网络测量。其余参考功能应继续按实际内容需求逐项选择。
