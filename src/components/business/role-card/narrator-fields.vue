<template>
  <label>本剧称呼<base-input v-model="name" placeholder="旁白" @keydown.enter.prevent="emit('submit')" /></label>
  <label
    >旁白风格
    <textarea
      v-model="persona"
      class="narrator-style"
      rows="4"
      :maxlength="VOICE_DESIGN_PROMPT_MAX_CHARS"
      placeholder="例如，像老朋友讲一段趣事，语速轻快，抖包袱前稍微停一下。"
    />
  </label>
</template>

<script setup lang="ts">
import { VOICE_DESIGN_PROMPT_MAX_CHARS } from '@/utils';
const name = defineModel<string>('name', { required: true });
const persona = defineModel<string>('persona', { required: true });
const emit = defineEmits<{ submit: [] }>();
</script>

<style scoped>
label {
  display: grid;
  gap: 8px;
}

.narrator-style {
  width: 100%;
  min-width: 0;
  resize: vertical;
  padding: 10px 12px;
  background: var(--bg-field);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  line-height: 1.7;
}
</style>
