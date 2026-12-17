<template>
  <button
    :type="props.type"
    class="base-button"
    :class="[`base-button--${props.variant}`, `base-button--${props.size}`]"
    :disabled="props.disabled || props.loading"
    :aria-busy="props.loading || undefined"
  >
    <base-loading v-if="props.loading" :size="13" color="currentColor" aria-hidden="true" />
    <slot />
  </button>
</template>

<script setup lang="ts">
interface Props {
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';
  size?: 'xs' | 'sm' | 'md';
  disabled?: boolean;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  type: 'button',
  variant: 'secondary',
  size: 'md',
  disabled: false,
  loading: false,
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
