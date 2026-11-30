<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { backgroundImages, backgroundVideos } from '../../../../src/data/background-images'
import { BACKGROUND_KEY, DEFAULT_BACKGROUND, readBackground } from '../../../../src/scripts/background-settings'
import { readLocalVideo, readPhoto } from '../../../../src/scripts/background-storage'

const settings = ref({ ...DEFAULT_BACKGROUND })
const image = ref(backgroundImages[0]!.src)
const source = ref('')
const poster = ref('')
const video = ref<HTMLVideoElement>()
const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection
const preferStill = ref(motion.matches || !!connection?.saveData)
const videoFailed = ref(false)
const playableSource = computed(() => settings.value.mode === 'video' && !settings.value.videoPaused && (!preferStill.value || settings.value.videoAutoplay) && !videoFailed.value ? source.value : undefined)
const layerStyle = computed(() => ({
  backgroundImage: settings.value.mode === 'color' || !image.value ? 'none' : `url(${JSON.stringify(image.value)})`,
  backgroundColor: settings.value.mode === 'color' ? settings.value.color : undefined,
  filter: settings.value.mode === 'color' ? undefined : `blur(${settings.value.blur}px)`,
}))
let generation = 0
let disposed = false
let urls: string[] = []

async function sync() {
  const token = ++generation
  let next = { ...DEFAULT_BACKGROUND }
  try { next = readBackground(localStorage) } catch { /* retain default wallpaper */ }
  let nextImage = backgroundImages.find(item => item.id === next.wallpaper)?.src || backgroundImages[0]!.src
  let nextSource = ''
  let nextPoster = ''
  const nextUrls: string[] = []
  const objectUrl = (blob: Blob) => {
    const url = URL.createObjectURL(blob)
    nextUrls.push(url)
    return url
  }
  try {
    if (next.mode === 'image' && !next.wallpaper) {
      const photo = await readPhoto()
      if (photo) nextImage = objectUrl(photo.blob)
    } else if (next.mode === 'video') {
      if (next.video === 'local') {
        const local = await readLocalVideo()
        if (local) {
          nextSource = objectUrl(local.blob)
          nextPoster = objectUrl(local.poster)
        }
      } else {
        nextSource = backgroundVideos[0]!.src
        nextPoster = backgroundVideos[0]!.poster
      }
      if (nextPoster) nextImage = nextPoster
    }
  } catch { /* storage may be unavailable; use the built-in still */ }
  if (disposed || token !== generation) {
    nextUrls.forEach(url => URL.revokeObjectURL(url))
    return
  }
  video.value?.pause()
  const previousUrls = urls
  urls = nextUrls
  settings.value = next
  image.value = nextImage
  poster.value = nextPoster
  source.value = nextSource
  videoFailed.value = false
  await nextTick()
  previousUrls.forEach(url => URL.revokeObjectURL(url))
  syncPlayback()
}
function syncPlayback() {
  const element = video.value
  if (!element) return
  if (!playableSource.value || document.hidden) { element.pause(); return }
  void element.play().catch(() => { /* keep the poster if autoplay is blocked */ })
}
function preferencesChanged() {
  preferStill.value = motion.matches || !!connection?.saveData
}
function storageChanged(event: StorageEvent) {
  if (event.key === BACKGROUND_KEY || event.key === null) void sync()
}
function refresh() { void sync() }
watch(playableSource, () => { void nextTick(syncPlayback) })
onMounted(() => {
  refresh()
  window.addEventListener('storage', storageChanged)
  window.addEventListener('focus', refresh)
  window.addEventListener('pageshow', refresh)
  document.addEventListener('visibilitychange', syncPlayback)
  motion.addEventListener('change', preferencesChanged)
  connection?.addEventListener('change', preferencesChanged)
})
onBeforeUnmount(() => {
  disposed = true
  ++generation
  window.removeEventListener('storage', storageChanged)
  window.removeEventListener('focus', refresh)
  window.removeEventListener('pageshow', refresh)
  document.removeEventListener('visibilitychange', syncPlayback)
  motion.removeEventListener('change', preferencesChanged)
  connection?.removeEventListener('change', preferencesChanged)
  video.value?.pause()
  urls.forEach(url => URL.revokeObjectURL(url))
})
</script>

<template>
  <div class="blog-wallpaper" aria-hidden="true" :style="{ '--wallpaper-mask': settings.overlay / 100 }">
    <div class="wallpaper-layer" :style="layerStyle">
      <video ref="video" :src="playableSource" :poster="poster || undefined" :hidden="!playableSource" muted loop playsinline disablepictureinpicture preload="none" tabindex="-1" @error="videoFailed = true" />
    </div>
    <div class="wallpaper-shade" />
  </div>
</template>

<style scoped>
.blog-wallpaper { position: fixed; inset: 0; overflow: hidden; z-index: -1; pointer-events: none; background: var(--page); }
.wallpaper-layer { position: absolute; inset: -40px; background-position: center; background-size: cover; background-repeat: no-repeat; }
video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
video[hidden] { display: none; }
.wallpaper-shade { position: absolute; inset: 0; background: var(--page); opacity: var(--wallpaper-mask, .4); }
</style>
