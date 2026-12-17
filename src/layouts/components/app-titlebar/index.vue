<template>
  <header class="app-titlebar" :class="{ 'app-titlebar--editor': props.isEditor }">
    <div class="app-titlebar__left">
      <base-button
        v-if="props.showBackAction"
        variant="icon"
        size="sm"
        class="app-titlebar__back-btn"
        title="返回上一页"
        aria-label="返回上一页"
        @click="emits('back')"
      >
        <base-icon icon="ArrowLeft" :size="15" :stroke-width="1.9" aria-hidden="true" />
      </base-button>

      <div class="app-titlebar__context">
        <span class="app-titlebar__label">{{ props.contextLabel }}</span>
        <span v-if="props.contextMeta" class="app-titlebar__meta u-tabular">{{ props.contextMeta }}</span>
      </div>
    </div>

    <div class="app-titlebar__right">
      <div class="app-titlebar__controls" role="group" aria-label="窗口控制">
        <button
          type="button"
          class="app-titlebar__btn"
          :class="{ 'app-titlebar__btn--pinned': isAlwaysOnTop }"
          tabindex="-1"
          :title="isAlwaysOnTop ? '取消置顶' : '固定窗口（置顶）'"
          :aria-label="isAlwaysOnTop ? '取消置顶' : '固定窗口（置顶）'"
          :aria-pressed="isAlwaysOnTop"
          @mousedown.prevent
          @click="handleWindowAction($event, 'toggleAlwaysOnTop')"
        >
          <base-icon :icon="isAlwaysOnTop ? 'PinOff' : 'Pin'" :size="15" :stroke-width="1.75" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="app-titlebar__btn"
          tabindex="-1"
          title="最小化"
          aria-label="最小化"
          @mousedown.prevent
          @click="handleWindowAction($event, 'minimize')"
        >
          <base-icon icon="Minus" :size="15" :stroke-width="1.75" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="app-titlebar__btn"
          tabindex="-1"
          :title="isWindowMaximized ? '还原' : '最大化'"
          :aria-label="isWindowMaximized ? '还原' : '最大化'"
          @mousedown.prevent
          @click="handleWindowAction($event, 'maximize')"
        >
          <base-icon :icon="isWindowMaximized ? 'Copy' : 'Square'" :size="13" :stroke-width="1.8" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="app-titlebar__btn app-titlebar__btn--close"
          tabindex="-1"
          title="关闭"
          aria-label="关闭"
          @mousedown.prevent
          @click="handleWindowAction($event, 'close')"
        >
          <base-icon icon="X" :size="15" :stroke-width="1.75" aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { toast } from '@/composables';

interface Props {
  contextLabel: string;
  contextMeta?: string;
  showBackAction?: boolean;
  isEditor?: boolean;
}

interface Emits {
  back: [];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const isAlwaysOnTop = ref(false);
const isWindowMaximized = ref(false);

const handleWindowAction = (
  event: MouseEvent,
  operation: 'toggleAlwaysOnTop' | 'minimize' | 'maximize' | 'close'
): void => {
  if (event.currentTarget instanceof HTMLElement) {
    event.currentTarget.blur();
  }

  if (operation === 'toggleAlwaysOnTop') {
    isAlwaysOnTop.value = !isAlwaysOnTop.value;
    return;
  }

  if (operation === 'maximize') {
    isWindowMaximized.value = !isWindowMaximized.value;
    return;
  }

  toast.info(operation === 'minimize' ? '浏览器预览模式：桌面端将最小化窗口' : '浏览器预览模式：桌面端将关闭窗口');
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
