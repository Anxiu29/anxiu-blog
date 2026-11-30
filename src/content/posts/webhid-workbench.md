---
title: 用 WebHID 抓包脚本，把页面操作和报文对应起来
published: 2026-11-23
description: 在键鼠网页驱动中记录 WebHID 调用，用操作快照整理报文并导出 JSON。
category: WebHID
tags: [WebHID, 工具使用, 抓包]
comment: false
updated: 2026-11-25
readingGuide:
  audience: 希望把网页上的一次操作与 WebHID 报文对应起来的开发者。
  preparation:
    - 在支持 WebHID 的浏览器中打开目标网页并连接设备。
    - 阅读脚本的匹配域名、安装方式和复刻功能限制。
  outcome: 按单次操作捕获增量快照，写清备注，并在刷新前导出 JSON。
aiSummary:
  text: "WebHID Workbench 脚本记录当前网页的 WebHID 调用与报告事件，用增量快照、备注和 JSON 导出把一次操作与报文对应起来。它不能替代系统级 USB 抓包，记录也会随页面刷新丢失；复刻只发送 OUT 报文，使用前需核对设备和快照，实际生效仍要结合协议验证。"
  source: Codex
  contentHash: cc48e57acfb1c4327bb3e5c1a000f54f5a86f1d03d68f86810155a48f3d6f87d
---
调试键鼠网页驱动时，单看界面的变化，很难知道一次点击到底触发了哪些设备指令。WebHID Workbench 油猴脚本会在匹配的页面里加入悬浮工作台，帮助把操作与报文对应起来。

[安装与使用说明 →](/tools/webhid-workbench/) · [阅读完整源码](/tools/source/webhid-workbench/)

## 它记录的是哪一层

脚本观察页面的 WebHID 调用与报告事件，包括 `sendReport`、`sendFeatureReport`、`receiveFeatureReport`，以及页面监听到的 `inputreport`。记录中可以查看方向、Report ID 和十六进制数据。

它观察的是当前网页与设备的通信，不能代替系统级 USB 抓包，也不能保证看到网页之外的全部通信。

## 一次只观察一个操作

比较容易分析的做法，是先连接设备、确认工作台正在记录，再只执行一个目标操作，例如修改一次 DPI。

操作后捕获增量快照，并写清备注。下一次操作再保存下一份快照，最后导出 JSON。这样能按操作分组查看，减少把初始化、读取配置与目标操作混在一起的情况。

记录与快照暂存在页面内存中，刷新或关闭前要先导出。清空实时缓冲区后，下一份快照的起点也会重新划定。

## 从报文继续判断

抓到数据只是分析的起点。需要对照协议核对命令、长度与状态字段，再通过设备实际效果确认功能。

例如，一次界面操作可能同时产生写入与读取。看到多条报文时，可以先按方向和命令整理，再检查哪些属于目标操作、哪些属于配置刷新。仅凭“有回包”还不能确认功能已经生效。

## 复刻功能的范围

当前原版脚本的复刻功能按记录的时间间隔发送快照中的 OUT 报文，只使用 `sendReport`，不包含 Feature Report。它会向当前打开的设备真实发指令，使用前需要核对设备和快照内容。

安装入口、匹配域名和完整限制放在[工具说明页](/tools/webhid-workbench/)。如果是按协议手动构造指令，可以改用 [HID 指令调试工具](/tools/hid/)，配合[通信验证记录](/posts/webhid-tool-guide/)一起查看。
