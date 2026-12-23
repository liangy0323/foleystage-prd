<template>
  <voice-picker-dialog
    v-model="choosing"
    :character-name="target?.name"
    :selected-voice-id="target?.voiceId"
    @select="bind"
  />
  <voice-design-dialog
    v-model="designing"
    :character-name="target?.name"
    :character-id="target?.id"
    :role-type="target?.roleType"
    :novel-title="title"
    :initial-gender="target?.gender"
    :initial-age-group="target?.ageGroup"
    :initial-prompt="target?.persona"
    :initial-label="target?.roleType === 'narrator' ? title + ' · ' + target.name : undefined"
    :initial-preview-text="audition"
    @created="bind"
  />
</template>
<script setup lang="ts">
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import VoiceDesignDialog from '@/components/business/voice-design-dialog/index.vue';
import type { DramaCharacter, StudioLine, VoiceActorOption } from '@/types';
import { castVoice } from '@/engine/production';
import { narratorAudition } from '@/engine/role-suggestions';

const props = defineProps<{ title: string; sources: (string | StudioLine[])[] }>();
const emit = defineEmits<{ change: [role: DramaCharacter] }>();
const target = ref<DramaCharacter>();
const choosing = ref(false);
const designing = ref(false);
const audition = computed(() => {
  if (!designing.value || target.value?.roleType !== 'narrator') return;
  return narratorAudition(target.value, props.sources) || `欢迎收听《${props.title}》。故事，就从这里开始。`;
});

const open = (role: DramaCharacter, mode: 'choose' | 'design') => {
  target.value = role;
  if (mode === 'choose') choosing.value = true;
  else designing.value = true;
};
const bind = (voice: VoiceActorOption) => {
  if (!target.value) return;
  castVoice(target.value, voice);
  emit('change', target.value);
};
defineExpose({ open });
</script>
