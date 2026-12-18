<template>
  <header class="base-page-header">
    <base-button
      v-if="backLabel"
      variant="icon"
      size="sm"
      :title="backLabel"
      :aria-label="backLabel"
      @click="emit('back')"
    >
      <base-icon icon="ArrowLeft" :size="16" aria-hidden="true" />
    </base-button>
    <slot>
      <span class="base-page-header__title" :title="title">{{ title }}</span>
      <span v-if="meta" class="base-page-header__meta u-tabular">{{ meta }}</span>
    </slot>
    <div v-if="$slots.actions" class="base-page-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
defineProps<{ title?: string; meta?: string; backLabel?: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<style lang="scss" scoped>
.base-page-header {
  display: flex;
  align-items: center;
  flex: none;
  gap: 10px;
  min-height: 46px;
  padding: 6px var(--page-header-padding, 24px);
  background-color: var(--page-header-background, transparent);
  border-bottom: 1px solid var(--page-header-border, transparent);

  &__title,
  &__meta {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__meta {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
  }

  &__actions {
    display: flex;
    align-items: center;
    flex: none;
    gap: 8px;
    margin-left: auto;
  }
}
</style>
