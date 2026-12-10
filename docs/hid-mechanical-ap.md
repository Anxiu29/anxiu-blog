# 机械轴键盘 AP V1.0.3 维护边界

整理于 2026-12-10，依据当前协议实现与已有测试；原始实施记录见[归档](./archive/plans/2026-12-09-mechanical-ap-v103.md)。原协议 PDF 不随本说明发布。

## 实现位置

协议 ID 为 `mechanical_ap`，独立于其他设备协议：

- `tools/readdevice/src/protocol/mechanicalAp.ts`：组帧、预设和响应解析。
- 同目录的 `mechanicalAp.selftest.ts`：协议向量、长度边界与异常回复。
- 同目录的 `mechanicalAp.integration.selftest.ts`：模拟 WebHID 交换、通知过滤与超时。
- 同目录的 `selftest.ts`：协议测试入口。

博客完整构建会生成 HID 静态工具，不手动编辑生成文件。

## 必须保留的约束

- 主机请求以 `06` 开始，设备响应以 `AA` 开始，命令在字节 1。通常为不含 Report ID 的 64 字节报文，零填充；不凭空增加校验和。
- VID/PID、Report ID、Usage Page 和传输通道未由协议资料明确，保持自动选择或手动配置，不写入猜测的固定值。
- 键值、颜色表及宏读取每片最多 56 字节；宏写入每包最多 59 字节。不同命令的数据起点不同，不能套用一份偏移。
- 区分默认/当前键表、主层/Fn 层；读取只是一个显式片段，不能假定键数或自动完整扫描。
- `0x23` 和 `0xF9` 是设备通知，不提供主机发送预设，也不在收到通知后自动写入设备。
- 声明长度超过实际报文时报告截断，不把补齐的零当作有效数据；等待回复时排除其他命令与异步通知。
- 宏索引及延时的未明确编码保持原始字节，不推测字节序。写入示例须保持明确标记。

## 验证方式

在博客仓库根目录：

```powershell
pnpm exec tsx tools/readdevice/src/protocol/selftest.ts
pnpm --dir tools/readdevice exec vue-tsc --noEmit
pnpm build:hid
```

模拟测试验证软件报文和状态处理，不证明真实设备兼容。连接设备后需由使用者主动授权；本维护整理没有连接硬件、发送报文或重新验证设备固件。
