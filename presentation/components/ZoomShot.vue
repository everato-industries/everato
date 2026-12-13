<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps<{
  src: string
  caption?: string
  imgClass?: string
}>()

const isOpen = ref(false)
const overThumb = ref(false)
const overPopup = ref(false)
let closeTimer: ReturnType<typeof setTimeout> | null = null

function scheduleClose() {
  if (closeTimer) clearTimeout(closeTimer)
  closeTimer = setTimeout(() => {
    if (!overThumb.value && !overPopup.value) {
      isOpen.value = false
    }
  }, 80)
}

function onThumbEnter() {
  if (closeTimer) clearTimeout(closeTimer)
  overThumb.value = true
  isOpen.value = true
}

function onThumbLeave() {
  overThumb.value = false
  scheduleClose()
}

function onPopupEnter() {
  if (closeTimer) clearTimeout(closeTimer)
  overPopup.value = true
}

function onPopupLeave() {
  overPopup.value = false
  scheduleClose()
}

function closeNow() {
  if (closeTimer) clearTimeout(closeTimer)
  overThumb.value = false
  overPopup.value = false
  isOpen.value = false
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && isOpen.value) {
    closeNow()
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  if (closeTimer) clearTimeout(closeTimer)
})
</script>

<template>
  <div
    class="group relative cursor-zoom-in shot-frame"
    @mouseenter="onThumbEnter"
    @mouseleave="onThumbLeave"
    @click="isOpen = !isOpen"
  >
    <img
      :src="src"
      :alt="caption || 'Everato screenshot'"
      :class="[imgClass || 'w-full h-56 object-cover object-top', 'transition-transform duration-300 group-hover:scale-[1.02]']"
    />
    <div class="flex justify-between items-center gap-2 px-2.5 py-1.5 font-mono text-[10px]">
      <span class="truncate">{{ caption }}</span>
      <span class="opacity-0 group-hover:opacity-100 text-emerald-300 transition-opacity shrink-0">
        16:9 View
      </span>
    </div>
  </div>

  <Teleport to="body">
    <Transition name="zoomshot-fade">
      <div
        v-if="isOpen"
        class="z-[9999] fixed inset-0 flex justify-center items-center p-6 pointer-events-none"
      >
        <div
          class="bg-[#070d0a]/95 shadow-[0_28px_80px_-12px_rgba(0,0,0,0.9)] border border-emerald-400/35 rounded-2xl w-full max-w-[1120px] overflow-hidden pointer-events-auto"
          @mouseenter="onPopupEnter"
          @mouseleave="onPopupLeave"
        >
          <div class="flex justify-between items-center bg-[#0f2419] px-4 py-2.5 border-emerald-400/20 border-b">
            <div class="flex items-center gap-2">
              <span class="bg-emerald-400 rounded-full w-2 h-2" />
              <span class="font-mono text-emerald-100 text-xs">{{ caption || 'Original 16:9 View' }}</span>
            </div>
            <button
              type="button"
              class="hover:bg-emerald-400/15 px-2 py-0.5 rounded font-mono text-emerald-300 text-xs cursor-pointer"
              @click="closeNow"
            >
              ESC / Close
            </button>
          </div>
          <div class="bg-[#050a07] flex justify-center items-center w-full aspect-video">
            <img
              :src="src"
              :alt="caption || 'Everato screenshot'"
              class="w-full h-full object-contain"
            />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.zoomshot-fade-enter-active,
.zoomshot-fade-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.zoomshot-fade-enter-from,
.zoomshot-fade-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
</style>
