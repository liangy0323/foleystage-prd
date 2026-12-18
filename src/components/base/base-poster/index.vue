<template>
  <div class="base-poster">
    <img :src="imageSrc" :alt="props.alt" loading="lazy" draggable="false" @error="hasFailed = true" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import defaultCover from '@/assets/images/home/cover-drama.svg';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 待加载的封面地址
   */
  src?: string;
  /**
   * 图片无法显示时的替代文本
   */
  alt?: string;
  /**
   * 原图缺失或加载失败时显示的封面
   */
  fallback?: string;
}
const props = withDefaults(defineProps<Props>(), { alt: '', fallback: defaultCover });

const hasFailed = ref(false);
const imageSrc = computed(() => (props.src && !hasFailed.value ? props.src : props.fallback));
watch(
  () => props.src,
  () => {
    hasFailed.value = false;
  }
);
</script>

<style lang="scss" scoped>
.base-poster {
  position: relative;
  overflow: hidden;
  aspect-ratio: 16 / 9;
  border-radius: var(--radius-md);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 400ms var(--ease-out);
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: var(--shadow-poster);
    pointer-events: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    &:hover img {
      transform: scale(1.035);
    }
  }
}
</style>
