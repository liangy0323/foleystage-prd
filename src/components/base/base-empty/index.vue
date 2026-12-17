<template>
  <div class="base-empty" :class="`base-empty--${props.size}`" role="status">
    <div class="base-empty__visual" aria-hidden="true">
      <slot name="icon">
        <img :src="emptySoundstageImg" alt="" class="base-empty__img" draggable="false" />
      </slot>
    </div>

    <div class="base-empty__body">
      <p v-if="props.title || $slots.title" class="base-empty__title">
        <slot name="title">{{ props.title }}</slot>
      </p>
      <p v-if="props.description || $slots.description" class="base-empty__desc">
        <slot name="description">{{ props.description }}</slot>
      </p>
    </div>

    <div v-if="$slots.default" class="base-empty__actions">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
import emptySoundstageImg from '@/assets/images/home/empty-soundstage.jpg';
import type { BaseEmptySize } from '@/types';

interface Props {
  title?: string;
  description?: string;
  size?: BaseEmptySize;
}

const props = withDefaults(defineProps<Props>(), {
  title: '暂无内容',
  description: '',
  size: 'md',
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
