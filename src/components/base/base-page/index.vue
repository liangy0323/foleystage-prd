<template>
  <div class="base-page" :class="{ 'base-page--editor': props.editor }">
    <slot name="header" />
    <div v-if="props.editor" class="base-page__canvas">
      <slot />
    </div>
    <base-scrollbar
      v-else
      ref="scrollbar"
      @reach-bottom="emit('reachBottom')"
      class="base-page__scroll"
      view-class="base-page__content"
    >
      <slot />
    </base-scrollbar>
    <slot name="footer" />
  </div>
</template>

<script setup lang="ts">
import type BaseScrollbar from '@/components/base/base-scrollbar/index.vue';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 编辑器内部面板自行滚动，普通页只滚动正文。
   */
  editor?: boolean;
}
const props = defineProps<Props>();
const emit = defineEmits<{ reachBottom: [] }>();
const scrollbar = useTemplateRef<InstanceType<typeof BaseScrollbar>>('scrollbar');
const scrollElement = computed(() => scrollbar.value?.wrapRef);
defineExpose({ scrollElement });
</script>

<style lang="scss" scoped>
.base-page {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  overflow: hidden;

  &--editor {
    background-color: var(--bg-editor);
    --page-header-background: var(--bg-editor-header);
    --page-header-border: var(--border-subtle);
    --page-header-padding: 14px;
  }

  &__canvas,
  &__scroll {
    flex: 1;
    min-height: 0;
  }

  &__canvas {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding: 8px;
  }
}
</style>
