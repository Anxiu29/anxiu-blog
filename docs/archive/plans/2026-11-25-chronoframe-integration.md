> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../../README.md)。

# ChronoFrame 本地接入实施计划

> 2026-11-25 后续变更：用户已停止 Docker 路线，改试原生 Node 运行。本任务新增的 WSL 与安装包已经清理，Compose 和容器管理脚本移除。下文容器配置和安装结论为历史记录，不再作为当前操作步骤；当前方案见 [本机运行说明](../../chronoframe-local.md) 与 [原生运行记录](./2026-11-25-chronoframe-native.md)。

> **执行说明：** 按照 `superpowers:executing-plans` 逐项实施，用复选框（`- [ ]`）记录进度。

**目标：** 提供真实状态的博客相册入口及本机 ChronoFrame 运行和备份恢复工具。

**架构：** Astro 静态入口不读取私人数据；独立 Docker Compose 保存整个 data 目录。Windows PowerShell 启动 Node 内置库工具，备份冻结写入、校验完整性，恢复仅创建新目录。

**技术栈：** Astro、CSS、Node.js 内置库、PowerShell、Docker Compose。

**设计依据：** ../specs/2026-11-25-chronoframe-integration-design.md（用户已批准）

## 全局约束

- 暂不公开部署，不自动安装 Docker或创建管理员账号。
- 仅绑定 `127.0.0.1:3000:3000`；固定镜像 `ghcr.io/hoshinosuzumi/chronoframe:v1.3.1`。
- 私人数据、备份在被 Git 忽略的 `.local/chronoframe/`，不进入 public/dist。
- 入口仅接受 `http://127.0.0.1:3000/` 或 `http://localhost:3000/`，默认不填，不声称服务在线。
- 保留音乐、待办和旧相册；不提交、推送、部署；不添加博客运行时依赖。

## 审查重点

- URL 隐式标准化不能放过凭据、路径和查询；以精确允许值验证。
- 清单路径、重复路径、额外文件、软链接和篡改不能覆盖当前数据。
- 停止后出现另一共享挂载容器，备份必须拒绝并恢复原服务状态。
- Docker 缺失、引擎停止及端口占用不创建假成功状态。
- 未配置构建与手机页面不泄露本地地址或出现假上传/在线按钮。

### 任务 1： 本地运行与完整备份

**涉及文件：** `deploy/chronoframe/compose.yaml`, `deploy/chronoframe/manage.ps1`, `scripts/chronoframe-local.cjs`, `scripts/chronoframe-backup.cjs`, `scripts/check-chronoframe.cjs`, `.gitignore`。

**接口：** `createBackup({dataDir,backupRoot,composeFile,image})`, `verifyBackup(backupDir)`, `restoreBackup({backupDir,targetDir})`; `withStoppedService(adapter,operation)`（检查→停止→复查共享挂载→操作→恢复原状态）。CLI doctor/start/stop/status/backup/verify/restore。

- [x] 先写 Node 测试：完整字节往返、中文/隐藏文件、现有恢复目标拒绝、丢失/篡改/额外文件、清单逃逸、软链接拒绝和允许的密钥链接、安全冻结和失败恢复；运行并确认缺失功能失败。
- [x] 实现工具和只监听本机的 Compose；PowerShell 传递字面路径和参数，忽略私人目录。
- [x] 运行测试；doctor 在当前无 Docker 环境明确失败且不创建数据。Docker 实际启动和真实照片恢复保留待验。

### 任务 2： 博客相册入口

**涉及文件：** `src/data/chronoframe.ts`, `src/pages/photos.astro`, `src/styles/journal-photos.css`，桌面/手机导航、页脚、`blog-discovery.ts`，`scripts/check-chronoframe.cjs`。

**接口：** `getChronoframeEntry(raw?:string): {state:'unconfigured'|'configured'|'invalid';url:string|null}`，环境变量 `CHRONOFRAME_LOCAL_URL`。

- [x] 先写配置测试：空值、不安全/标准化变体拒绝、两种精确本地 URL 接受；运行确认缺失功能失败。
- [x] 实现入口和响应式页面；未配置展示真实状态，链接用途准确，不探测在线、不加载私人照片。
- [x] 运行 Astro 检查、完整构建及原音乐/待办/页面检查；检查默认构建无本地服务链接、配置构建只输出允许目标。
- [ ] 浏览器从实际导航进入，验证手机、桌面、明暗主题、正文与返回。

### 任务 3： 操作说明与收尾

**涉及文件：** `docs/chronoframe-local.md`、建设清单与实施验收记录。

- [x] 说明启动前置、首次初始化、暂停上传直到确认外部处理关闭、匿名原图权限检查、备份恢复及版本升级。
- [x] 完成一次独立代码审阅，修正重要问题并运行针对性验证。
- [ ] 保存截图，报告本地接入交付与 Docker/管理员初始化未验收边界。

执行记录保存在工作区 `tmp/blog-redesign/phase3-progress.md`。由于当前仓库含必须保留的未提交改动，本批沿用 staging + 原文件快照 + SHA256 校验；不运行依赖 git commit 的技能脚本，不清理前两批文件。

执行结果：产品代码、本机配置与工具已实现，合成测试和静态构建通过。Docker 实机验收与浏览器视觉验收未完成，具体见第三批验收记录；不是整套相册已上线。
