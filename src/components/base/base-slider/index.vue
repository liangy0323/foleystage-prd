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

interface Props {
  min: number;
  max: number;
  step?: number;
  inputId?: string;
  label?: string;
  ariaLabel?: string;
  readout?: string;
  resetValue?: number;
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
