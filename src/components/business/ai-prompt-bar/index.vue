<template>
  <div class="ai-prompt-bar" role="group" :aria-label="label">
    <div v-if="$slots.context" class="ai-prompt-bar__context"><slot name="context" /></div>
    <textarea
      ref="editor"
      v-model="text"
      :aria-label="label"
      :placeholder="placeholder"
      :disabled="disabled"
      rows="1"
      @keydown.enter.exact="onEnter"
    />
    <div class="ai-prompt-bar__tools">
      <slot name="tools" />
      <chat-model :disabled="disabled || busy" />
      <effort-picker v-if="levels.length" :key="model.id" :levels="levels" :disabled="disabled || busy" />
      <button
        type="button"
        class="ai-prompt-bar__send"
        :class="{ 'is-busy': busy }"
        :disabled="!busy && !canSend"
        :aria-label="busy ? '停止生成' : '发送'"
        :title="busy ? '停止生成' : '发送 (Enter)，换行 (Shift + Enter)'"
        @click="busy ? emit('stop') : send()"
      >
        <base-icon v-if="busy" icon="Square" :size="12" fill="currentColor" />
        <base-icon v-else icon="ArrowUp" :size="18" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import ChatModel from '@/components/business/chat-model/index.vue';
import { effortOptions } from '@/engine/thinking-effort';
import { useSettingsStore } from '@/stores';
import type { LlmProviderId, ThinkingEffort } from '@/types';
import EffortPicker from './effort-picker.vue';

const props = defineProps<{ label: string; placeholder: string; disabled?: boolean; busy?: boolean }>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{
  send: [text: string, options: { providerId: LlmProviderId; model: string; effort?: ThinkingEffort }];
  stop: [];
}>();
const { activeLlmProvider: model } = storeToRefs(useSettingsStore());
const levels = computed(() => effortOptions(model.value));
const editor = useTemplateRef<HTMLTextAreaElement>('editor');
const canSend = computed(() => !props.disabled && !props.busy && !!text.value.trim());

function focus(options?: FocusOptions) {
  editor.value?.focus(options);
}
function send() {
  if (!canSend.value) return;
  const { id, model: name, effort } = model.value;
  emit('send', text.value.trim(), { providerId: id, model: name, effort });
  focus({ preventScroll: true });
}
function onEnter(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  send();
}
defineExpose({ focus });
</script>

<style scoped lang="scss" src="./index.scss"></style>
