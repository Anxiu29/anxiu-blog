<script setup lang="ts">
import type { DeviceDetail } from '../composables/useDevices'

defineProps<{
  detail: DeviceDetail | null
  webLimited?: boolean
  compact?: boolean
}>()

function formatRate(hz: number | null | undefined) {
  if (hz == null) return '无法读取'
  // 协议档位多为整数；USB bInterval 推算可能带小数
  return Number.isInteger(hz) ? `${hz} Hz` : `${hz.toFixed(1)} Hz`
}

function fallback(text: string | null | undefined, empty = '未提供') {
  if (text == null || text === '') return empty
  return text
}
</script>

<template>
  <div class="panel" :class="{ compact }" v-if="detail">
    <div class="grid">
      <div class="field">
        <span class="label">VID</span>
        <span class="value">{{ detail.vid }}</span>
      </div>
      <div class="field">
        <span class="label">PID</span>
        <span class="value">{{ detail.pid }}</span>
      </div>
      <div v-if="!webLimited" class="field">
        <span class="label">版本号</span>
        <span class="value">{{ fallback(detail.version) }}</span>
      </div>
      <div v-if="!webLimited" class="field">
        <span class="label">厂商描述符</span>
        <span class="value">{{ fallback(detail.manufacturer) }}</span>
      </div>
      <div class="field">
        <span class="label">产品描述符</span>
        <span class="value">{{ detail.product || '未提供' }}</span>
      </div>
      <div v-if="!webLimited || detail.pollingRateHz != null" class="field">
        <span class="label">回报率</span>
        <span class="value" :class="detail.pollingRateHz == null ? 'muted' : 'accent'">
          {{ formatRate(detail.pollingRateHz) }}
        </span>
      </div>
      <div v-if="!webLimited" class="field">
        <span class="label">USB Version</span>
        <span class="value" :class="{ muted: !detail.usbVersion }">
          {{ fallback(detail.usbVersion, '无法读取') }}
        </span>
      </div>
      <div v-if="!webLimited" class="field">
        <span class="label">Speed</span>
        <span class="value" :class="{ muted: !detail.speed }">
          {{ fallback(detail.speed, '无法读取') }}
        </span>
      </div>
    </div>
  </div>
  <div class="empty" v-else>
    <span class="empty-label">尚无设备信息</span>
    <p>在上方授权并选择设备后，这里会显示 VID、PID 和可读取的设备参数。</p>
  </div>
</template>

<style scoped>
.panel { margin: 20px 0 24px; }
.grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.field { display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; border-radius: 8px; background: var(--subtle); min-width: 0; }
.label { color: var(--muted); font-size: 13px; }
.value { color: var(--text); font-size: 16px; font-weight: 600; line-height: 1.6; overflow-wrap: anywhere; }
.value.accent { color: var(--accent); }
.value.muted { color: var(--muted); font-weight: 400; }
.empty { margin: 16px 0 20px; color: var(--muted); font-size: 13px; }
.empty-label { font-weight: 600; color: var(--text); }
.empty p { margin: 4px 0 0; }
@media (max-width: 600px) {
  .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .field:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .field { padding: 10px 12px; }
}
.panel.compact { margin: 0; }
.compact .grid { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 20px; }
.compact .field { flex-direction: row; align-items: baseline; flex-wrap: wrap; gap: 4px 8px; padding: 0; background: transparent; border-radius: 0; max-width: 100%; }
.compact .value { font-size: 15px; font-family: var(--mono); }
.compact .label { font-size: 13px; }
</style>
