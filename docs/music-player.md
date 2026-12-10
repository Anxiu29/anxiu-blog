# 音乐、宠物与歌词维护

更新于 2026-12-10，描述当前源码。此前不断追加的体验与验收记录已移到[音乐历史记录](./archive/2026-11-27-music-player.md)。

## 播放与歌单

`/music/` 与顶栏播放器复用唯一的 `audio`，博客内部客户端导航继续播放。刷新、关闭标签、进入独立工具或外站会中断；页面初次打开不自动播放。

- **默认歌单**：通过同源 `/api/music-playlist/` 接口直接核验公开网易云列表，保留歌曲顺序；失败时保留可用列表。默认同步完成不能覆盖正在使用的个人歌单。
- **在线歌单**：手动选择网易云或 QQ，填写公开歌单链接或 ID。加载失败保留现有队列。
- **我的歌单**：在当前浏览器保存，最多 300 首；可通过当前列表的“＋”、导入当前列表、单曲链接/ID 或 HTTPS 音频地址添加。重复歌曲去重。

个人歌单支持拖拽、上移/下移及移除。添加和排序保留当前歌曲、音频地址与进度；点击个人曲目才切换到个人播放队列。移除当前歌曲后暂停并准备下一首，移除最后一首后回到默认队列且保持暂停。刷新后准备默认队列，已保存的个人歌曲仍可从标签页访问。

存储受限时保留本次内存中的编辑并显示未保存提示；清除浏览器数据、换域名或换浏览器不会自动迁移个人歌单。编辑不会同步到网易云或 QQ 账号。

音源、封面和歌词仍依赖外部接口；没有音乐平台账号、会员或版权权限集成。手动平台来源及单曲查询复用 Meting 音源接口，不代表所有歌曲可播放。

## 宠物与歌词

`/pet/` 集中设置与预览，也可直接控制共享播放器。导航、音乐页入口、右键或触摸长按小猫/歌词均可打开设置页。

- 支持双行横排、文字竖排和滚动歌词。竖排当前句与下一句各占一列；长句不折成额外列，超出高度的部分随播放进度在列内滚动，设置页预览使用相同规则。
- 小猫和歌词分别控制显示与大小；隐藏小猫后，实际歌词仍可显示、拖动。
- 支持字体、颜色、透明度、宽度、竖排高度、下一句、渐亮和时间偏移。
- 小猫、歌词和控制区共用一个位置锚点，拖动边界只按小猫本体计算，歌词大小不再把小猫推离边角。松手后歌词和控制区优先居中放在下方，不够时转到上方或侧面；窄屏按可用空间限制歌词高度。小猫隐藏时仍可拖动整块歌词，也可锁定位置或恢复右下角。
- 聚焦拖动手柄后，方向键移动 10px，Shift + 方向键移动 1px，Home 恢复位置。拖拽不会触发播放。

预览分为示例与实时歌词；示例仅展示样式。前奏、歌词加载失败及无歌词时，悬浮歌词留空，不虚构歌词。

## 主要文件与存储

- `src/components/journal/JournalMusic.astro`、`src/scripts/journal-music.ts`：共享播放器、来源切换、播放状态。
- `src/scripts/music-sources.ts` 与 `api/music-playlist.js`：来源解析、音源与默认列表核验。
- `MusicPersonalPlaylist.astro`、`music-personal-playlist.ts`、`music-personal-store.ts`：个人编辑区、事件接口和数据归一化。
- `src/pages/pet.astro`、`pet-studio.ts`：设置页与预览。
- `music-pet-preferences.ts`、`music-pet-drag.ts`、`PetPresentation.astro`：共享外观偏好、位置与显示结构。

个人列表键为 `anxiu-music-personal-playlist-v1`；宠物设置为 `anxiu-music-pet-settings-v1`，兼容尺寸键 `anxiu-music-pet-display-v1`；位置为 `anxiu-music-pet-position-v2`（保存相对位置；旧版像素坐标回到默认位置）。修改结构时处理旧数据与损坏数据，不直接清空访问者偏好。

## 检查

```powershell
node scripts/check-journal-music.cjs
node scripts/check-music-sources.cjs
node scripts/check-music-personal.cjs
node scripts/check-pet-preferences.cjs
node scripts/check-music-pet-drag.cjs
```

全站构建和验收命令见[当前状态](./site-status.md)。涉及播放与布局的修改，还应在浏览器检查播放中排序、默认同步并发、存储失败、跨页唯一音频、触摸拖拽、文字竖排和屏幕边缘。
