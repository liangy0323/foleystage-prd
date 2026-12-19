<template>
  <svg
    class="clip-wave"
    :viewBox="'0 0 ' + Math.max(1, props.width) + ' 32'"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <path
      :d="path"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      vector-effect="non-scaling-stroke"
    />
  </svg>
</template>

<script setup lang="ts">
import { createWavePath } from '@/engine/timeline-wave';
import type { WaveKind } from '@/types';

/**
 * 片段内的静态波形，与播放指针分开更新
 */
interface Props {
  /**
   * 轨道类型
   */
  kind: WaveKind;
  /**
   * 台词正文或素材标识
   */
  seed: string;
  /**
   * 渲染宽度
   */
  width: number;
  /**
   * 片段的原始时长
   */
  duration: number;
}
const props = defineProps<Props>();
const path = computed(() => createWavePath(props.kind, props.seed, props.width, props.duration));
</script>

<style lang="scss" scoped>
.clip-wave {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  transform: scaleY(var(--wave-level, 1));
  transform-origin: center;
}
</style>
