<template>
  <div class="base-poster">
    <img :src="imageSrc" :alt="alt" loading="lazy" draggable="false" @error="failed = true" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import defaultCover from '@/assets/images/home/cover-default.webp';

const {
  src,
  alt = '',
  fallback = defaultCover,
} = defineProps<{
  src?: string;
  alt?: string;
  fallback?: string;
}>();

const failed = ref(false);
const imageSrc = computed(() => (src && !failed.value ? src : fallback));
watch(
  () => src,
  () => {
    failed.value = false;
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
    box-shadow: inset 0 0 0 1px var(--border-default);
    pointer-events: none;
  }

  @media (prefers-reduced-motion: no-preference) {
    &:hover img {
      transform: scale(1.035);
    }
  }
}
</style>
