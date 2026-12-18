<template>
  <div class="sidebar-flow" aria-hidden="true">
    <div class="sidebar-flow__surface">
      <canvas v-if="isFallback" :width="SIZE * 2" :height="SIZE * 2" ref="still" />
      <canvas
        v-show="!isFallback"
        ref="canvas"
        @webglcontextlost.prevent="handleLost"
        @webglcontextrestored="handleRestored"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { createSidebarFlow } from '@/engine/sidebar-flow';
import { drawStill, SIZE } from '@/engine/sidebar-flow/particles';

const FRAME_MS = 1000 / 30;
const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const isFallback = ref(false);
const still = useTemplateRef<HTMLCanvasElement>('still');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let renderer: ReturnType<typeof createSidebarFlow> = null;
let frame = 0;
let elapsed = 0;
let lastDraw = 0;
let nextDraw = 0;

const stop = (): void => {
  cancelAnimationFrame(frame);
  frame = 0;
};

const tick = (now: number): void => {
  if (!renderer) return;
  if (now >= nextDraw) {
    elapsed = elapsed + Math.min(now - lastDraw, 100);
    lastDraw = now;
    nextDraw = Math.max(nextDraw + FRAME_MS, now);
    renderer.renderAt(elapsed / 1000);
  }
  frame = requestAnimationFrame(tick);
};

// 折叠、导航挤满侧栏或页面不可见时停止绘制，恢复时接续原来的相位。
const sync = (): void => {
  stop();
  const el = canvas.value;
  if (!el || document.hidden || isFallback.value || !el.clientWidth || !el.clientHeight) return;
  renderer ??= createSidebarFlow(el);
  if (!renderer) {
    isFallback.value = true;
    return;
  }
  // 至少两倍采样，低分屏上也保留粒子的亚像素移动。
  const ratio = Math.max(2, Math.min(window.devicePixelRatio, 3));
  renderer.resize(Math.round(el.clientWidth * ratio), Math.round(el.clientHeight * ratio));
  renderer.renderAt(elapsed / 1000);
  if (reducedMotion.matches) return;
  lastDraw = performance.now();
  nextDraw = lastDraw + FRAME_MS;
  frame = requestAnimationFrame(tick);
};

const handleLost = (): void => {
  stop();
  renderer?.dispose();
  renderer = null;
  isFallback.value = true;
};

const handleRestored = (): void => {
  isFallback.value = false;
  void nextTick(sync);
};

const resizeObserver = new ResizeObserver(sync);

watch(still, (el) => {
  if (el) drawStill(el);
});

onMounted(() => {
  if (canvas.value) resizeObserver.observe(canvas.value);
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

    mask-image: linear-gradient(transparent 8%, var(--mask-opaque) 26%, var(--mask-opaque) 74%, transparent 96%);
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
}
</style>
