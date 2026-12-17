<template>
  <transition name="base-popover-card">
    <section
      v-if="props.open"
      ref="panelRef"
      class="base-popover-card"
      :style="{ '--popover-width': `${props.width}px` }"
      role="dialog"
      :aria-labelledby="titleId"
      :aria-describedby="props.subtitle ? `${titleId}-description` : undefined"
    >
      <header class="base-popover-card__header">
        <div class="base-popover-card__heading">
          <h2 :id="titleId" class="base-popover-card__title">{{ props.title }}</h2>
          <p v-if="props.subtitle" :id="`${titleId}-description`" class="base-popover-card__subtitle">
            {{ props.subtitle }}
          </p>
        </div>
        <base-button
          class="base-popover-card__close"
          variant="icon"
          size="xs"
          :aria-label="`关闭${props.title}面板`"
          @click="handleClose"
        >
          <base-icon icon="X" :size="14" aria-hidden="true" />
        </base-button>
      </header>
      <div class="base-popover-card__body">
        <slot />
      </div>
    </section>
  </transition>
</template>

<script setup lang="ts">
import { useClickOutside, useEscapeStack } from '@/composables';
import type { ClickOutsideTarget } from '@/types';

interface Props {
  open: boolean;
  title: string;
  subtitle?: string;
  width?: number;
  outsideExceptions?: ClickOutsideTarget[];
}

interface Emits {
  close: [];
}

const props = withDefaults(defineProps<Props>(), {
  subtitle: undefined,
  width: 380,
  outsideExceptions: undefined,
});

const emits = defineEmits<Emits>();
const panelRef = useTemplateRef<HTMLElement>('panelRef');
const titleId = useId();

const handleClose = (): void => {
  emits('close');
};

useClickOutside(
  () => [panelRef.value, ...(props.outsideExceptions ?? [])],
  () => props.open,
  handleClose
);

useEscapeStack(() => props.open, handleClose);
</script>

<style lang="scss" src="./index.scss" scoped></style>
