# ChronoFrame 本机相册维护

整理于 2026-12-10，依据仓库管理入口及现有原生管理脚本。此文档不声明相册当前在线；旧运行与安装记录见[历史目录](./archive/README.md)。

## 目录与运行边界

相册是博客之外的独立应用，不随博客构建或部署。独立目录应包含 `manage.ps1`、`runtime.json`、便携 Node 与应用输出；数据、日志和备份位于该目录的 `.state` 下。

博客的 `deploy/chronoframe/manage.ps1` 只是转发入口，按以下顺序寻找独立相册目录：

1. 命令参数 `-NativeHome`，默认取环境变量 `CHRONOFRAME_NATIVE_HOME`。
2. 仓库本地文件 `.local/chronoframe/native-home.txt`。

未找到目录或管理脚本时会报错，不会自动安装应用。迁移电脑后应重新配置目录；不要把私人路径指针提交到仓库。

现有应用固定在 ChronoFrame `v1.3.1`，使用便携 Node `22.23.4`；运行适配与隐私补丁由独立目录的 `runtime.json` 记录。Windows 文件管理另需已核验的管理 Node（当前 Windows 文件检查要求 >=26），以运行配置和管理检查为准，不应替换应用 Node 来绕过检查。

## 启动和状态

在博客仓库根目录执行，先把示例路径替换成实际独立目录：

```powershell
$galleryRoot = 'D:/你的私人应用目录/chronoframe'
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action doctor
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action status
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action start
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action stop
```

现有脚本只绑定 `127.0.0.1:3000`，端口被占用时拒绝启动；停止时核对进程归属。浏览器访问 `http://127.0.0.1:3000/`，手机的 localhost 指向手机自身。目录配置成功不等于服务已经启动。

## 备份与恢复

先停止相册和同一数据目录的其他写入进程，再备份。备份含数据库、照片与密钥，未加密，应按私人数据保存，不放入博客 `public`、Git 或公开托管目录。

```powershell
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action stop
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action backup
# 使用上一步实际返回的备份路径
$snapshot = Join-Path $galleryRoot '.state/backups/实际备份目录'
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action verify -BackupPath $snapshot
pwsh -File ./deploy/chronoframe/manage.ps1 -NativeHome $galleryRoot -Action restore -BackupPath $snapshot -TargetPath (Join-Path $galleryRoot '.state/restores/新的恢复目录')
```

恢复写入新的恢复目录，不替换现有数据，也不自动启动恢复副本。文件校验通过后，还应独立检查数据库、照片读取、账号登录与访问权限。需要恢复正常服务时再执行 `start`。

## 登录保护与博客入口

历史原生安装采用全站登录补丁，复用 Nuxt 会话；退出时完整导航，私密响应禁用缓存。升级或重建前核对 `runtime.json` 中的隐私补丁，并重新验证匿名照片列表、原图、缩略图和下载访问，以及登录、退出后的行为。历史服务端测试不能替代当前浏览器验收。

博客仅在本机构建显式设置 `CHRONOFRAME_LOCAL_URL=http://127.0.0.1:3000/`（或精确的 `http://localhost:3000/`）时显示本机入口。公开部署不要设置该变量；Vercel 构建会关闭本机跳转。博客部署不会公开或迁移独立相册。

本说明不包含账号、密钥、真实备份位置或私人照片。需要了解此前 Docker 停用、原生适配与测试过程时，查阅[归档的相册说明](./archive/2026-11-25-chronoframe-local.md)。
