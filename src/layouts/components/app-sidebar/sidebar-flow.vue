<template>
  <div class="sidebar-flow" aria-hidden="true">
    <div class="sidebar-flow__surface">
      <svg v-if="fallback" viewBox="0 0 224 224" preserveAspectRatio="none" fill="none">
        <path v-for="(path, i) in paths" :key="i" :d="path" :stroke="['#516f6b', '#41505b', '#374648'][i]" />
      </svg>
      <canvas v-show="!fallback" ref="canvas" @webglcontextlost.prevent="onLost" @webglcontextrestored="onRestored" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { createSidebarFlow, staticSilkPaths } from '@/engine/sidebar-flow';

const LOOP_MS = 36_000;
const FRAME_MS = 1000 / 30;
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const fallback = ref(false);
const paths = computed(staticSilkPaths);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let renderer: ReturnType<typeof createSidebarFlow> = null;
let frame = 0;
let elapsed = 0;
let lastDraw = 0;
let nextDraw = 0;

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
}

function tick(now: number) {
  if (!renderer) return;
  if (now >= nextDraw) {
    elapsed = (elapsed + Math.min(now - lastDraw, 100)) % LOOP_MS;
    lastDraw = now;
    nextDraw = Math.max(nextDraw + FRAME_MS, now);
    renderer.draw((elapsed / LOOP_MS) * Math.PI * 2);
  }
  frame = requestAnimationFrame(tick);
}

// 折叠、导航挤满侧栏或页面不可见时停止绘制，恢复时接续原来的相位。
function sync() {
  stop();
  const el = canvas.value;
  if (!el || document.hidden || fallback.value || !el.clientWidth || !el.clientHeight) return;
  renderer ??= createSidebarFlow(el);
  if (!renderer) {
    fallback.value = true;
    return;
  }
  const ratio = Math.min(window.devicePixelRatio, 2);
  renderer.resize(
    Math.round(el.clientWidth * ratio),
    Math.round(el.clientHeight * ratio),
    getComputedStyle(el).backgroundColor
  );
  renderer.draw((elapsed / LOOP_MS) * Math.PI * 2);
  if (reducedMotion.matches) return;
  lastDraw = performance.now();
  nextDraw = lastDraw + FRAME_MS;
  frame = requestAnimationFrame(tick);
}

function onLost() {
  stop();
  renderer = null;
  fallback.value = true;
}

function onRestored() {
  fallback.value = false;
  void nextTick(sync);
}

const resizeObserver = new ResizeObserver(sync);
onMounted(() => {
  resizeObserver.observe(canvas.value!);
  document.addEventListener('visibilitychange', sync);
  reducedMotion.addEventListener('change', sync);
});

onBeforeUnmount(() => {
  stop();
  resizeObserver.disconnect();
  document.removeEventListener('visibilitychange', sync);
  reducedMotion.removeEventListener('change', sync);
  renderer?.dispose();
});
</script>

<style lang="scss" scoped>
.sidebar-flow {
  position: relative;
  flex: 1;
  pointer-events: none;

  &__surface {
    position: absolute;
    inset: auto 0 0;
    height: min(100%, var(--layout-sidebar-width));

    svg {
      width: 100%;
      height: 100%;
      mask-image: linear-gradient(transparent 14%, black 36%, black 70%, transparent 96%);
    }
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
    background-color: var(--bg-shell);
  }
}
</style>
