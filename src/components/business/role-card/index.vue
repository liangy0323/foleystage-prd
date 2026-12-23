<template>
  <article class="app-card app-card--interactive role-card" :class="{ 'is-muted': review && !selected }">
    <div class="role-card__head">
      <button type="button" class="role-card__profile" :aria-label="'编辑' + role.name" @click="emit('edit')">
        <base-poster class="role-card__cover" :src="portrait" alt="" />
        <span class="role-card__body">
          <span class="role-card__name">
            <strong :title="role.name">{{ role.name }}</strong>
            <small v-if="label">{{ label }}</small>
            <base-icon class="role-card__pencil" icon="Pencil" :size="13" />
          </span>
          <span class="role-card__description" :title="role.persona || undefined">
            {{ role.persona || (role.roleType === 'narrator' ? '设置本剧的旁白风格' : '添加性格描述') }}
          </span>
        </span>
      </button>
      <label v-if="review && role.roleType !== 'narrator'" class="role-card__check">
        <input v-model="selected" type="checkbox" class="library-check" :aria-label="'加入' + role.name" />
      </label>
    </div>
    <blockquote v-if="review && evidence" class="role-card__source" :title="evidence">
      <span>{{ evidence }}</span>
    </blockquote>
    <div class="role-card__tools">
      <button
        v-if="role.voiceId"
        type="button"
        class="role-card__voice has-voice"
        :aria-label="'试听' + role.voiceLabel"
        @click="preview"
      >
        <base-icon :icon="isTrackPlaying(role.voiceId) ? 'Pause' : 'Play'" :size="14" />
        <span :title="role.voiceLabel">{{ role.voiceLabel }}</span>
      </button>
      <button
        type="button"
        class="role-card__voice"
        :aria-label="role.name + (role.voiceId ? '更换配音' : '选择音色')"
        @click="emit('voice', 'choose')"
      >
        <base-icon :icon="role.voiceId ? 'RefreshCw' : 'Mic'" :size="14" />
        {{ role.voiceId ? '更换' : '选择音色' }}
      </button>
      <button
        v-if="!role.voiceId"
        type="button"
        class="role-card__voice"
        :aria-label="role.name + '设计音色'"
        @click="emit('voice', 'design')"
      >
        <base-icon icon="Sparkles" :size="14" />设计音色
      </button>
    </div>
  </article>
</template>

<script setup lang="ts">
import { useAudioPlayer, toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { DramaCharacter } from '@/types';

const props = defineProps<{ role: DramaCharacter; portrait?: string; review?: boolean; evidence?: string }>();
const selected = defineModel<boolean>('selected');
const emit = defineEmits<{ edit: []; voice: [mode: 'choose' | 'design'] }>();
const { getVoiceActorById } = useAppStore();
const { playTrack, isTrackPlaying } = useAudioPlayer();
const preview = () => {
  const voice = getVoiceActorById(props.role.voiceId);
  if (!voice) return toast.info('音色已不可用，请重新选择');
  const meta = voice.designMeta ?? voice.cloneMeta;
  playTrack({
    id: voice.id,
    title: voice.label,
    subtitle: voice.style,
    badge: '角色试听',
    coverUrl: meta?.coverUrl,
    duration: meta?.previewDurationSec ?? 12,
    audioUrl: meta?.previewAudioUrl,
  });
};
const label = computed(
  () =>
    ({
      narrator: props.role.name === '旁白' ? '' : '旁白',
      lead: '主角',
      supporting: '配角',
      unspecified: '',
    })[props.role.roleType]
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
