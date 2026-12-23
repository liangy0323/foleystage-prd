<template>
  <section class="studio-progress" aria-label="单集制作进度">
    <div class="studio-progress__body">
      <div class="studio-progress__ball" aria-hidden="true">
        <base-crystal-loading :canvas-size="260" />
      </div>
      <h2 aria-live="polite">{{ heading }}</h2>
      <p :title="title">{{ title }}</p>
      <ol>
        <li
          v-for="(label, i) in labels"
          :key="label"
          :class="{ 'is-active': state.step === i, 'is-done': state.step > i }"
          :aria-current="state.step === i ? 'step' : undefined"
        >
          <base-icon v-if="i < state.step" icon="Check" :size="16" />
          <base-loading v-else-if="i === state.step" :size="16" color="currentColor" />
          <span v-else class="studio-progress__pending" />
          {{ label }}
          <small v-if="state.mode === 'record' && i === 2 && state.step >= 2" class="u-tabular"
            >{{ state.done }} / {{ state.total }} 句</small
          >
        </li>
      </ol>
      <progress
        v-if="state.mode === 'record' && state.step >= 2"
        aria-label="人声合成进度"
        :max="state.total"
        :value="state.done"
      />
      <footer>{{ note }}<span>本地演示</span></footer>
    </div>
  </section>
</template>
<script setup lang="ts">
import { steps, type StudioProgress } from './composables/use-studio-progress';
const props = defineProps<{ state: StudioProgress; title: string; note: string }>();
const labels = computed(() => steps[props.state.mode]);
const heading = computed(() => {
  const { mode, step } = props.state;
  if (mode === 'prepare') return '正在准备本集剧本';
  if (step < 2) return '正在检查配音条件';
  return mode === 'record' && step === 2 ? '正在生成配音' : '正在完成混音';
});
</script>
<style lang="scss" src="./studio-progress.scss" scoped />
