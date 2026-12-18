<template>
  <button type="button" class="voice-trigger" aria-haspopup="dialog" :title="props.label">
    <span class="voice-trigger__label" :class="{ 'voice-trigger__label--empty': !props.label }">
      {{ props.label || '选择配音演员' }}
    </span>
    <span class="voice-trigger__action">{{ props.label ? '更换' : '去选择' }}</span>
  </button>
</template>

<script setup lang="ts">
/**
 * 新建剧目和详情页共用的配音选择入口。
 */
interface Props {
  /**
   * 当前绑定的音色名称，未绑定时显示选择提示。
   */
  label?: string;
}
const props = defineProps<Props>();
</script>

<style lang="scss" scoped>
.voice-trigger {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 32px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background-color: var(--bg-field);
  text-align: left;
  white-space: nowrap;
  transition:
    border-color var(--duration-fast) ease,
    background-color var(--duration-fast) ease;

  &:hover {
    border-color: var(--color-primary-border);
    background-color: var(--bg-hover);
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: var(--font-size-md);
    font-weight: 500;
    color: var(--text-primary);

    &--empty {
      color: var(--text-muted);
      font-weight: 400;
    }
  }

  &__action {
    flex: none;
    font-size: var(--font-size-sm);
    font-weight: 600;
    color: var(--color-primary);
  }
}
</style>
