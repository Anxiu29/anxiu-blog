> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../README.md)。

# ChronoFrame 本机相册（原生 Node）

2026-11-25 用户选择停止 Docker 路线，尝试直接运行 ChronoFrame。此前 Docker 安装未成功，本任务新增的 WSL 3.0.5 已卸载，两个安装包与空 Docker 日志目录已清理。本文取代此前的容器操作说明；历史诊断记录保留供追溯，不再要求修复 Windows 或安装 Docker。

当前正式 Node 服务已启动。用户已完成初始化并上传 1 张照片，处理完成、数据库检查通过。2026-11-25 按用户决定改为全站登录后可见：真实原图和缩略图匿名请求均拒绝，含真实照片的备份及独立应用启动演练通过；真实账号在浏览器中的登录、浏览与退出仍需用户确认。

## 位置与版本

- 博客：`<博客目录>`，只提供 `/photos/` 入口。
- 独立相册：`<本机工作区>/local-apps/chronoframe`，不进入博客、public 或 dist。
- 官方 ChronoFrame `v1.3.1`，源码提交 `970f21c0c8766fd5be66385a131a92260ada3ce2`。
- 独立便携 Node `22.23.4`、pnpm `10.34.6`，没有替换系统 Node 或博客依赖。
- 运行配置 `runtime.json` 记录版本、源码提交、官方 Node 校验和及本地构建适配。当前安装使用 `hoisted` 与文件复制模式。标准安装在目录链接步骤失败；工作区目录仍由 Junction 连接，本次命令环境的路径解析使服务器打包器把其中的 TypeScript 当成普通依赖。给 Nuxt 添加工作区路径映射，并在 Nitro 加载阶段转换这些 TypeScript 文件。转换不改写源码，不修改认证或相册业务逻辑。
- 私人数据：独立相册的 `.state/data/`；本机启动时自动生成数据库和会话密钥，不代表管理员已经创建。
- 日志：`.state/logs/`；备份：`.state/backups/`；恢复副本：`.state/restores/`。

## 启动、状态与停止

在博客目录 PowerShell 执行，`-NativeHome` 可显式覆盖本机位置：

```powershell
pwsh -File ./deploy/chronoframe/manage.ps1 -Action doctor
pwsh -File ./deploy/chronoframe/manage.ps1 -Action start
pwsh -File ./deploy/chronoframe/manage.ps1 -Action status
pwsh -File ./deploy/chronoframe/manage.ps1 -Action stop
```

也可直接运行独立相册目录的 `manage.ps1`。没有开机启动、后台自动升级或公网部署。启动只绑定 `127.0.0.1:3000`；检测到端口占用时拒绝，不停止其他项目。停止前检查 Node 路径、启动时间和完整入口路径，避免 PID 被复用时结束其他进程。Windows 停止使用进程终止，完整备份保留 SQLite 主文件与 WAL 等所有数据文件。

启动后打开 [本机相册](http://127.0.0.1:3000/)，使用已有账号登录。当前存储配置 `./data/storage`，以原生管理脚本固定的 `.state` 工作目录解析，照片保存在独立相册 `.state/data/storage`；无需重新设置，不要改到博客 `public`。导入私人照片前确认地图、地理编码、统计与其他外部服务设置，并在退出登录后检查相册、缩略图、原图及下载地址。没有完成这些验证前，不宣称“私人照片权限已通过”。

本机地址只在这台电脑有效；手机上的 localhost 指向手机自身。当前不开放局域网或公网。

## 备份和恢复

先停止相册及任何手动启动的同一服务，再备份。命令拒绝仍有本服务进程或 3000 端口占用的情况；Windows 无法从进程清单确认相对入口的工作目录，因此保守拒绝其他 `index.mjs` 服务，可能需要先停止无关的此类服务；不要在复制时运行其他写入该数据目录的程序。

```powershell
pwsh -File ./deploy/chronoframe/manage.ps1 -Action stop
pwsh -File ./deploy/chronoframe/manage.ps1 -Action backup
pwsh -File ./deploy/chronoframe/manage.ps1 -Action start
```

备份包含整个 `data`（照片、数据库、隐藏密钥及密钥目标）、`runtime.json`（含本地构建补丁）和逐文件 SHA256 清单。未初始化、缺少必要文件、目录链接、读写失败或校验失败均拒绝报告成功。备份使用新目录，不覆盖既有备份。备份未加密，应另存到受控磁盘。

使用 backup 命令实际输出的目录，恢复目标必须是 `.state/restores/` 下尚不存在的新目录：

```powershell
$snapshot = '<本机工作区>/local-apps/chronoframe/.state/backups/实际备份目录'
pwsh -File ./deploy/chronoframe/manage.ps1 -Action verify -BackupPath $snapshot
pwsh -File ./deploy/chronoframe/manage.ps1 -Action stop
pwsh -File ./deploy/chronoframe/manage.ps1 -Action restore -BackupPath $snapshot -TargetPath '<本机工作区>/local-apps/chronoframe/.state/restores/check-01'
```

恢复仅核对并复制文件，不替换当前 data，不自动启动恢复副本。新机器需恢复记录的源码版本、Node 与构建适配，再单独验证数据库、照片和权限。SHA256 用于发现损坏，并不能证明应用已恢复或防止恶意篡改。2026-11-25 已使用用户现有账号和 1 张照片进行独立恢复启动，数据库、存储隔离和匿名媒体拦截通过；尚未代替用户完成真实账号的浏览器登录和看图操作。

## 博客入口

构建时显式设置 `CHRONOFRAME_LOCAL_URL=http://127.0.0.1:3000/` 才显示本机入口。只接受该地址或精确的 `http://localhost:3000/`；配置不代表服务在线。普通公开构建保持变量为空，避免将本机跳转发布给其他访客。

## 依据与历史

- [官方源码运行说明](https://docs.chronoframe.art/development/contributing.html)
- [固定版本 v1.3.1](https://github.com/HoshinoSuzumi/chronoframe/releases/tag/v1.3.1)
- [此前安装诊断（已停止这条路线）](./plans/2026-11-25-chronoframe-runtime-setup.md)

本次真实运行和清理结果见 [原生运行记录](./plans/2026-11-25-chronoframe-native.md)。

## 全站登录保护（2026-11-25）

用户最终选择全站登录，替代此前的相册密码方案。当前固定版本没有内置全站开关，采用 self-hosted 本地补丁，复用现有 Nuxt 会话；runtime.json 的 nativePrivacyPatch 保存 8 个文件的内容与校验值。未登录访问页面跳到 /signin；照片列表、相册、原图、缩略图、头像及其他业务接口要求登录。登录页只获取固定的最小配置，不渲染照片容器；静态构建资源和必要认证接口保留。退出触发完整页面导航，丢弃上一份页面内存；私密响应 no-store，覆盖上游原图和头像的长期缓存设置。

现有账号具有管理权限，没有新增只读访客账号；不要把管理员密码当分享密码。登录保护无法撤回已下载的图片，也无法清除浏览器在此次修改前已经缓存的副本；第一次验收建议使用无痕窗口。Work 设置禁用了浏览器控制，未绕过或读取登录凭据，所以当前未宣称真实浏览器登录/退出、视觉和交互验收完成。

原生应用仍使用便携 Node 22.23.4。Windows 备份管理使用已有 D:/nsoft/nodejs/node.exe 26.5.0：本机命令环境下 Node22 的目录链接回归漏检，而系统 Node26 的 17 项测试全部通过。文件管理脚本在 Windows Node <26 时直接拒绝操作，不通过降低安全检查运行；新机器需准备管理 Node >=26 并重跑链接测试。

最新真实数据备份：`<本机工作区>/local-apps/chronoframe/.state/backups/2026-11-25T05-46-48.327Z-e1cb595a465e`，9 个文件，包含 8 个 data 文件与 runtime.json。独立恢复目录：`<本机工作区>/local-apps/chronoframe/.state/restores/populated-20261125-054639-817`。恢复前逐文件哈希匹配，SQLite quick_check=ok，users=1、photos=1，无待执行任务，所有本地存储路径限定在恢复目录。恢复应用只监听 127.0.0.1:3001，13 项实际端点检查和 56 个静态资源检查通过后停止；原服务 3000 保持运行。恢复副本及备份仍含私人数据，应与原数据同样保管。

新增回归保存在独立相册 checks/private-gallery.mjs，使用便携 Node 执行 --test；3 组覆盖服务端 HTTP 边界、客户端退出导航与真实 Local 图片流/HEAD/Range 缓存。既有 17 项备份管理回归使用系统 Node26 全部通过、无跳过。
