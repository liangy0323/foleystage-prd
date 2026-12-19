<template>
  <base-dialog v-model="isOpen" title="音色档案与设置" :width="580" align-center>
    <div v-if="props.voice && meta" class="voice-detail">
      <div class="voice-detail__fields">
        <div class="voice-detail__field">
          <label class="voice-detail__label" for="voice-detail-name">音色名称</label>
          <base-input
            id="voice-detail-name"
            v-model="draftLabel"
            clearable
            placeholder="输入便于识别的音色名称"
            @keydown.enter.prevent="handleSave"
          />
        </div>

        <div class="voice-detail__pair">
          <div class="voice-detail__field">
            <span class="voice-detail__label">声线性别</span>
            <base-select v-model="draftGender" :options="genderOptions" aria-label="声线性别" />
          </div>
          <div class="voice-detail__field">
            <span class="voice-detail__label">年龄段</span>
            <base-select v-model="draftAgeGroup" :options="ageGroupOptions" aria-label="声线年龄段" />
          </div>
        </div>

        <div class="voice-detail__field">
          <label class="voice-detail__label" for="voice-detail-style">风格与适用角色</label>
          <base-input
            id="voice-detail-style"
            v-model="draftStyle"
            clearable
            placeholder="例如：冷峻克制、尾音带气息感"
          />
        </div>
      </div>

      <section class="voice-detail__card" aria-label="MiniMax 复刻档案">
        <div class="voice-detail__card-head">
          <strong>MiniMax 复刻档案</strong>
          <div class="voice-detail__status-wrap">
            <span
              class="voice-detail__status"
              :class="`voice-detail__status--${meta.activationStatus.replace('_', '-')}`"
            >
              {{ statusLabel }}
            </span>
            <button
              v-if="meta.activationStatus === 'draft_trial'"
              type="button"
              class="voice-detail__help"
              aria-label="了解试听中音色 7 天保留规则"
              title="为什么只保留 7 天？"
              @click="handleOpenTrialHelp"
            >
              <base-icon icon="CircleHelp" :size="14" aria-hidden="true" />
            </button>
          </div>
        </div>

        <dl class="voice-detail__grid u-tabular">
          <dt>云端 Voice ID</dt>
          <dd class="voice-detail__id-cell">
            <span :title="meta.remoteVoiceId">{{ meta.remoteVoiceId }}</span>
            <base-button variant="ghost" size="xs" @click="handleCopyRemoteId">
              <base-icon icon="Copy" :size="13" aria-hidden="true" />复制
            </base-button>
          </dd>

          <dt>合成模型</dt>
          <dd>{{ meta.model === 'speech-2.8-hd' ? 'Speech 2.8 HD' : 'Speech 2.8 Turbo' }}</dd>

          <dt>参考干声</dt>
          <dd>
            {{ meta.sourceAudioName }} · {{ formatAudioDuration(meta.sourceDurationSec) }} ·
            {{ formatFileSize(meta.sourceSizeBytes) }}
          </dd>

          <dt>音频预处理</dt>
          <dd>{{ processSummary }}</dd>

          <dt>本地目录</dt>
          <dd class="voice-detail__path" :title="meta.sourceAudioPath">{{ meta.sourceAudioPath }}</dd>

          <dt>剧目绑定</dt>
          <dd>
            <div v-if="bindings.length" class="voice-detail__bindings">
              <button
                v-for="item in bindings"
                :key="`${item.dramaId}-${item.characterId}`"
                type="button"
                class="voice-detail__binding-link"
                @click="handleOpenDrama(item.dramaId)"
              >
                《{{ item.dramaTitle }}》· {{ item.characterName }}
                <base-icon icon="ArrowUpRight" :size="12" aria-hidden="true" />
              </button>
            </div>
            <span v-else class="voice-detail__muted">尚未绑定到任何有声剧角色</span>
          </dd>
        </dl>
      </section>
    </div>

    <template #footer="{ close }">
      <div class="voice-detail__footer">
        <base-button
          v-if="meta?.activationStatus === 'expired' && props.voice"
          variant="secondary"
          @click="handleRequestReclone"
        >
          <base-icon icon="RefreshCw" :size="14" aria-hidden="true" />用本地干声重新复刻
        </base-button>

        <div class="voice-detail__actions">
          <base-button variant="secondary" @click="close">取消</base-button>
          <base-button variant="primary" :disabled="!draftLabel.trim()" @click="handleSave">保存修改</base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { CharacterAgeGroup, CharacterGender, VoiceActorOption } from '@/types';
import { formatAudioDuration, formatCloneStatusLabel, formatFileSize } from '@/utils';

const isOpen = defineModel<boolean>({ default: false });

/**
 * 父组件传入的目标音色
 */
interface Props {
  /**
   * 当前查看或编辑的克隆音色
   */
  voice?: VoiceActorOption;
}

const props = defineProps<Props>();

/**
 * 需要交由列表页确认处理的生命周期动作
 */
interface Emits {
  /**
   * 打开试听中 7 天规则说明弹窗
   */
  helpTrial: [];
  /**
   * 请求基于本地干声重新复刻
   */
  reclone: [voice: VoiceActorOption];
}

const emits = defineEmits<Emits>();

const router = useRouter();
const appStore = useAppStore();
const { getVoiceBindings, updateClonedVoice } = appStore;

const genderOptions = [
  { value: 'male', label: '男声' },
  { value: 'female', label: '女声' },
  { value: 'neutral', label: '中性' },
];

const ageGroupOptions = [
  { value: 'youth', label: '少年' },
  { value: 'young', label: '青年' },
  { value: 'middle', label: '中年' },
  { value: 'elder', label: '老年' },
];

const draftLabel = ref('');
const draftGender = ref<CharacterGender>('male');
const draftAgeGroup = ref<CharacterAgeGroup>('young');
const draftStyle = ref('');

const meta = computed(() => props.voice?.cloneMeta);
const bindings = computed(() => (props.voice ? getVoiceBindings(props.voice.id) : []));
const statusLabel = computed(() =>
  meta.value ? formatCloneStatusLabel(meta.value.activationStatus, meta.value.expiresAtMs) : ''
);

const processSummary = computed(() => {
  if (!meta.value) return '';
  const items: string[] = [];
  if (meta.value.needNoiseReduction) items.push('智能降噪');
  if (meta.value.needVolumeNormalization) items.push('音量归一');
  if (meta.value.aigcWatermark) items.push('AIGC 标识');
  if (meta.value.promptAudioName) items.push(`增强示例（${meta.value.promptAudioName}）`);
  return items.length ? items.join(' · ') : '原声直出（未启用额外预处理）';
});

const syncDraft = (): void => {
  if (!props.voice) return;
  draftLabel.value = props.voice.label;
  draftGender.value = props.voice.gender;
  draftAgeGroup.value = props.voice.ageGroup;
  draftStyle.value = props.voice.style;
};

watch([isOpen, () => props.voice?.id], ([open]) => {
  if (open) syncDraft();
});

const handleCopyRemoteId = async (): Promise<void> => {
  const remoteId = meta.value?.remoteVoiceId;
  if (!remoteId) return;
  try {
    await navigator.clipboard.writeText(remoteId);
    toast.success(`已复制 Voice ID：${remoteId}`);
  } catch {
    toast.info(`Voice ID：${remoteId}`);
  }
};

const handleOpenDrama = (dramaId: string): void => {
  isOpen.value = false;
  void router.push({ name: 'drama-detail', params: { dramaId } });
};

const handleOpenTrialHelp = (): void => {
  emits('helpTrial');
};

const handleRequestReclone = (): void => {
  if (!props.voice) return;
  isOpen.value = false;
  emits('reclone', props.voice);
};

const handleSave = (): void => {
  if (!props.voice || !draftLabel.value.trim()) return;
  updateClonedVoice(props.voice.id, {
    label: draftLabel.value.trim(),
    gender: draftGender.value,
    ageGroup: draftAgeGroup.value,
    style: draftStyle.value.trim(),
  });
  isOpen.value = false;
  toast.success('已保存音色资料');
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
