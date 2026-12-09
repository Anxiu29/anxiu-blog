<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useProtocolCommands } from '../composables/useProtocolCommands'
import { toHex, toHexOmitTrailingZeros, parseHexBytes } from '../protocol/registry'
import type { ChecksumMode } from '../protocol/types'
import type { HidChannel } from '../hid/types'

const props = defineProps<{
  deviceId: string
  deviceVid?: string
  disabled?: boolean
}>()

const {
  protocols,
  protocolId,
  profile,
  presets,
  busy,
  error,
  requestHex,
  responseHex,
  requestDec,
  responseDec,
  parsedText,
  log,
  reportIdText,
  channel,
  timeoutMs,
  checksumMode,
  bodyLen,
  autoChecksum,
  rawHex,
  fillPreset,
  applyPresetWire,
  markReportIdUserEdited,
  markBodyLenUserEdited,
  sendPreset,
  sendRaw,
  readHsKeymap,
  readSlkDefKey,
  readTlwSnapshot,
  readRdrSnapshot,
  clearLog,
  buildPresetFrame,
  setProtocol,
  applyDeviceVid,
  onDeviceChanged,
  addPresetFromHex,
  deletePreset,
} = useProtocolCommands()

const tab = ref<'preset' | 'raw'>('preset')
const presetId = ref('')
const showAddForm = ref(false)
const newPresetLabel = ref('')
const presetMsg = ref('')
const copyMsg = ref('')
const frameCopyMsg = ref('')

watch([presetId, protocolId, reportIdText, bodyLen, channel, checksumMode, rawHex, tab], () => {
  frameCopyMsg.value = ''
})

async function copyOutgoingFrame() {
  if (tab.value === 'preset' && !presetId.value) return
  try {
    const text = tab.value === 'preset'
      ? toHex(buildPresetFrame(presetId.value))
      : rawHex.value.trim()
    if (!text) return
    await navigator.clipboard.writeText(text)
    frameCopyMsg.value = tab.value === 'preset' ? '完整报文已复制' : '编辑区报文已复制'
  } catch {
    frameCopyMsg.value = '复制失败，请在编辑区手动复制'
  }
}

watch(
  presets,
  (list) => {
    if (!list.find((p) => p.id === presetId.value)) {
      presetId.value = list[0]?.id ?? ''
    }
  },
  { immediate: true },
)

watch(presetId, (id) => {
  if (!id || tab.value === 'raw') return
  applyPresetWire(id)
})

watch(tab, (t) => {
  if (t === 'preset' && presetId.value) applyPresetWire(presetId.value)
})

watch(
  () => props.deviceId,
  (id, prev) => {
    clearLog()
    // Device switched (or first select): allow VID auto-match again.
    if (id !== prev) onDeviceChanged(props.deviceVid)
  },
)

watch(
  () => props.deviceVid,
  (vid) => applyDeviceVid(vid),
  { immediate: true },
)

function onProtocolSelect(ev: Event) {
  const el = ev.target as HTMLSelectElement
  setProtocol(el.value)
}

const previewHex = computed(() => {
  if (!presetId.value) return ''
  try {
    return toHexOmitTrailingZeros(buildPresetFrame(presetId.value))
  } catch {
    return ''
  }
})

const canSend = computed(() => !!props.deviceId && !props.disabled && !busy.value)

const showDump = computed(
  () =>
    protocolId.value === 'hs' ||
    protocolId.value === 'jp' ||
    protocolId.value === 'sparklink' ||
    protocolId.value === 'tlw' ||
    protocolId.value === 'rdr',
)

const dumpLabel = computed(() =>
  protocolId.value === 'tlw' || protocolId.value === 'rdr' ? '读取设备快照' : '读取全盘按键',
)

const dumpTitle = computed(() => {
  if (protocolId.value === 'sparklink') return '三次 DEFKEY 读 6×21 默认键值，输出可复制数组'
  if (protocolId.value === 'tlw') {
    return '当前固件（A3/A5/A7/A8/BA，Cs=00）分包读基本信息 / 功能区 / 按键 / 电量'
  }
  if (protocolId.value === 'rdr') {
    return '先发 0x10，再按 56 字节分包读取设备信息、功能区、按键矩阵 1、宏头、电量和 2.4G'
  }
  return '分包发送 82 01 get_buffer，解析为每层可复制数组'
})

const lenWarn = computed(() => {
  if (!rawHex.value.trim()) return ''
  const expected = bodyLen.value
  try {
    const n = parseHexBytes(rawHex.value).length
    if (expected > 0 && n > expected) {
      return `已解析 ${n} 字节，超过帧长 ${expected}，请改帧长或删多余字节`
    }
    if (expected > 0 && n !== expected) {
      return `已解析 ${n} 字节，发送时按帧长 ${expected} 末尾补 00`
    }
  } catch {
    /* ignore while typing */
  }
  return ''
})

async function onSendPreset() {
  if (!canSend.value || !presetId.value) return
  try {
    await sendPreset(props.deviceId, presetId.value)
  } catch {
    /* error ref set */
  }
}

async function onReadHsKeymap() {
  if (!canSend.value) return
  copyMsg.value = ''
  try {
    if (protocolId.value === 'sparklink') {
      await readSlkDefKey(props.deviceId)
    } else if (protocolId.value === 'tlw') {
      await readTlwSnapshot(props.deviceId)
    } else if (protocolId.value === 'rdr') {
      await readRdrSnapshot(props.deviceId)
    } else {
      await readHsKeymap(props.deviceId)
    }
  } catch {
    /* error ref set */
  }
}

async function onCopyParsed() {
  const text = parsedText.value
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    copyMsg.value = '已复制到剪贴板'
  } catch {
    copyMsg.value = '复制失败，请手动全选解析区'
  }
}

async function onSendRaw() {
  if (!canSend.value) return
  try {
    await sendRaw(props.deviceId)
  } catch {
    /* error ref set */
  }
}

function onFillPreset() {
  if (!presetId.value) return
  fillPreset(presetId.value)
  tab.value = 'raw'
}

function onToggleAddForm() {
  showAddForm.value = !showAddForm.value
  presetMsg.value = ''
  if (showAddForm.value && !newPresetLabel.value.trim()) {
    const first = rawHex.value.trim().slice(0, 8).toUpperCase() || '自定义'
    newPresetLabel.value = `自定义 ${first}`
  }
}

function onAddPreset() {
  presetMsg.value = ''
  try {
    const created = addPresetFromHex(newPresetLabel.value.trim() || '自定义预设')
    presetId.value = created.id
    showAddForm.value = false
    newPresetLabel.value = ''
    tab.value = 'preset'
    presetMsg.value = `已添加：${created.label}`
  } catch (e) {
    presetMsg.value = String(e)
  }
}

function onDeletePreset() {
  if (!presetId.value) return
  const cur = presets.value.find((p) => p.id === presetId.value)
  const label = cur?.label ?? presetId.value
  if (!window.confirm(`确定删除预设「${label}」？`)) return
  try {
    deletePreset(presetId.value)
    presetMsg.value = `已删除：${label}`
  } catch (e) {
    presetMsg.value = String(e)
  }
}

const channelOptions: { value: HidChannel; label: string }[] = [
  { value: 'auto', label: '自动' },
  { value: 'feature', label: 'Feature' },
  { value: 'output', label: 'Output' },
]

const checksumOptions: { value: ChecksumMode; label: string }[] = [
  { value: 'none', label: '无' },
  { value: 'ry_cs7', label: 'RY CS@7' },
  { value: 'tlw_cs', label: 'TLW Cs' },
]
</script>

<template>
  <div class="command-workbench" :aria-busy="busy">
    <section class="send-pane" aria-labelledby="command-title">
      <div class="pane-heading"><h2 id="command-title">指令发送</h2><div class="tabs" aria-label="编辑模式">
        <button type="button" class="tab" :class="{ active: tab === 'preset' }" :aria-pressed="tab === 'preset'" @click="tab = 'preset'">预设填包</button>
        <button type="button" class="tab" :class="{ active: tab === 'raw' }" :aria-pressed="tab === 'raw'" @click="tab = 'raw'">编辑发送</button>
      </div></div>
    <div class="transport">
      <label>
        协议
        <select :value="protocolId" :disabled="busy" @change="onProtocolSelect">
          <option v-for="p in protocols" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select>
      </label>
      <label>
        Report ID
        <input
          v-model="reportIdText"
          type="text"
          placeholder="自动 / 0x0A"
          :disabled="busy"
          class="narrow"
          title="发送时以当前值为准。可填 10、0x0A、0A。手改后不会被协议默认值覆盖"
          @input="markReportIdUserEdited"
        />
      </label>
      <label>
        通道
        <select v-model="channel" :disabled="busy">
          <option v-for="c in channelOptions" :key="c.value" :value="c.value">
            {{ c.label }}
          </option>
        </select>
      </label>
      <label>
        超时(ms)
        <input v-model.number="timeoutMs" type="number" min="10" max="5000" :disabled="busy" class="narrow" />
      </label>
      <label>
        帧长
        <input
          v-model.number="bodyLen"
          type="number"
          :min="profile.id === 'custom' ? 0 : 1"
          max="4096"
          :disabled="busy"
          class="narrow"
          :title="profile.id === 'custom' ? '0 = 不定长，不补齐' : undefined"
          @input="markBodyLenUserEdited"
        />
      </label>
      <label>
        校验
        <select v-model="checksumMode" :disabled="busy">
          <option v-for="c in checksumOptions" :key="c.value" :value="c.value">
            {{ c.label }}
          </option>
        </select>
      </label>
    </div>

      <p v-if="profile.note" class="hint protocol-note">{{ profile.note }}</p>
      <div class="preset-controls">
        <label class="preset-picker"><span class="sr-only">指令预设</span><select v-model="presetId" :disabled="busy || presets.length === 0">
          <option v-if="presets.length === 0" disabled value="">暂无预设，可在编辑区添加</option>
          <option v-for="p in presets" :key="p.id" :value="p.id">{{ p.label }}</option>
        </select></label>
        <button type="button" class="secondary" @click="onFillPreset" :disabled="busy || !presetId">填入编辑区</button>
      </div>

      <label v-if="tab === 'preset'" class="editor-field">组帧预览
        <textarea class="frame-preview" :value="previewHex" readonly rows="5" spellcheck="false" aria-label="组帧预览" placeholder="选择预设后显示组帧预览" />
      </label>
      <label v-else class="editor-field">报文体 Hex（不含 Report ID）
        <textarea v-model="rawHex" rows="5" spellcheck="false" :placeholder="'例: 帧长 ' + (bodyLen || '自定义') + ' 字节'" :disabled="busy" />
      </label>
      <p v-if="tab === 'raw' && lenWarn" class="warn">{{ lenWarn }}</p>
      <p v-if="tab === 'preset'" class="editor-note">预览省略末尾 00，复制时保留完整报文。</p>
      <label v-if="tab === 'raw' && checksumMode !== 'none'" class="check"><input v-model="autoChecksum" type="checkbox" :disabled="busy" />发送前自动校验</label>

      <div class="send-actions">
        <button v-if="tab === 'preset'" type="button" @click="onSendPreset" :disabled="!canSend || !presetId">{{ busy ? '收发中…' : '发送并接收' }}</button>
        <button v-else type="button" @click="onSendRaw" :disabled="!canSend || !rawHex.trim()">{{ busy ? '收发中…' : '发送并接收' }}</button>
        <button type="button" class="secondary" @click="copyOutgoingFrame" :disabled="busy || (tab === 'preset' ? !presetId : !rawHex.trim())">{{ tab === 'preset' ? '复制完整报文' : '复制报文' }}</button>
        <button v-if="showDump" type="button" class="secondary" @click="onReadHsKeymap" :disabled="!canSend" :title="dumpTitle">{{ dumpLabel }}</button>
      </div>
      <p v-if="frameCopyMsg" class="feedback" role="status">{{ frameCopyMsg }}</p>
      <p v-if="!deviceId" class="hint connection-note">请先在上方授权并选择设备；当前可以查看协议或编辑报文。</p>

      <div class="preset-management">
        <button type="button" class="link" @click="onToggleAddForm" :disabled="busy || (tab === 'raw' && !rawHex.trim())">{{ showAddForm ? '取消添加' : tab === 'raw' ? '存为预设' : '添加预设' }}</button>
        <button type="button" class="link danger-link" @click="onDeletePreset" :disabled="busy || !presetId">删除预设</button>
        <span>预设保存在当前浏览器</span>
      </div>
      <div v-if="showAddForm" class="add-form"><label>名称<input v-model="newPresetLabel" type="text" placeholder="预设名称" :disabled="busy" /></label>
        <p class="hint">保存「编辑发送」区当前 Hex，按协议保存在本机。</p>
        <button type="button" @click="onAddPreset" :disabled="busy || !rawHex.trim()">确认添加</button>
      </div>
      <p v-if="presetMsg" class="hint" role="status">{{ presetMsg }}</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-else-if="busy" class="status" role="status">正在发送并等待设备响应…</p>
    </section>

    <section class="receive-pane" aria-labelledby="response-title">
      <div class="pane-heading"><h2 id="response-title">接收与解析</h2><button v-if="log.length || requestHex || responseHex || parsedText" type="button" class="link" aria-label="清空结果与日志" title="清空回包、解析和收发日志" @click="clearLog" :disabled="busy">清空</button><span v-else class="pane-status">等待收发</span></div>
    <div v-if="requestHex || responseHex" class="result">
      <div class="field" v-if="requestHex">
        <span class="label">TX Hex（末尾 00 已省略）</span>
        <code class="mono">{{ requestHex }}</code>
      </div>
      <div class="field" v-if="responseHex">
        <span class="label">RX Hex（末尾 00 已省略）</span>
        <code class="mono scroll">{{ responseHex }}</code>
      </div>
      <div
        class="field"
        v-if="protocolId === 'sparklink' && (requestDec || responseDec)"
      >
        <span class="label">十进制（末尾 0 已省略）</span>
        <div class="dec-block">
          <div v-if="requestDec" class="dec-row">
            <span class="dec-tag">TX</span>
            <code class="mono">{{ requestDec }}</code>
          </div>
          <div v-if="responseDec" class="dec-row">
            <span class="dec-tag">RX</span>
            <code class="mono scroll">{{ responseDec }}</code>
          </div>
        </div>
      </div>
      <div class="field" v-if="parsedText">
        <div class="label-row">
          <span class="label">解析结果</span>
          <button type="button" class="link" @click="onCopyParsed">复制解析</button>
          <span v-if="copyMsg" class="hint-inline">{{ copyMsg }}</span>
        </div>
        <pre class="parsed">{{ parsedText }}</pre>
      </div>
    </div>


      <div v-if="!responseHex" class="packet-empty"><span class="label">RX Hex</span><p>{{ busy ? '正在等待设备响应…' : '尚未收到回包' }}</p></div>
      <div v-if="!parsedText" class="packet-empty parse-empty"><span class="label">解析结果</span><p>支持的协议会自动解析设备回包。</p></div>
      <div class="log"><div class="log-head"><h3>收发日志<span class="log-count">{{ log.length }} 条</span></h3></div>
        <p v-if="!log.length" class="hint">每次发送与接收会按时间记录在这里。</p>
        <ul v-else><li v-for="(item, i) in log" :key="i"><span class="time">{{ item.time }}</span><span class="dir" :class="item.direction.toLowerCase()">{{ item.direction }}</span><span class="note">{{ item.note || '' }}</span><code>{{ item.hex }}</code></li></ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.command-workbench { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 28px; align-items: start; }
.send-pane, .receive-pane { min-width: 0; }
.receive-pane { border-left: 1px solid var(--line); padding-left: 28px; }
.pane-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 18px; min-height: 44px; }
.pane-heading h2 { font-size: 19px; }
.pane-status { color: var(--muted); font-size: 13px; }
.tabs { display: flex; gap: 6px; }
.tab { min-height: 44px; font-size: 15px; background: var(--surface); color: var(--muted); border: 1px solid var(--input-line); padding: 7px 12px; }
.tab.active { background: var(--accent); color: var(--surface); border-color: var(--accent); }
.tab:hover:not(:disabled) { color: var(--text); background: var(--subtle); }
.tab.active:hover:not(:disabled) { color: var(--surface); background: var(--accent-hover); }
.transport { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px 12px; margin-bottom: 18px; }
.transport label, .add-form label { display: flex; flex-direction: column; gap: 6px; color: var(--muted); font-size: 13px; min-width: 0; }
.transport select, .transport input { width: 100%; min-width: 0; padding-inline: 10px; }
.transport input { font-family: var(--mono); }
.protocol-note { margin: 0 0 14px; }
.preset-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; }
.preset-picker { flex: 1 1 260px; min-width: 0; }
.preset-picker select { width: 100%; min-width: 0; }
.editor-field { display: flex; flex-direction: column; gap: 8px; color: var(--muted); font-size: 13px; }
textarea { width: 100%; min-height: 190px; resize: vertical; font-family: var(--mono); font-size: 15px; line-height: 1.8; background: var(--surface); }
.frame-preview { cursor: text; }
.editor-note { color: var(--muted); font-size: 13px; margin: 7px 0 0; }
.send-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
.send-actions > button:first-child { min-width: 140px; }
.check { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: 13px; min-height: 44px; margin-top: 4px; }
.warn { margin: 7px 0 0; color: var(--warning); font-size: 13px; line-height: 1.7; }
.hint { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.7; }
.connection-note { margin-top: 12px; }
.feedback { color: var(--accent); font-size: 13px; margin: 8px 0 0; }
.preset-management { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 14px; margin-top: 12px; }
.preset-management > span { font-size: 13px; color: var(--muted); }
button.link { font-size: 13px; color: var(--accent); background: transparent; padding: 6px 2px; border: 0; min-height: 44px; font-weight: 400; }
button.link:hover:not(:disabled) { background: var(--accent-soft); }
button.danger-link { color: var(--danger); }
button.danger-link:hover:not(:disabled) { background: var(--danger-soft); }
.add-form { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 12px; padding: 14px; background: var(--subtle); border: 1px solid var(--line); border-radius: 8px; margin: 8px 0 12px; }
.add-form label { flex: 1 1 200px; }
.add-form input { width: 100%; }
.add-form .hint { flex-basis: 100%; }
.result { display: flex; flex-direction: column; gap: 14px; }
.field, .packet-empty { min-width: 0; background: var(--surface); border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; }
.field { display: flex; flex-direction: column; gap: 10px; }
.label { font-size: 13px; color: var(--muted); }
.mono { display: block; color: var(--text); font-size: 15px; line-height: 1.8; overflow-wrap: anywhere; white-space: pre-wrap; max-height: 190px; overflow: auto; }
.label-row { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.hint-inline { color: var(--accent); font-size: 13px; }
.parsed { margin: 0; color: var(--text); font-size: 15px; line-height: 1.8; white-space: pre; max-height: 360px; overflow: auto; user-select: text; }
.dec-block { display: flex; flex-direction: column; gap: 10px; }
.dec-row { display: flex; align-items: flex-start; gap: 12px; }
.dec-tag { color: var(--muted); font: 600 13px/1.8 var(--mono); }
.dec-block .mono { flex: 1; min-width: 0; }
.packet-empty { margin-top: 14px; min-height: 108px; }
.receive-pane > .pane-heading + .packet-empty { margin-top: 0; }
.packet-empty p { color: var(--muted); font-size: 15px; margin: 14px 0 4px; }
.parse-empty { min-height: 128px; }
.log { border-top: 1px solid var(--line); padding-top: 14px; margin-top: 20px; }
.log-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.log-head h3 { font-size: 16px; font-weight: 600; margin: 0; }
.log-count { color: var(--muted); font-size: 13px; font-weight: 400; margin-left: 12px; }
.log ul { list-style: none; margin: 0; padding: 0; max-height: 260px; overflow: auto; }
.log li { display: grid; grid-template-columns: 76px 28px minmax(0, 1fr); gap: 4px 8px; padding: 10px 0; font: 13px/1.7 var(--mono); }
.log li + li { border-top: 1px solid var(--line); }
.time, .note { color: var(--muted); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.dir { color: var(--accent); font-weight: 700; }
.dir.rx { color: var(--text); }
.log code { grid-column: 3; color: var(--text); white-space: pre-wrap; overflow-wrap: anywhere; }
@media (max-width: 950px) {
  .command-workbench { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .receive-pane { border-left: 0; border-top: 1px solid var(--line); padding: 22px 0 0; }
}
@media (max-width: 540px) {
  .pane-heading h2 { font-size: 18px; }
  .tabs { width: 100%; }
  .tab { flex: 1; }
  .transport { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .transport label:first-child, .transport label:last-child { grid-column: 1 / -1; }
  .preset-picker { flex-basis: 100%; }
  .preset-controls > button { width: 100%; }
  .send-actions > button { flex: 1; }
  .preset-management { gap: 4px 16px; }
  .preset-management > span { flex-basis: 100%; }
  .field, .packet-empty { padding: 12px; }
}
</style>
