# 文章 AI 摘要实施计划

> 使用 `superpowers:executing-plans` 在当前会话执行；用户当时已要求直接推进，无需逐步确认。

**目标：** 为当时所有公开文章提供真实、易读的 AI 摘要。
**架构：** 在 Astro 文章头部元数据中保存 AI 摘要与内容指纹；服务端工具过滤过期或私密内容；使用原生可展开组件，在静态文字基础上渐进增强一次性打字效果。
**技术栈：** 现有 Astro、TypeScript、原生 CSS 与浏览器 API，不增加依赖或付费服务。
**设计依据：** `docs/superpowers/specs/2026-11-30-article-ai-summary.md`。

## 约束与审查重点

- 草稿、受保护文章与模板文章不显示摘要。
- 保留已有描述；生成文字以转义后的纯文本展示。
- 不在运行时调用模型，不处理密钥，不伪造 AI 生成进度。
- 测试标题/正文修改、CRLF 换行归一化、数据缺失与隐私过滤。
- 检查禁用 JavaScript 时的文字、手机布局、深色主题、展开/折叠、跳转全文与 Astro 导航清理。

## 任务

- [ ] 先添加 `scripts/check-article-summary.cjs`，运行并确认缺少工具函数时测试失败。
- [ ] 添加 `src/utils/article-summary.ts`、数据结构字段，以及 9 份以文章为依据的头部摘要，通过工具函数测试。
- [ ] 添加 `AiSummary.astro`、`journal-ai-summary.css` 与 `article-summary.ts` 控制器；在封面之前接入，并纳入 `journal-navigation` 生命周期管理。
- [ ] 将覆盖检查加入博客检查集，并更新写作说明，明确后续文章需要显式生成摘要。
- [ ] 运行 Astro 检查、完整构建与 31 项博客检查，验证桌面/手机渲染及交互。
- [ ] 审查差异、提交并推送，依照当时已有的发布授权核验 Vercel 生产环境。
