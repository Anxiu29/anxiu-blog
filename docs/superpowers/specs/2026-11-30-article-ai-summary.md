# 文章 AI 摘要设计

参考 https://seasir.top/posts/ai-summary-tutorial/ 的提前生成与浏览时逐字展示模式。

为当前 9 篇公开文章按完整正文生成独立摘要。frontmatter 的 aiSummary 保存 text、source 和 title/body 的 SHA-256；不复用 SEO description，不调用外部收费接口。修改正文或标题后旧摘要隐藏；草稿、加密和模板文章不显示摘要。后续文章需显式生成摘要，暂不自动调用模型。

摘要置于正文封面前。原生 details 默认展开、可折叠；正文已有阅读准备时继续保留。没有准备清单时摘要代替重复的简介导读。

视觉：延续蓝色与深浅主题；DESIGN_VARIANCE 6、MOTION_INTENSITY 3、VISUAL_DENSITY 3。进入视口后逐字展示一次，可跳过，结束隐藏光标。完整文字始终服务 SSR、无脚本与读屏；预留文本高度，减少动态效果直接显示全文。站内切页、关闭摘要与离开页面清理定时器。
