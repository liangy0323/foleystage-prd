<template>
  <div
    ref="track"
    class="base-segmented"
    :data-size="size"
    role="radiogroup"
    :aria-orientation="orientation"
    :aria-disabled="disabled || undefined"
  >
    <span
      v-show="thumb.visible"
      aria-hidden="true"
      class="base-segmented__thumb"
      :class="{ 'is-animated': thumb.animated }"
      :style="thumbStyle"
    />
    <button
      v-for="(option, index) in options"
      :key="String(option.value)"
      ref="itemRefs"
      type="button"
      class="base-segmented__item"
      :class="{ 'is-disabled': disabled || option.disabled }"
      role="radio"
      :disabled="disabled || option.disabled"
      :aria-checked="model === option.value"
      :aria-disabled="disabled || option.disabled || undefined"
      :tabindex="disabled || option.disabled ? -1 : index === activeTabIndex ? 0 : -1"
      @click="select(index)"
      @keydown="navigate"
    >
      <span class="base-segmented__label">
        <slot :option="option" :selected="model === option.value">
          <base-icon
            v-if="option.icon"
            :icon="option.icon"
            :size="14"
            class="base-segmented__icon"
            aria-hidden="true"
          />
          <span>{{ option.label }}</span>
        </slot>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
import type { SegmentedOption } from '@/types';

const {
  options,
  size = 'md',
  orientation = 'horizontal',
  disabled = false,
} = defineProps<{
  options: readonly SegmentedOption<T>[];
  size?: 'sm' | 'md' | 'lg';
  orientation?: 'horizontal' | 'vertical';
  disabled?: boolean;
}>();

const model = defineModel<T | null>({ required: true });

const availableIndexes = computed(() => options.flatMap((option, index) => (option.disabled ? [] : [index])));
const selectedIndex = computed(() => options.findIndex((option) => option.value === model.value));
const activeTabIndex = computed(() => {
  if (selectedIndex.value >= 0 && !options[selectedIndex.value]?.disabled) {
    return selectedIndex.value;
  }
  return availableIndexes.value[0] ?? 0;
});

const track = ref<HTMLDivElement>();
const itemRefs = ref<HTMLButtonElement[]>([]);

const thumb = reactive({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
  visible: false,
  animated: false,
});

const thumbStyle = computed(() => ({
  width: `${thumb.width}px`,
  height: `${thumb.height}px`,
  transform: `translate3d(${thumb.x}px, ${thumb.y}px, 0)`,
}));

let resizeObserver: ResizeObserver | undefined;

const updateThumb = (animate: boolean): void => {
  const activeEl = selectedIndex.value >= 0 ? itemRefs.value[selectedIndex.value] : undefined;
  if (!activeEl) {
    thumb.visible = false;
    return;
  }
  thumb.animated = animate;
  thumb.x = activeEl.offsetLeft;
  thumb.y = activeEl.offsetTop;
  thumb.width = activeEl.offsetWidth;
  thumb.height = activeEl.offsetHeight;
  thumb.visible = true;
};

onMounted(() => {
  updateThumb(false);
  if (track.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => updateThumb(false));
    resizeObserver.observe(track.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});

watch(
  [model, () => options, () => size, () => orientation],
  () => {
    updateThumb(true);
  },
  { flush: 'post' }
);

const select = (index: number): void => {
  const nextOption = options[index];
  if (disabled || !nextOption || nextOption.disabled) return;
  model.value = nextOption.value;
  itemRefs.value[index]?.focus({ preventScroll: true });
};

const navigate = (event: KeyboardEvent): void => {
  const indexes = availableIndexes.value;
  if (disabled || indexes.length === 0) return;
  const currentPos = Math.max(0, indexes.indexOf(selectedIndex.value));
  const prev = indexes[(currentPos + indexes.length - 1) % indexes.length];
  const next = indexes[(currentPos + 1) % indexes.length];
  const keys: Record<string, number | undefined> = {
    ArrowLeft: prev,
    ArrowUp: prev,
    ArrowRight: next,
    ArrowDown: next,
    Home: indexes[0],
    End: indexes[indexes.length - 1],
  };
  const targetIndex = keys[event.key];
  if (targetIndex === undefined) return;
  event.preventDefault();
  select(targetIndex);
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
