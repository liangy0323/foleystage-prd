<template>
  <span class="base-slider">
    <span v-if="props.label" class="base-slider__header">
      <label :for="inputId" class="base-slider__label">{{ props.label }}</label>
      <span class="base-slider__meta">
        <span v-if="props.readout !== undefined" class="base-slider__value u-tabular">{{ props.readout }}</span>
        <base-button
          v-if="props.resetValue !== undefined"
          variant="ghost"
          size="xs"
          :aria-label="`重置${props.label}`"
          :disabled="props.disabled || model === props.resetValue"
          @click="handleReset"
        >
          重置
        </base-button>
      </span>
    </span>

    <input
      :id="inputId"
      class="base-slider__input"
      :style="{ '--slider-progress': progress }"
      type="range"
      :min="props.min"
      :max="props.max"
      :step="props.step"
      :value="model"
      :aria-label="props.ariaLabel ?? props.label"
      :aria-valuetext="props.readout"
      :disabled="props.disabled || props.max <= props.min"
      @input="handleInput"
    />
  </span>
</template>

<script setup lang="ts">
const model = defineModel<number>({ required: true });

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 允许的最小值
   */
  min: number;
  /**
   * 允许的最大值
   */
  max: number;
  /**
   * 每次调整的增量
   */
  step?: number;
  /**
   * 与外部标签关联的输入框标识
   */
  inputId?: string;
  /**
   * 界面显示的短标签
   */
  label?: string;
  /**
   * 读屏使用的控件名称
   */
  ariaLabel?: string;
  /**
   * 向用户显示的格式化值
   */
  readout?: string;
  /**
   * 恢复默认操作的目标值
   */
  resetValue?: number;
  /**
   * 是否禁止交互
   */
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  step: 1,
  inputId: undefined,
  label: undefined,
  ariaLabel: undefined,
  readout: undefined,
  resetValue: undefined,
  disabled: false,
});

const generatedId = useId();
const inputId = computed(() => props.inputId ?? `${generatedId}-slider`);

const progress = computed(() => {
  const span = props.max - props.min;
  return `${span <= 0 ? 0 : Math.min(100, Math.max(0, ((model.value - props.min) / span) * 100))}%`;
});

const handleInput = (event: Event): void => {
  const value = (event.currentTarget as HTMLInputElement).valueAsNumber;
  if (Number.isFinite(value)) {
    model.value = value;
  }
};

const handleReset = (): void => {
  if (props.resetValue !== undefined) {
    model.value = props.resetValue;
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
