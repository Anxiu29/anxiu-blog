<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import CommandPanel from './components/CommandPanel.vue'
import BlogWallpaper from './components/BlogWallpaper.vue'
import DevicePanel from './components/DevicePanel.vue'
import ToolAppearance from './components/ToolAppearance.vue'
import { DEFAULT_TRANSPARENCY } from './appearance'
import { useDevices } from './composables/useDevices'

const { mode, devices, selectedId, detail, loading, error, canRequestAccess, refresh, requestAccess } = useDevices()
const modeLabel: Record<string, string> = {
  tauri: '桌面端 · 完整设备信息',
  webhid: 'WebHID · 浏览器直连',
  unsupported: '当前浏览器不支持 WebHID',
}
const transparency = ref(DEFAULT_TRANSPARENCY)
const dark = ref(document.documentElement.dataset.theme === 'dark')
const media = window.matchMedia('(prefers-color-scheme: dark)')
function applyTheme(value: boolean) {
  dark.value = value
  document.documentElement.dataset.theme = value ? 'dark' : 'light'
}
function syncTheme() {
  let saved: string | null = null
  try { saved = localStorage.getItem('anxiu-theme') } catch { /* system theme remains available */ }
  applyTheme(saved === 'dark' || (saved !== 'light' && media.matches))
}
function toggleTheme() {
  applyTheme(!dark.value)
  try { localStorage.setItem('anxiu-theme', dark.value ? 'dark' : 'light') } catch { /* session-only theme */ }
}
function onStorage(event: StorageEvent) {
  if (event.key === 'anxiu-theme' || event.key === null) syncTheme()
}
onMounted(() => {
  syncTheme()
  media.addEventListener('change', syncTheme)
  window.addEventListener('storage', onStorage)
})
onUnmounted(() => {
  media.removeEventListener('change', syncTheme)
  window.removeEventListener('storage', onStorage)
})
</script>

<template>
  <BlogWallpaper />
  <main class="app" :style="{ '--panel-opacity': `${100 - transparency}%` }">
    <nav class="tool-nav" aria-label="工具导航">
      <div class="return-links"><a class="return-button" href="/tools/"><span aria-hidden="true">←</span>返回工具箱</a><a class="blog-home" href="/">安秀博客</a></div>
      <div class="nav-actions"><a class="guide-link" href="/posts/webhid-tool-guide/">使用说明</a><ToolAppearance @change="transparency = $event"/><button class="theme-toggle" type="button" @click="toggleTheme" :aria-label="dark ? '切换到浅色模式' : '切换到深色模式'">{{ dark ? '浅色' : '深色' }}</button></div>
    </nav>
    <header class="page-header"><h1>HID 指令调试工具</h1><p class="mode">{{ modeLabel[mode] }}</p></header>
    <section class="device-toolbar" aria-label="设备连接与信息" :aria-busy="loading">
      <label class="device-select"><span class="sr-only">已授权设备</span>
        <select v-model="selectedId" :disabled="loading || devices.length === 0">
          <option disabled value="">{{ devices.length ? '选择设备' : '未发现已授权设备' }}</option>
          <option v-for="d in devices" :key="d.id" :value="d.id">{{ d.label }}</option>
        </select>
      </label>
      <div class="device-meta"><DevicePanel v-if="detail" :detail="detail" :web-limited="mode === 'webhid'" compact /></div>
      <div class="device-actions">
        <button v-if="canRequestAccess" type="button" class="secondary" @click="requestAccess" :disabled="loading">授权设备</button>
        <button type="button" class="secondary" @click="refresh()" :disabled="loading || mode === 'unsupported'">刷新</button>
      </div>
    </section>
    <p v-if="mode === 'webhid' && !selectedId" class="notice">首次使用请点击「授权设备」，再选择要调试的接口。</p>
    <p v-else-if="mode === 'unsupported'" class="notice">请在电脑端使用 Chrome 或 Edge，通过 HTTPS 或 localhost 打开工具。</p>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-else-if="loading" class="status" role="status">正在读取设备信息…</p>
    <CommandPanel :device-id="selectedId" :device-vid="detail?.vid ?? devices.find((d) => d.id === selectedId)?.vid" :disabled="loading || mode === 'unsupported'" />
  </main>
</template>

<style scoped>
.app { --panel-fill: color-mix(in srgb, var(--page) var(--panel-opacity, 100%), transparent); min-height: 100dvh; background: var(--page); background: var(--panel-fill); max-width: 1400px; padding: 0 28px 32px; margin: 0 auto; }
.tool-nav { position: sticky; top: 0; z-index: 10; display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 68px; margin: 0 -28px 18px; padding: 10px 28px; font-size: 13px; background: var(--page); background: var(--panel-fill); backdrop-filter: blur(16px); border-bottom: 1px solid var(--line); }
.return-links, .nav-actions { display: flex; align-items: center; gap: 18px; }
.tool-nav a { display: inline-flex; align-items: center; min-height: 40px; white-space: nowrap; }
.tool-nav .return-button { gap: 8px; color: var(--text); background: var(--surface); border: 1px solid var(--input-line); border-radius: 8px; padding: 7px 13px; font-weight: 550; text-decoration: none; }
.return-button span { font-size: 18px; line-height: 1; }
.tool-nav .return-button:hover { color: var(--accent); border-color: var(--accent); background: var(--accent-soft); }
.blog-home, .guide-link { color: var(--muted); }
.blog-home:hover, .guide-link:hover { color: var(--accent); }
.theme-toggle { color: var(--text); background: var(--surface); border: 1px solid var(--input-line); padding: 7px 12px; min-height: 40px; font-size: 13px; font-weight: 400; }
.theme-toggle:hover:not(:disabled) { color: var(--accent); border-color: var(--accent); background: var(--surface); }
.page-header { display: flex; align-items: baseline; gap: 18px; flex-wrap: wrap; margin: 0 0 18px; }
h1 { margin: 0; font-size: 26px; line-height: 1.4; letter-spacing: -.025em; }
.mode { color: var(--muted); font-size: 13px; margin: 0; }
.device-toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 12px 20px; border-block: 1px solid var(--line); padding-block: 14px; margin-bottom: 24px; }
.device-select { flex: 0 1 280px; min-width: 200px; }
.device-select select { width: 100%; }
.device-meta { flex: 1 1 260px; min-width: 0; }
.device-actions { display: flex; gap: 8px; margin-left: auto; }
.notice, .error, .status { margin-bottom: 20px; }
@media (max-width: 900px) {
  .app { padding-inline: 20px; }
  .tool-nav { margin-inline: -20px; padding-inline: 20px; }
  .device-toolbar { gap: 12px 16px; }
  .device-meta { order: 3; flex-basis: 100%; }
  .device-select { flex: 1; }
}
@media (max-width: 540px) {
  .app { padding: 0 16px 24px; }
  .tool-nav { margin: 0 -16px 18px; padding: 10px 16px; min-height: 62px; gap: 10px; }
  .return-links, .nav-actions { gap: 8px; }
  .tool-nav .return-button { padding-inline: 10px; }
  .tool-nav .blog-home, .tool-nav .guide-link { display: none; }
  h1 { font-size: 23px; }
  .page-header { gap: 6px; margin-bottom: 16px; }
  .mode { flex-basis: 100%; }
  .device-toolbar { gap: 10px; padding-block: 12px; margin-bottom: 20px; }
  .device-select { flex-basis: 100%; min-width: 0; }
  .device-actions { width: 100%; margin-left: 0; }
  .device-actions button { flex: 1; }
}
</style>

<style scoped>
@media (prefers-reduced-transparency: reduce) { .app { --panel-fill: var(--page); } .tool-nav { backdrop-filter: none; } }
@media (forced-colors: active) { .app, .tool-nav { background: Canvas; } }
</style>
