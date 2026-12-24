<template>
  <button
    ref="trigger"
    type="button"
    class="effort-chip"
    :disabled="disabled"
    :class="{ 'is-max': effort === 'max' }"
    :aria-expanded="open"
    aria-haspopup="dialog"
    :aria-label="'思考强度，' + label"
    :title="'思考强度 · ' + label"
    @click="open = !open"
  >
    <base-icon icon="Sparkles" :size="14" />
    {{ effort ? label : '默认思考' }}
  </button>
  <transition name="effort">
    <div v-if="open" ref="panel" class="effort-panel" role="dialog" aria-label="思考强度" @focusout="onFocusOut">
      <div class="effort-panel__heading">
        思考强度 <strong>{{ label }}</strong>
        <button type="button" :disabled="!effort" @click="settings.setThinkingEffort()">恢复默认</button>
      </div>
      <div v-if="levels.length === 2" class="effort-panel__choices">
        <button
          v-for="item in levels"
          :key="item"
          type="button"
          :aria-pressed="effort === item"
          @click="settings.setThinkingEffort(item)"
        >
          {{ effortLabels[item] }}
        </button>
      </div>
      <template v-else>
        <div class="effort-panel__ends"><span>更快</span><span>更深入</span></div>
        <div
          class="effort-panel__track"
          :class="{ 'is-max': effort === 'max' }"
          :style="{ '--ratio': position / (levels.length - 1) }"
        >
          <i v-for="item in levels" :key="item" />
          <span v-if="effort && effort !== 'off'" class="effort-panel__fill" aria-hidden="true">
            <span v-for="n in 28" :key="n" class="effort-panel__particle" />
          </span>
          <span v-if="effort" class="effort-panel__thumb" />
          <input
            type="range"
            min="0"
            :max="levels.length - 1"
            :value="position"
            aria-label="思考强度"
            :aria-valuetext="label"
            @input="choose"
            @click="choose"
            @keydown.home="settings.setThinkingEffort(levels[0])"
          />
        </div>
      </template>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { useClickOutside, useEscapeStack } from '@/composables';
import { effortLabels } from '@/engine/thinking-effort';
import { useSettingsStore } from '@/stores';
import type { ThinkingEffort } from '@/types';

const props = defineProps<{ levels: ThinkingEffort[]; disabled: boolean }>();
const settings = useSettingsStore();
const effort = computed(() => settings.activeLlmProvider.effort);
const label = computed(() => (effort.value ? effortLabels[effort.value] : '模型默认'));
const position = computed(() => (effort.value ? props.levels.indexOf(effort.value) : 0));
const open = ref(false);
const trigger = useTemplateRef<HTMLButtonElement>('trigger');
const panel = useTemplateRef<HTMLDivElement>('panel');

function choose(event: Event) {
  settings.setThinkingEffort(props.levels[(event.target as HTMLInputElement).valueAsNumber]);
}
function onFocusOut(event: FocusEvent) {
  const target = event.relatedTarget;
  if (target instanceof Node && target !== trigger.value && !panel.value?.contains(target)) open.value = false;
}
useClickOutside(
  () => [trigger.value, panel.value],
  open,
  () => {
    open.value = false;
  }
);
useEscapeStack(open, () => {
  open.value = false;
  trigger.value?.focus();
});
watch(open, async (visible) => {
  if (!visible) return;
  await nextTick();
  panel.value
    ?.querySelector<HTMLElement>('input, [aria-pressed="true"], [aria-pressed]')
    ?.focus({ preventScroll: true });
});
watch(
  () => props.disabled,
  () => {
    open.value = false;
  }
);
</script>

<style lang="scss" scoped src="./effort-picker.scss"></style>
