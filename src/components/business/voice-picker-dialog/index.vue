<template>
  <base-dialog v-model="isOpen" :title="dialogTitle" :width="800" align-center :body-padding="false">
    <div class="voice-picker">
      <!-- 严格复用音色设计工坊同一套三 Tab：我的音色 / 内置声音 / 音色克隆 -->
      <header class="voice-picker__tabs" role="tablist" aria-label="音色来源分类">
        <button
          v-for="tab in sourceTabs"
          :key="tab.value"
          type="button"
          role="tab"
          class="voice-picker__tab"
          :aria-selected="activeTab === tab.value"
          @click="activeTab = tab.value"
        >
          <span>{{ tab.label }}</span>
          <span class="voice-picker__tab-count u-tabular">{{ tab.count }}</span>
        </button>
      </header>

      <div class="voice-picker__toolbar">
        <div class="voice-picker__filters">
          <base-segmented v-model="genderFilter" :options="genderOptions" size="sm" aria-label="声线性别筛选" />
        </div>

        <base-input
          v-model="keyword"
          type="search"
          size="sm"
          clearable
          class="voice-picker__search"
          aria-label="搜索配音演员"
          placeholder="搜索音色、风格或关联角色"
        >
          <template #prefix>
            <base-icon icon="Search" :size="14" aria-hidden="true" />
          </template>
        </base-input>
      </div>

      <base-scrollbar class="voice-picker__scroll" :max-height="420">
        <div v-if="filteredVoices.length === 0" class="voice-picker__empty">
          <base-empty size="sm" :title="`当前「${currentTabLabel}」下没有匹配的音色`">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">重置筛选条件</base-button>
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
              :aria-label="`选择 ${voice.label}`"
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
                <span
                  class="voice-item__tag"
                  :class="{ 'voice-item__tag--clone': voice.source === 'design' || voice.source === 'clone' }"
                >
                  {{ voice.source === 'design' ? '我的音色' : voice.source === 'clone' ? '音色克隆' : '内置声音' }}
                </span>
                <span v-if="voice.designMeta?.linkedCharacterName" class="voice-item__tag">
                  {{ voice.designMeta.linkedCharacterName }}
                </span>
                <span class="voice-item__tag">{{ formatGender(voice.gender) }} · {{ formatAge(voice.ageGroup) }}</span>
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
          {{ selectedVoice ? `已选：${selectedVoice.label}` : '点击播放可在右下角即时试听，双击卡片或点确认完成绑定' }}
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
import {
  matchesVoice,
  formatVoiceAgeGroup as formatAge,
  formatVoiceGender as formatGender,
  voiceGenderOptions,
} from '@/utils';
import type { VoiceActorOption } from '@/types';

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

type PickerTab = 'design' | 'preset' | 'clone';

const genderOptions = [{ value: 'all', label: '全部' }, ...voiceGenderOptions] as const;

const activeTab = ref<PickerTab>('design');
const genderFilter = ref<(typeof genderOptions)[number]['value']>('all');
const keyword = ref('');
const draftVoiceId = ref('');

const sourceTabs = computed<ReadonlyArray<{ value: PickerTab; label: string; count: number }>>(() => [
  { value: 'design', label: '我的音色', count: voiceActors.value.filter((v) => v.source === 'design').length },
  { value: 'preset', label: '内置声音', count: voiceActors.value.filter((v) => v.source === 'preset').length },
  { value: 'clone', label: '音色克隆', count: voiceActors.value.filter((v) => v.source === 'clone').length },
]);

const currentTabLabel = computed(
  () => sourceTabs.value.find((tab) => tab.value === activeTab.value)?.label ?? '音色库'
);

const dialogTitle = computed(() =>
  props.characterName.trim() ? `为「${props.characterName.trim()}」选择配音演员` : '选择配音演员'
);

const filteredVoices = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return voiceActors.value.filter((voice) => {
    if (voice.source !== activeTab.value) return false;
    if (genderFilter.value !== 'all' && voice.gender !== genderFilter.value) return false;
    return matchesVoice(voice, query);
  });
});

const selectedVoice = computed(() => voiceActors.value.find((item) => item.id === draftVoiceId.value));

const handlePreviewVoice = (voice: VoiceActorOption): void => {
  playTrack({
    id: voice.id,
    title: voice.label,
    subtitle: `${voice.provider} · ${voice.style}`,
    badge: voice.source === 'design' ? '我的音色' : voice.source === 'clone' ? '音色克隆' : '内置声音',
    coverUrl: voice.designMeta?.coverUrl ?? voice.cloneMeta?.coverUrl,
    duration: voice.designMeta?.previewDurationSec ?? voice.cloneMeta?.previewDurationSec ?? 12,
    audioUrl: voice.designMeta?.previewAudioUrl ?? voice.cloneMeta?.previewAudioUrl,
  });
};

const handleResetFilters = (): void => {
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
  const bound = voiceActors.value.find((item) => item.id === draftVoiceId.value);
  activeTab.value = bound?.source ?? 'design';
  genderFilter.value = 'all';
  keyword.value = '';
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
