<template>
  <base-dialog
    v-model="isOpen"
    :title="props.voice?.source === 'preset' ? '内置声音详情' : '编辑音色资料'"
    :width="580"
    align-center
  >
    <div v-if="props.voice" class="voice-detail">
      <div v-if="props.voice.source !== 'preset'" class="voice-detail__fields">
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

      <section class="voice-detail__card" aria-label="音色档案">
        <div class="voice-detail__card-head">
          <strong>{{ props.voice.source === 'preset' ? props.voice.label : '音色档案' }}</strong>
        </div>
        <dl class="voice-detail__grid u-tabular">
          <dt>音色 ID</dt>
          <dd class="voice-detail__id-cell">
            <span :title="remoteId">{{ remoteId }}</span>
            <base-button variant="ghost" size="xs" @click="handleCopyRemoteId">
              <base-icon icon="Copy" :size="13" aria-hidden="true" />复制
            </base-button>
          </dd>

          <template v-if="props.voice.source === 'preset'">
            <dt>声线</dt>
            <dd>{{ formatVoiceAgeGroup(props.voice.ageGroup) }}{{ formatVoiceGender(props.voice.gender) }} · 中文</dd>
            <dt>音色说明</dt>
            <dd>{{ props.voice.style }}</dd>
          </template>
          <template v-if="props.voice.designMeta"
            ><dt>声音描述</dt>
            <dd>{{ props.voice.designMeta.prompt }}</dd></template
          >
          <template v-if="meta"
            ><dt>试镜台词</dt>
            <dd>{{ meta.previewText }}</dd></template
          >
          <template v-if="props.voice.cloneMeta">
            <dt>参考干声</dt>
            <dd>
              {{ props.voice.cloneMeta.sourceAudioName }} ·
              {{ formatAudioDuration(props.voice.cloneMeta.sourceDurationSec) }} ·
              {{ formatFileSize(props.voice.cloneMeta.sourceSizeBytes) }}
            </dd>

            <dt>音频预处理</dt>
            <dd>{{ props.voice.cloneMeta.needVolumeNormalization ? '音量归一化' : '保留原音量' }}</dd>

            <dt>本地目录</dt>
            <dd class="voice-detail__path" :title="props.voice.cloneMeta.sourceAudioPath">
              {{ props.voice.cloneMeta.sourceAudioPath }}
            </dd>
          </template>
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
      <base-button v-if="props.voice?.source === 'preset'" variant="secondary" @click="close">关闭</base-button>
      <div v-else class="voice-detail__actions">
        <base-button variant="secondary" @click="close">取消</base-button>
        <base-button variant="primary" :disabled="!draftLabel.trim()" @click="handleSave">保存修改</base-button>
      </div></template
    ></base-dialog
  >
</template>
<script setup lang="ts">
import { toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { CharacterAgeGroup, CharacterGender, VoiceActorOption } from '@/types';
import {
  formatAudioDuration,
  formatVoiceAgeGroup,
  formatVoiceGender,
  voiceGenderOptions as genderOptions,
  voiceAgeOptions as ageGroupOptions,
  formatFileSize,
} from '@/utils';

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

const router = useRouter();
const appStore = useAppStore();
const meta = computed(() => props.voice?.cloneMeta ?? props.voice?.designMeta);
const remoteId = computed(() => meta.value?.remoteVoiceId ?? props.voice?.remoteVoiceId);
const bindings = computed(() =>
  props.voice ? appStore.getVoiceBindings(props.voice.id).filter((b) => b.targetType !== 'novel') : []
);
const draftLabel = ref('');
const draftGender = ref<CharacterGender>('male');
const draftAgeGroup = ref<CharacterAgeGroup>('young');
const draftStyle = ref('');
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
  if (!remoteId.value) return;
  try {
    await navigator.clipboard.writeText(remoteId.value);
    toast.success(`已复制 Voice ID：${remoteId.value}`);
  } catch {
    toast.info(`Voice ID：${remoteId.value}`);
  }
};

const handleOpenDrama = (dramaId: string): void => {
  isOpen.value = false;
  void router.push({ name: 'drama-detail', params: { dramaId } });
};
const handleSave = (): void => {
  if (!props.voice || !draftLabel.value.trim()) return;
  const update = props.voice.source === 'design' ? appStore.updateDesignedVoice : appStore.updateClonedVoice;
  update(props.voice.id, {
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
