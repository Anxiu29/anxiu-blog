<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { APPEARANCE_KEY, DEFAULT_TRANSPARENCY, normalizeTransparency, readTransparency, saveTransparency } from '../appearance'

const emit = defineEmits<{ change: [value: number] }>()
const transparency = ref(DEFAULT_TRANSPARENCY)
const saved = ref(true)
const panel = ref<HTMLDetailsElement>()
function restore() {
  try { transparency.value = readTransparency(localStorage) } catch { transparency.value = DEFAULT_TRANSPARENCY }
  emit('change', transparency.value)
}
function update(value: number) {
  transparency.value = normalizeTransparency(value)
  emit('change', transparency.value)
  try { saved.value = saveTransparency(localStorage, transparency.value) } catch { saved.value = false }
}
function input(event: Event) { update(Number((event.target as HTMLInputElement).value)) }
function storage(event: StorageEvent) { if (event.key === APPEARANCE_KEY || event.key === null) restore() }
function outside(event: PointerEvent) {
  if (panel.value?.open && event.target instanceof Node && !panel.value.contains(event.target)) panel.value.open = false
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape' && panel.value?.open) {
    panel.value.open = false
    panel.value.querySelector('summary')?.focus()
  }
}
onMounted(() => {
  restore()
  window.addEventListener('storage', storage)
  document.addEventListener('pointerdown', outside)
  document.addEventListener('keydown', escape)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', storage)
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('keydown', escape)
})
</script>

<template>
  <details ref="panel" class="tool-appearance">
    <summary>外观<span aria-hidden="true" class="disclosure" /></summary>
    <section class="appearance-popover" aria-labelledby="appearance-title">
      <h2 id="appearance-title">页面外观</h2>
      <div class="range-heading"><label for="panel-transparency">面板透明度</label><output for="panel-transparency">{{ transparency }}%</output></div>
      <input id="panel-transparency" type="range" min="0" max="70" step="1" :value="transparency" :aria-valuetext="`${transparency}% 透明`" aria-describedby="transparency-help" @input="input" />
      <div class="range-labels" aria-hidden="true"><span>清晰</span><span>通透</span></div>
      <p id="transparency-help">数值越大，壁纸越明显。输入框保持清晰。</p>
      <div class="appearance-footer"><span role="status">{{ saved ? '自动保存到当前浏览器' : '当前浏览器无法保存，刷新后恢复默认' }}</span><button type="button" class="secondary" @click="update(DEFAULT_TRANSPARENCY)" :disabled="transparency === DEFAULT_TRANSPARENCY">恢复默认</button></div>
    </section>
  </details>
</template>

<style scoped>
.tool-appearance { position: relative; }
summary { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; padding: 7px 12px; border: 1px solid var(--input-line); border-radius: 8px; cursor: pointer; color: var(--text); background: var(--surface); font-size: 13px; list-style: none; white-space: nowrap; user-select: none; }
summary::-webkit-details-marker { display: none; }
summary:hover, details[open] > summary { border-color: var(--accent); color: var(--accent); }
.disclosure { width: 6px; height: 6px; border-right: 1.5px solid currentColor; border-bottom: 1.5px solid currentColor; transform: rotate(45deg) translateY(-2px); }
details[open] .disclosure { transform: rotate(225deg) translate(-1px, -1px); }
.appearance-popover { position: absolute; z-index: 5; top: calc(100% + 10px); right: 0; width: 310px; max-width: calc(100vw - 32px); padding: 20px; color: var(--text); background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 12px 36px #0b223026; }
h2 { font-size: 16px; margin: 0 0 20px; }
.range-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; font-size: 14px; }
output { color: var(--accent); font: 600 14px/1.6 var(--mono); }
input[type='range'] { display: block; width: 100%; min-height: 30px; margin: 8px 0 0; padding: 0; border: 0; background: transparent; accent-color: var(--accent); cursor: pointer; }
.range-labels { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; }
p { margin: 14px 0 18px; color: var(--muted); font-size: 13px; line-height: 1.8; }
.appearance-footer { border-top: 1px solid var(--line); padding-top: 14px; display: flex; align-items: center; gap: 12px; justify-content: space-between; }
.appearance-footer span { color: var(--muted); font-size: 12px; max-width: 150px; }
button.secondary { min-height: 34px; font-size: 12px; padding: 5px 9px; font-weight: 500; }
@media (max-width: 540px) { .appearance-popover { right: -60px; width: 300px; max-width: calc(100vw - 48px); } }
</style>
