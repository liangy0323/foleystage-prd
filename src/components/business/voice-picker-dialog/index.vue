<template>
  <base-dialog v-model="isOpen" :title="dialogTitle" :width="780" align-center :body-padding="false">
    <div class="voice-picker">
      <div class="voice-picker__toolbar">
        <div class="voice-picker__filters">
          <base-segmented v-model="sourceFilter" :options="sourceOptions" size="sm" aria-label="音色来源筛选" />
          <base-segmented v-model="genderFilter" :options="genderOptions" size="sm" aria-label="声线性别筛选" />
        </div>

        <base-input
          v-model="keyword"
          type="search"
          size="sm"
          clearable
          class="voice-picker__search"
          aria-label="搜索配音演员"
          placeholder="搜索音色、风格或引擎"
        >
          <template #prefix>
            <base-icon icon="Search" :size="14" aria-hidden="true" />
          </template>
        </base-input>
      </div>

      <base-scrollbar class="voice-picker__scroll" :max-height="420">
        <div v-if="filteredVoices.length === 0" class="voice-picker__empty">
          <base-empty size="sm" title="没有找到匹配的配音演员">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">查看全部配音</base-button>
          </base-empty>
        </div>

        <div v-else class="voice-picker__grid">
          <article
            v-for="voice in filteredVoices"
            :key="voice.id"
            class="voice-item"
            :class="{
              'voice-item--selected': draftVoiceId === voice.id,
              'voice-item--playing': isTrackPlaying(voice.id),
            }"
          >
            <button
              type="button"
              class="voice-item__select"
              :aria-label="'选择 ' + voice.label"
              :aria-pressed="draftVoiceId === voice.id"
              @click="draftVoiceId = voice.id"
              @dblclick="handleConfirmVoice(voice)"
            />
            <button
              type="button"
              class="voice-item__play"
              :class="{ 'voice-item__play--playing': isTrackPlaying(voice.id) }"
              :aria-label="isTrackPlaying(voice.id) ? `暂停试听 ${voice.label}` : `试听 ${voice.label}`"
              :title="isTrackPlaying(voice.id) ? '暂停试听' : '点击试听'"
              @click.stop="handlePreviewVoice(voice)"
            >
              <base-icon :icon="isTrackPlaying(voice.id) ? 'Pause' : 'Play'" :size="14" aria-hidden="true" />
            </button>

            <div class="voice-item__body">
              <div class="voice-item__top">
                <strong class="voice-item__name" :title="voice.label">{{ voice.label }}</strong>
                <span
                  class="voice-item__check"
                  :class="{ 'voice-item__check--visible': draftVoiceId === voice.id }"
                  aria-hidden="true"
                >
                  <base-icon icon="Check" :size="14" />
                </span>
              </div>

              <div class="voice-item__tags">
                <span class="voice-item__tag" :class="{ 'voice-item__tag--clone': voice.source === 'clone' }">
                  {{ voice.source === 'clone' ? '本地克隆' : '预置声库' }}
                </span>
                <span class="voice-item__tag">{{ formatGender(voice.gender) }} · {{ formatAge(voice.ageGroup) }}</span>
                <span class="voice-item__tag">{{ voice.provider }}</span>
              </div>

              <p class="voice-item__style">{{ voice.style }}</p>
            </div>
          </article>
        </div>
      </base-scrollbar>
    </div>

    <template #footer="{ close }">
      <div class="voice-picker__foot">
        <span class="voice-picker__selected">
          {{
            selectedVoice
              ? `已选：${selectedVoice.label}（${selectedVoice.provider}）`
              : '点击播放可右下角试听，选择配音演员后确认'
          }}
        </span>

        <div class="voice-picker__actions">
          <base-button variant="secondary" @click="close">取消</base-button>
          <base-button variant="primary" :disabled="!selectedVoice" @click="handleConfirm">确认选择</base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { CharacterAgeGroup, CharacterGender, VoiceActorOption } from '@/types';

const isOpen = defineModel<boolean>({ default: false });

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 打开时已绑定的声线标识
   */
  selectedVoiceId?: string;
  /**
   * 正在配置声音的角色名称
   */
  characterName?: string;
}

const props = withDefaults(defineProps<Props>(), {
  selectedVoiceId: '',
  characterName: '',
});

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 确认当前声线
   */
  select: [voice: VoiceActorOption];
}

const emits = defineEmits<Emits>();

const appStore = useAppStore();
const { voiceActors } = storeToRefs(appStore);

const { playTrack, isTrackPlaying } = useAudioPlayer();

const sourceOptions = [
  { value: 'all', label: '全部来源' },
  { value: 'preset', label: '预置声库' },
  { value: 'clone', label: '本地克隆' },
] as const;

const genderOptions = [
  { value: 'all', label: '全部' },
  { value: 'male', label: '男声' },
  { value: 'female', label: '女声' },
] as const;

const sourceFilter = ref<(typeof sourceOptions)[number]['value']>('all');
const genderFilter = ref<(typeof genderOptions)[number]['value']>('all');
const keyword = ref('');
const draftVoiceId = ref('');

const dialogTitle = computed(() =>
  props.characterName.trim() ? `为「${props.characterName.trim()}」选择配音演员` : '选择配音演员'
);

const filteredVoices = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return voiceActors.value.filter((voice) => {
    if (sourceFilter.value !== 'all' && voice.source !== sourceFilter.value) return false;
    if (genderFilter.value !== 'all' && voice.gender !== genderFilter.value) return false;
    if (!query) return true;
    return (
      voice.label.toLowerCase().includes(query) ||
      voice.style.toLowerCase().includes(query) ||
      voice.provider.toLowerCase().includes(query)
    );
  });
});

const selectedVoice = computed(() => voiceActors.value.find((item) => item.id === draftVoiceId.value));

const formatGender = (gender: CharacterGender): string => {
  if (gender === 'male') return '男声';
  if (gender === 'female') return '女声';
  return '中性';
};

const formatAge = (ageGroup: CharacterAgeGroup): string => {
  if (ageGroup === 'youth') return '少年';
  if (ageGroup === 'young') return '青年';
  if (ageGroup === 'middle') return '中年';
  return '老年';
};

const handlePreviewVoice = (voice: VoiceActorOption): void => {
  playTrack({
    id: voice.id,
    title: voice.label,
    subtitle: `${voice.provider} · ${voice.style}`,
    badge: voice.source === 'clone' ? '本地克隆' : '预置声库',
    duration: 12,
  });
};

const handleResetFilters = (): void => {
  sourceFilter.value = 'all';
  genderFilter.value = 'all';
  keyword.value = '';
};

const handleConfirmVoice = (voice: VoiceActorOption): void => {
  emits('select', voice);
  isOpen.value = false;
};

const handleConfirm = (): void => {
  if (!selectedVoice.value) return;
  handleConfirmVoice(selectedVoice.value);
};

watch(isOpen, (isNowOpen) => {
  if (!isNowOpen) return;
  draftVoiceId.value = props.selectedVoiceId || '';
  handleResetFilters();
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
