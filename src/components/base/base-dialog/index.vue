<template>
  <teleport to="body">
    <transition
      name="base-dialog-fade"
      @after-enter="handleAfterEnter"
      @before-leave="handleBeforeLeave"
      @after-leave="handleAfterLeave"
    >
      <div
        v-if="visible"
        class="base-dialog__overlay"
        :class="{ 'base-dialog__overlay--center': props.alignCenter }"
        :style="{ zIndex: `calc(var(--z-dialog) + ${overlayZIndex})` }"
        @click="sameTargetEvents.onClick"
        @mousedown="sameTargetEvents.onMousedown"
        @mouseup="sameTargetEvents.onMouseup"
      >
        <div
          v-bind="$attrs"
          class="base-dialog"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="hasHeader ? titleId : undefined"
          :aria-label="!hasHeader && props.title ? props.title : undefined"
          :style="dialogStyle"
          @click.stop
        >
          <header v-if="hasHeader" class="base-dialog__header">
            <slot name="header" :title-id="titleId" :close="handleRequestClose">
              <h3 :id="titleId" class="base-dialog__title">{{ props.title }}</h3>
            </slot>
            <base-button
              v-if="props.showClose"
              variant="icon"
              size="sm"
              class="base-dialog__close"
              aria-label="关闭弹窗"
              @click="handleRequestClose"
            >
              <base-icon icon="X" :size="15" aria-hidden="true" />
            </base-button>
          </header>

          <base-button
            v-else-if="props.showClose"
            variant="icon"
            size="sm"
            class="base-dialog__close base-dialog__close--floating"
            aria-label="关闭弹窗"
            @click="handleRequestClose"
          >
            <base-icon icon="X" :size="15" aria-hidden="true" />
          </base-button>

          <div v-if="isRendered" class="base-dialog__body" :class="{ 'base-dialog__body--flush': !props.bodyPadding }">
            <base-scrollbar v-if="props.bodyPadding">
              <div class="base-dialog__content">
                <slot :close="handleRequestClose" />
              </div>
            </base-scrollbar>
            <slot v-else :close="handleRequestClose" />
          </div>

          <footer v-if="$slots.footer" class="base-dialog__footer">
            <slot name="footer" :close="handleRequestClose" />
          </footer>
        </div>
      </div>
    </transition>
  </teleport>
</template>

<script setup lang="ts">
import type { CSSProperties } from 'vue';

import { useEscapeStack, useSameTarget, useScrollLock, useZIndex } from '@/composables';

defineOptions({ inheritAttrs: false });

const visible = defineModel<boolean>({ default: false });

interface Props {
  title?: string;
  width?: string | number;
  height?: string | number;
  alignCenter?: boolean;
  showHeader?: boolean;
  showClose?: boolean;
  bodyPadding?: boolean;
  closeOnClickModal?: boolean;
  closeOnPressEscape?: boolean;
  destroyOnClose?: boolean;
  lockScroll?: boolean;
  beforeClose?: (done: (shouldCancel?: boolean) => void) => void;
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  width: 560,
  height: undefined,
  alignCenter: true,
  showHeader: true,
  showClose: true,
  bodyPadding: true,
  closeOnClickModal: true,
  closeOnPressEscape: true,
  destroyOnClose: false,
  lockScroll: true,
  beforeClose: undefined,
});

interface Emits {
  open: [];
  opened: [];
  close: [];
  closed: [];
}

const emits = defineEmits<Emits>();

const slots = useSlots();
const { nextZIndex } = useZIndex();

const titleId = `base-dialog-title-${useId()}`;
const overlayZIndex = ref(0);
const isRendered = ref(false);

const hasHeader = computed<boolean>(() => {
  return props.showHeader && Boolean(props.title || slots.header || props.showClose);
});

const dialogStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {
    width: typeof props.width === 'number' ? `${props.width}px` : props.width,
  };
  if (props.height !== undefined && props.height !== '') {
    style.height = typeof props.height === 'number' ? `${props.height}px` : props.height;
  }
  return style;
});

const doClose = (shouldCancel?: boolean): void => {
  if (shouldCancel) {
    return;
  }
  visible.value = false;
};

const handleRequestClose = (): void => {
  if (props.beforeClose) {
    props.beforeClose(doClose);
    return;
  }
  doClose();
};

const sameTargetEvents = useSameTarget(() => {
  if (props.closeOnClickModal) {
    handleRequestClose();
  }
});

const handleAfterEnter = (): void => {
  emits('opened');
};

const handleBeforeLeave = (): void => {
  emits('close');
};

const handleAfterLeave = (): void => {
  if (props.destroyOnClose) {
    isRendered.value = false;
  }
  emits('closed');
};

watch(
  visible,
  (isVisible) => {
    if (isVisible) {
      isRendered.value = true;
      overlayZIndex.value = nextZIndex();
      emits('open');
    }
  },
  { immediate: true }
);

useScrollLock(() => visible.value && props.lockScroll);
useEscapeStack(() => visible.value && props.closeOnPressEscape, handleRequestClose);

defineExpose({
  close: handleRequestClose,
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
