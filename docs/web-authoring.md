# 网页写作后台

入口为 `/admin/`。后台界面已接入博客源码，依靠 GitHub OAuth 登录与 Vercel 函数保存文章，不需要单独购买服务器或配置数据库。只有配置的管理员账号且拥有目标仓库写入权限，才能使用。

## 首次配置

在 GitHub 的 Settings → Developer settings → OAuth Apps 中创建自己的 OAuth App：

- 应用名称：例如“安秀博客写作后台”。
- Homepage URL：博客正式域名，例如 `https://anxiu-blog.vercel.app`。
- Authorization callback URL：正式域名加 `/api/authoring/callback`，例如 `https://anxiu-blog.vercel.app/api/authoring/callback`。

在 Vercel 项目环境变量中设置以下值，然后重新部署：

- `ADMIN_SITE_URL`：上述正式站点根地址，不能带路径、查询参数或账号信息。
- `ADMIN_GITHUB_CLIENT_ID`：OAuth App 的 Client ID。
- `ADMIN_GITHUB_CLIENT_SECRET`：OAuth App 的 Client Secret，只填入部署环境，不发到聊天或提交 Git。
- `ADMIN_SESSION_SECRET`：至少 32 字符的随机会话密钥。
- `ADMIN_GITHUB_USER`：管理员 GitHub 用户名，例如 `Anxiu29`。
- `ADMIN_GITHUB_REPO`：目标仓库，默认 `Anxiu29/anxiu-blog`。
- `ADMIN_GITHUB_BRANCH`：保存分支，默认 `master`。该分支应连接 Vercel 的生产部署。
- `ADMIN_GITHUB_SCOPE`：公开仓库默认 `public_repo`；私有仓库需显式设为 `repo`，并在 GitHub 授权相应范围。

可在自己的终端生成随机会话密钥；将输出直接填入 Vercel，不放入文档：

```powershell
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

密钥仅由服务端读取，不使用 `PUBLIC_` 前缀。后台未配置时会显示设置说明，不开放匿名编辑或备用登录。正式域名与预览域名需要分别匹配 OAuth 回调；不要让预览部署共用一个指向不同站点的登录配置。

## 使用流程

1. 打开 `/admin/`，使用配置的 GitHub 管理员账号登录。
2. 选择文章或点击“新文章”；填写标题、文章路径、日期、分类、标签与简介；“文章信息”可设置置顶与首页排序权重。
3. 编辑 Markdown，可插入格式、上传封面/正文图片，使用预览或分栏检查排版，也可进入专注写作。
4. “保存草稿”保存到仓库。AI 摘要为可选项，留空可直接发布；填写时需要提供真实来源，并核对与完整正文一致。
5. 保存成功只表示已创建 GitHub 提交，网站需要等待 Vercel 构建成功。用提交链接检查记录，随后确认线上文章。

已发布文章通过“更新发布”保存；“撤回文章”将其改为草稿，构建完成后才从博客页面移除。后台不删除文章或改写 Git 历史。

## 置顶与排序

在编辑器展开“文章信息”，勾选“在首页置顶”，或填写 0–9999 的首页排序权重；权重越大越靠前。先按是否置顶分组，组内按权重、发布日期排序，同日按路径稳定排列。未设置权重的旧文章按 0 处理，原有置顶保留；更新发布并构建完成后生效。

左侧“首页顺序 / 最新日期 / 标题排序”只切换后台列表，不修改文章。筛选“已置顶”也可找到尚未发布的置顶草稿；草稿不会出现在首页。

归档页支持首页顺序、最新发布、最早发布和标题排序，并把排序写入链接。分类、标签、搜索与排序可以组合使用，浏览器前后退会恢复选择。

## 草稿、摘要和图片

- 草稿不生成公开文章页面。**公开 GitHub 仓库里的草稿源码和上传图片仍然公开**，不能在其中保存隐私内容。
- 未核对或未完成的摘要暂存在 `editorDraftSummary` 元数据中，不作为有效 AI 摘要展示；摘要留空不影响发布；填写后需满足 20–400 字、填写来源，并核对与正文一致。清空摘要会移除旧摘要。后台不自动调用模型，也不生成假的 AI 来源。
- 图片上限 2MB，仅支持检查过签名的 PNG、JPEG、GIF、WebP。文件保存在 `public/uploads/posts/`，上传会单独创建提交，不会因取消文章编辑而自动删除。图片地址需等待构建生效。
- 普通 Markdown 预览会清理脚本、事件处理器与危险链接，不执行 MDX。教程扩展组件与文章目录内的相对图片，仍需在最终构建中验收。
- MDX、模板和密码保护文章在后台只读，继续使用本地流程维护。未知 YAML 字段会保留；路径在首次保存后固定。

## 编辑保护与限制

写入时核对 GitHub 文件 SHA，发现版本冲突会拒绝覆盖。此时保留编辑器内容，先“下载正文”留存，再重新加载并比较；下载只包含 Markdown 正文，不包含元数据。

切换文章或退出时会提示未保存修改；加载另一篇文章期间锁定旧编辑区。保存过程中继续输入的内容不会被返回结果清掉，页面会提示还有未保存修改。可勾选“在本机自动备份编辑内容”，输入停止约 0.8 秒后备份到当前浏览器，默认关闭。再次打开同篇文章会提示恢复或下载；备份只填入编辑器，不会自动提交 GitHub。仓库版本变化时禁止直接恢复，需先下载比较。未处理的旧备份或另一个标签页更新的备份不会被自动覆盖；保存成功时清理自己的已提交备份，保存期间新增的文字继续备份。清除浏览器数据或换设备不会保留本机备份；存储受限时有提示，仍应主动保存或下载。

登录会话最长两小时，GitHub token 保存在加密的 HttpOnly Cookie 中，不返回页面脚本。会话到期后通过右上角“重新登录”在新标签完成登录，再回原编辑器重试；写入前会重新获取 CSRF 状态。修改会话密钥会使已有登录失效。

## 本地开发

复制根目录 `.env.example` 为 `.env.local` 并填写本地配置（该文件被 Git 忽略）。本地 OAuth App 的站点地址使用 `http://127.0.0.1:4331`，回调为 `http://127.0.0.1:4331/api/authoring/callback`。正式与本地建议分别创建 OAuth App。

```powershell
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1 --port 4331
```

开发与 `pnpm preview --host 127.0.0.1 --port 4322` 通过 `server/authoring-dev.mjs` 使用相同处理器；Vercel 使用 `api/authoring/[action].js`。不配置密钥也可以查看未配置界面，不能真实登录或保存文章。当前 Astro 的原生 `astro preview` 忽略自定义 Vite 插件，因此仓库的 `pnpm preview` 使用轻量包装入口；不要改回原生命令来验证后台接口。预览仍只用于本地验收。

```powershell
node scripts/check-authoring-admin.mjs
node scripts/check-authoring-router.mjs
pnpm check
pnpm build
node scripts/check-journal.cjs --built
```

自动检查使用模拟 GitHub，不写入真实仓库。首次配置之后仍需实际验证管理员登录、草稿保存、图片上传、发布与构建状态；不能把模拟测试当作线上验收。
