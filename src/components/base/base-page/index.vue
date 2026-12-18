<template>
  <div class="base-page" :class="{ 'base-page--editor': editor }">
    <slot name="header" />
    <div v-if="editor" class="base-page__canvas">
      <slot />
    </div>
    <base-scrollbar v-else class="base-page__scroll" view-class="base-page__content">
      <slot />
    </base-scrollbar>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** 编辑器内部面板自行滚动，普通页只滚动正文。 */
  editor?: boolean;
}>();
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

  :deep(.base-page__content) {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    padding: 4px 20px 24px;
  }
}
</style>
