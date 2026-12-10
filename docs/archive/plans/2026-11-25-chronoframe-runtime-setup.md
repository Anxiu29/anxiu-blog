> 历史归档：内容反映原记录日期，不作为当前操作步骤或运行状态。最新说明见[维护文档](../../README.md)。

# ChronoFrame 环境安装结果

> 2026-11-25 后续变更：用户已停止 Docker 路线，改试原生 Node 运行。本任务新增的 WSL 与安装包已经清理，Compose 和容器管理脚本移除。下文容器配置和安装结论为历史记录，不再作为当前操作步骤；当前方案见 [本机运行说明](../../chronoframe-local.md) 与 [原生运行记录](./2026-11-25-chronoframe-native.md)。

日期：2026-11-25。用户已明确允许安装 WSL 2、官方 Docker Desktop，并继续本机相册验收；协议确认与重启交给用户。

## 结果

- Microsoft WSL 3.0.5.0 运行时安装成功，MSI 返回 0；`C:/Program Files/WSL/wsl.exe --version` 返回 0，版本确认正确。
- WSL 默认版本为 2，但 WSL2 虚拟机不能启动。标准 `wsl.exe --install --no-distribution` 返回失败，Windows 无法识别 `VirtualMachinePlatform`，错误 `0x800f080c`。没有安装 Linux 发行版或创建账号。
- Docker Desktop 4.100.1 安装未成功，按用户安装器返回 1，并报告无法写入 `%LOCALAPPDATA%/Docker/log/host` 日志。已正常创建日志目录后重试一次，错误仍在；不能确定它是唯一安装失败原因。最终常见系统级和按用户目录中均没有 Docker Desktop 主程序。
- DISM CheckHealth 报告组件存储“可修复”。执行微软标准 `RestoreHealth /NoRestart`，Windows Update 下载并处理了修复文件，但最终返回 `0x800f081f`，缺少完整修复源。再次查询 VirtualMachinePlatform 仍为未知，CheckHealth 仍报告可修复。
- 最终待重启标记为 false。没有自动重启、接受 Docker 协议、修改访问控制、关闭安全防护或启动相册。
- 已检查工作区、现有项目根及常见下载目录，没有找到 `.iso`、`install.wim` 或 `install.esd` 修复源；这不代表其他位置一定没有。

## 下一步条件

需要匹配当前 Windows 11 专业版 24H2 x64（系统映像 10.0.26100.2605）的微软官方修复源，或先由用户修复系统。具备修复源后核对版本、体系结构、映像索引与更新级别，再进行源修复；不能只更换一个不匹配版本的 ISO 后继续。

Windows 组件修复后，重新检查虚拟机平台并继续 Docker 安装。Docker 协议由用户确认；在引擎实际可用后，才可启动本机 ChronoFrame、完成管理员向导及真实照片/权限/恢复验收。

## 安装包和校验

安装包保留在本目录，均在运行前核对官方 SHA256，且 Authenticode 签名为 Valid。

- `wsl.3.0.5.0.x64.msi`：Microsoft Corporation；SHA256 `2313efc5873e3f8552f42e77f950fabd913c0289078fa89d2100f3421a525eaa`。
- `Docker Desktop Installer-4.100.1.exe`：Docker Inc；SHA256 `98b24fd6f56313899953ca4d2ed05645d69963b598143b75c6585fa4f7f639b2`。

日志见本目录的 WSL、Docker 安装与 windows-restorehealth.log；DISM 组件清单另外保存在相邻 blog-redesign 目录。部分 WSL 重定向输出混有 Unicode 和原生命令编码，判断以独立 DISM 英文返回码、文件版本与最终状态查询为准。

官方依据：[WSL 稳定版](https://github.com/microsoft/WSL/releases/tag/3.0.5)、[Docker 发行记录](https://docs.docker.com/desktop/release-notes/)、[Windows 映像修复](https://learn.microsoft.com/en-us/windows-hardware/manufacture/desktop/repair-a-windows-image?view=windows-11)。

微软当前公开下载页提供 26H2，与本机 24H2 不同；没有擅自用它升级或重装系统。后续需要合适修复源后再继续。
