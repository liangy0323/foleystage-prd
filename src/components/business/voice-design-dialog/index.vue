<template>
  <base-dialog v-model="isOpen" :title="dialogTitle" :width="640" align-center destroy-on-close @closed="handleReset">
    <div class="voice-design-form">
      <div v-if="props.characterName" class="voice-design-form__link-banner">
        <base-icon icon="Users" :size="15" aria-hidden="true" />
        <span>
          正在为<strong>《{{ props.novelTitle || '当前原创小说' }}》· {{ props.characterName }}</strong>
          设计专属声线，保存后将同步入库「我的音色」并自动建立绑定关系。
        </span>
      </div>

      <div class="voice-design-form__row">
        <label class="voice-design-form__field voice-design-form__field--grow">
          <span class="voice-design-form__label">音色名称 <span class="voice-design-form__required">*</span></span>
          <base-input
            v-model="label"
            size="sm"
            clearable
            placeholder="例如：微哑带笑掌柜女声"
            @input="hasError = false"
          />
        </label>

        <label class="voice-design-form__field">
          <span class="voice-design-form__label">声线性别</span>
          <base-select v-model="gender" size="sm" :options="genderOptions" aria-label="声线性别" />
        </label>

        <label class="voice-design-form__field">
          <span class="voice-design-form__label">年龄段</span>
          <base-select v-model="ageGroup" size="sm" :options="ageOptions" aria-label="年龄段" />
        </label>
      </div>

      <div class="voice-design-form__field">
        <div class="voice-design-form__label-row">
          <label for="voice-design-prompt" class="voice-design-form__label">
            声学人设描述（prompt） <span class="voice-design-form__required">*</span>
          </label>
          <span class="voice-design-form__tip">正向描写年龄、嗓音质地、气质与语速，避免使用“不要播音腔”等否定词</span>
        </div>
        <textarea
          id="voice-design-prompt"
          v-model="prompt"
          rows="4"
          class="voice-design-form__textarea"
          placeholder="例如：35岁中国女性，江湖客栈女掌柜，嗓音微哑温润有厚度，语速从容不急，尾音带三分笑意与试探感，近场自然聊天质感。"
          @input="hasError = false"
        />
      </div>

      <div class="voice-design-form__field">
        <div class="voice-design-form__label-row">
          <label for="voice-design-preview" class="voice-design-form__label">
            试镜台词（preview_text） <span class="voice-design-form__required">*</span>
          </label>
          <span
            class="voice-design-form__counter u-tabular"
            :class="{ 'voice-design-form__counter--over': previewText.length > maxPreviewChars }"
          >
            {{ previewText.length }} / {{ maxPreviewChars }}
          </span>
        </div>
        <textarea
          id="voice-design-preview"
          v-model="previewText"
          rows="3"
          class="voice-design-form__textarea"
          :maxlength="maxPreviewChars"
          placeholder="输入一段带性格与停顿的角色台词（上限 500 字符），生成后将直接播放接口返回的 trial_audio 试听。"
          @input="hasError = false"
        />
      </div>

      <details class="voice-design-form__advanced">
        <summary class="voice-design-form__advanced-summary">
          <base-icon icon="SlidersHorizontal" :size="14" aria-hidden="true" />
          <span>高级参数（选填：自定义 voice_id 与 AIGC 水印）</span>
          <base-icon icon="ChevronDown" :size="14" class="voice-design-form__advanced-arrow" aria-hidden="true" />
        </summary>

        <div class="voice-design-form__advanced-body">
          <label class="voice-design-form__field">
            <span class="voice-design-form__label">自定义 Voice ID（voice_id）</span>
            <base-input
              v-model="customVoiceId"
              size="sm"
              clearable
              placeholder="默认留空，由 MiniMax 自动生成返回（如 ttv-voice-...）"
            />
          </label>

          <div class="voice-design-form__switch-row">
            <div>
              <strong>AIGC 隐性水印（aigc_watermark）</strong>
              <p>默认关闭；开启后会在合成音频中写入合规隐性标识。</p>
            </div>
            <base-switch v-model="aigcWatermark" aria-label="开启 AIGC 隐性水印" />
          </div>
        </div>
      </details>

      <div v-if="trialReady" class="voice-design-form__trial">
        <div class="voice-design-form__trial-info">
          <base-icon icon="CheckCircle2" :size="15" aria-hidden="true" />
          <span>试听音频（trial_audio）已生成，点击可直接在右下角收听，满意后再入库保存。</span>
        </div>
        <base-button size="xs" variant="secondary" @click="handlePlayTrial">
          <base-icon :icon="isTrialPlaying ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
          <span>{{ isTrialPlaying ? '暂停试听' : '试听 trial_audio' }}</span>
        </base-button>
      </div>

      <p v-if="hasError" class="voice-design-form__error" role="alert">{{ errorMessage }}</p>

      <div class="voice-design-form__notice">
        <base-icon icon="Info" :size="14" aria-hidden="true" />
        <span>
          试听直接播放接口返回的 trial_audio（绝不额外触发 t2a_v2 计费）。新建音色默认在 MiniMax 云端保留 7
          天，首次正式合成后自动激活为长期保留；本地永久留存 Prompt 以便随时重建，具体费用以 MiniMax
          开放平台实时账单为准。
        </span>
      </div>
    </div>

    <template #footer="{ close }">
      <div class="voice-design-form__footer">
        <base-button variant="secondary" :loading="isGeneratingTrial" @click="handleGenerateTrial">
          <base-icon v-if="!isGeneratingTrial" icon="Sparkles" :size="14" aria-hidden="true" />
          <span>{{ trialReady ? '重新生成试听' : '生成并试听' }}</span>
        </base-button>

        <div class="voice-design-form__footer-right">
          <base-button variant="ghost" @click="close">取消</base-button>
          <base-button variant="primary" :loading="isSaving" @click="handleSave">
            <base-icon v-if="!isSaving" icon="Check" :size="14" aria-hidden="true" />
            <span>{{ props.characterName ? '保存并绑定角色' : '保存到我的音色' }}</span>
          </base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { CharacterAgeGroup, CharacterGender, SelectOption, VoiceActorOption } from '@/types';
import { VOICE_CLONE_PREVIEW_MAX_CHARS, isValidMiniMaxVoiceId } from '@/utils';

const isOpen = defineModel<boolean>({ default: false });

/**
 * 父组件传入的预填人设与小说角色绑定上下文
 */
interface Props {
  /**
   * 预填音色名称
   */
  initialLabel?: string;
  /**
   * 预填正向声学人设 Prompt
   */
  initialPrompt?: string;
  /**
   * 预填试镜台词
   */
  initialPreviewText?: string;
  /**
   * 预填性别
   */
  initialGender?: CharacterGender;
  /**
   * 预填年龄段
   */
  initialAgeGroup?: CharacterAgeGroup;
  /**
   * 可选关联小说标识
   */
  novelId?: string;
  /**
   * 可选关联小说标题
   */
  novelTitle?: string;
  /**
   * 可选关联小说角色标识
   */
  characterId?: string;
  /**
   * 可选关联小说角色名称
   */
  characterName?: string;
}

const props = withDefaults(defineProps<Props>(), {
  initialLabel: '',
  initialPrompt: '',
  initialPreviewText: '',
  initialGender: 'female',
  initialAgeGroup: 'young',
  novelId: '',
  novelTitle: '',
  characterId: '',
  characterName: '',
});

/**
 * 成功创建并保存设计音色后的向上通知
 */
interface Emits {
  /**
   * 返回新入库的设计音色
   */
  created: [voice: VoiceActorOption];
}

const emits = defineEmits<Emits>();

const appStore = useAppStore();
const { createDesignedVoice } = appStore;
const { playTrack, isTrackPlaying } = useAudioPlayer();

const maxPreviewChars = VOICE_CLONE_PREVIEW_MAX_CHARS;
const genderOptions: readonly SelectOption[] = [
  { value: 'female', label: '女声' },
  { value: 'male', label: '男声' },
  { value: 'neutral', label: '中性' },
];
const ageOptions: readonly SelectOption[] = [
  { value: 'youth', label: '少年' },
  { value: 'young', label: '青年' },
  { value: 'middle', label: '中年' },
  { value: 'elder', label: '老年' },
];

const label = ref('');
const prompt = ref('');
const previewText = ref('');
const gender = ref<CharacterGender>('female');
const ageGroup = ref<CharacterAgeGroup>('young');
const customVoiceId = ref('');
const aigcWatermark = ref(false);
const hasError = ref(false);
const errorMessage = ref('');
const isGeneratingTrial = ref(false);
const trialReady = ref(false);
const isSaving = ref(false);
const trialTrackId = 'voice-design-trial-preview';

let trialTimer: ReturnType<typeof setTimeout> | undefined;

const dialogTitle = computed(() =>
  props.characterName ? `为「${props.characterName}」设计专属声音` : '新建音色设计（MiniMax）'
);

const isTrialPlaying = computed(() => isTrackPlaying(trialTrackId));

const validateForm = (): string | null => {
  if (!label.value.trim()) return '请填写音色名称，便于后续跨作品复用';
  if (prompt.value.trim().length < 8) return '请用至少 8 个字描述性别、年龄、嗓音质地与语速节奏（prompt）';
  if (!previewText.value.trim()) return '请填写一句试镜台词（preview_text），用于生成试听音频';
  if (previewText.value.length > maxPreviewChars) return `试镜台词不能超过 ${maxPreviewChars} 字符`;
  if (customVoiceId.value.trim() && !isValidMiniMaxVoiceId(customVoiceId.value.trim())) {
    return '自定义 Voice ID 需以英文字母开头，长度 8–256 位，仅含字母/数字/下划线/连字符且不能以符号结尾';
  }
  return null;
};

const handlePlayTrial = (): void => {
  playTrack({
    id: trialTrackId,
    title: label.value.trim() || '试听设计音色',
    subtitle: `MiniMax voice_design · ${prompt.value.trim().slice(0, 32)}`,
    badge: '试听 trial_audio',
    duration: Math.max(4, Math.min(18, Math.ceil(previewText.value.trim().length / 5))),
  });
};

const handleGenerateTrial = (): void => {
  const err = validateForm();
  if (err) {
    hasError.value = true;
    errorMessage.value = err;
    return;
  }
  hasError.value = false;
  isGeneratingTrial.value = true;
  clearTimeout(trialTimer);
  trialTimer = setTimeout(() => {
    isGeneratingTrial.value = false;
    trialReady.value = true;
    handlePlayTrial();
    toast.success('已生成 trial_audio 试听，已在右下角开始播放');
  }, 420);
};

const handleSave = (): void => {
  const err = validateForm();
  if (err) {
    hasError.value = true;
    errorMessage.value = err;
    return;
  }
  isSaving.value = true;
  const created = createDesignedVoice({
    label: label.value.trim(),
    prompt: prompt.value.trim(),
    previewText: previewText.value.trim(),
    customVoiceId: customVoiceId.value.trim() || undefined,
    aigcWatermark: aigcWatermark.value,
    gender: gender.value,
    ageGroup: ageGroup.value,
    linkedNovelId: props.novelId || undefined,
    linkedNovelTitle: props.novelTitle || undefined,
    linkedCharacterId: props.characterId || undefined,
    linkedCharacterName: props.characterName || undefined,
  });
  isSaving.value = false;
  isOpen.value = false;
  emits('created', created);
  toast.success(
    props.characterName
      ? `已为「${props.characterName}」设计并绑定音色「${created.label}」`
      : `已保存设计音色「${created.label}」至我的音色`
  );
};

const handleReset = (): void => {
  clearTimeout(trialTimer);
  isGeneratingTrial.value = false;
  trialReady.value = false;
  hasError.value = false;
  errorMessage.value = '';
  customVoiceId.value = '';
  aigcWatermark.value = false;
};

watch(isOpen, (open) => {
  if (!open) return;
  handleReset();
  label.value = props.initialLabel || (props.characterName ? `${props.characterName} · 定制声线` : '');
  prompt.value = props.initialPrompt || '';
  previewText.value =
    props.initialPreviewText || '外头雨越下越大，咱们把账簿摊在灯下慢慢算——这笔旧账，今夜总得有个着落。';
  gender.value = props.initialGender;
  ageGroup.value = props.initialAgeGroup;
});

onBeforeUnmount(() => {
  clearTimeout(trialTimer);
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
