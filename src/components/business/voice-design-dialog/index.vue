<template>
  <base-dialog
    v-model="isOpen"
    :class="{ 'voice-design-dialog--with-player': currentTrack }"
    :title="assisting ? 'AI 整理提示词' : dialogTitle"
    :width="640"
    align-center
    destroy-on-close
    :before-close="beforeClose"
    @closed="handleReset"
  >
    <voice-prompt-assistant
      v-if="assisting"
      v-model="suggestion"
      :name="props.characterName || label"
      :work="props.novelTitle"
      :gender="gender"
      :age-group="ageGroup"
      :preview="previewText"
    />
    <div v-else class="voice-design-form">
      <div v-if="props.characterName" class="voice-design-form__link-banner">
        <base-icon icon="Users" :size="15" aria-hidden="true" />
        <span>
          正在为<strong>《{{ props.novelTitle || '当前作品' }}》· {{ props.characterName }}</strong>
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
          <div class="voice-design-form__prompt-label">
            <label for="voice-design-prompt" class="voice-design-form__label">
              声音描述 <span class="voice-design-form__required">*</span>
            </label>
            <button
              ref="assistButton"
              class="voice-design-form__assist"
              type="button"
              :disabled="isGeneratingTrial || isSaving"
              @click="openAssistant"
            >
              <base-icon icon="Sparkles" :size="14" />AI 整理提示词
            </button>
          </div>
          <span class="voice-design-form__counter u-tabular">{{ [...prompt].length }} / {{ maxPromptChars }}</span>
        </div>
        <textarea
          id="voice-design-prompt"
          v-model="prompt"
          :maxlength="maxPromptChars"
          rows="4"
          class="voice-design-form__textarea"
          placeholder="描述听感年龄、音质和说话习惯，也可以先写一句想法，让 AI 帮你整理。"
          @input="hasError = false"
        />
      </div>

      <div class="voice-design-form__field">
        <div class="voice-design-form__label-row">
          <label for="voice-design-preview" class="voice-design-form__label">
            试镜台词 <span class="voice-design-form__required">*</span>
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
          placeholder="输入一段 15 至 200 字的角色台词"
          @input="hasError = false"
        />
      </div>

      <p v-if="hasError" class="voice-design-form__error" role="alert">{{ errorMessage }}</p>

      <div class="voice-design-form__notice">
        <base-icon icon="Info" :size="14" aria-hidden="true" />
        <span> 当前是本地交互演示，试听和保存不会创建云端音色或产生费用。 </span>
      </div>
    </div>

    <template #footer="{ close }">
      <div v-if="assisting" class="voice-design-form__footer">
        <span class="voice-design-form__tip">本地演示 · 补充要求按原文合入</span>
        <div class="voice-design-form__footer-right">
          <base-button variant="ghost" @click="leaveAssistant">返回</base-button>
          <base-button
            variant="primary"
            :disabled="!suggestion.trim() || [...suggestion.trim()].length > maxPromptChars"
            @click="acceptSuggestion"
          >
            <base-icon icon="Check" :size="14" />采纳提示词
          </base-button>
        </div>
      </div>
      <div v-else class="voice-design-form__footer">
        <base-button variant="secondary" :loading="isGeneratingTrial" @click="handleGenerateTrial">
          <base-icon v-if="!isGeneratingTrial" icon="Sparkles" :size="14" aria-hidden="true" />
          <span>{{ isTrialPlaying ? '暂停试听' : trialReady ? '再次试听' : '生成并试听' }}</span>
        </base-button>

        <div class="voice-design-form__footer-right">
          <base-button variant="ghost" @click="close">取消</base-button>
          <base-button variant="primary" :disabled="isGeneratingTrial" :loading="isSaving" @click="handleSave">
            <base-icon v-if="!isSaving" icon="Check" :size="14" aria-hidden="true" />
            <span>{{ props.characterName ? '保存并绑定角色' : trialReady ? '保存到我的音色' : '生成并保存' }}</span>
          </base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { CharacterAgeGroup, CharacterGender, DramaRole, VoiceActorOption } from '@/types';
import VoicePromptAssistant from './voice-prompt-assistant.vue';
import { previewVoicePrompt } from './prompt-demo';
import {
  VOICE_CLONE_PREVIEW_MAX_CHARS,
  VOICE_DESIGN_PROMPT_MAX_CHARS as maxPromptChars,
  VOICE_DESIGN_PREVIEW_MIN_CHARS as minPreviewChars,
  voiceGenderOptions as genderOptions,
  voiceAgeOptions as ageOptions,
} from '@/utils';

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
  /** 旁白改名后仍按本剧的旁白身份整理。 */
  roleType?: DramaRole;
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
const { currentTrack, playTrack, isTrackPlaying, isTrackActive, closePlayer } = useAudioPlayer();

const maxPreviewChars = VOICE_CLONE_PREVIEW_MAX_CHARS;
const label = ref('');
const prompt = ref('');
const previewText = ref('');
const gender = ref<CharacterGender>('female');
const ageGroup = ref<CharacterAgeGroup>('young');
const hasError = ref(false);
const errorMessage = ref('');
const isGeneratingTrial = ref(false);
const trialReady = ref(false);
const isSaving = ref(false);
const assistButton = useTemplateRef<HTMLButtonElement>('assistButton');
const assisting = ref(false);
const suggestion = ref('');
const openAssistant = () => {
  suggestion.value = previewVoicePrompt({
    description: prompt.value,
    gender: gender.value,
    ageGroup: ageGroup.value,
    roleType: props.roleType,
  });
  assisting.value = true;
};
const leaveAssistant = () => {
  assisting.value = false;
  suggestion.value = '';
  void nextTick(() => assistButton.value?.focus());
};
const beforeClose = (done: () => void) => {
  if (assisting.value) leaveAssistant();
  else done();
};
const acceptSuggestion = () => {
  prompt.value = suggestion.value.trim();
  leaveAssistant();
};
const trialTrackId = 'voice-design-trial-preview';

let trialTimer: ReturnType<typeof setTimeout> | undefined;

const dialogTitle = computed(() => (props.characterName ? `为「${props.characterName}」设计专属声音` : '新建音色'));

const isTrialPlaying = computed(() => isTrackPlaying(trialTrackId));

const validateForm = (): string | null => {
  if (!prompt.value.trim() || [...prompt.value.trim()].length > maxPromptChars) return '请填写 1 至 500 字的声音描述';
  const length = [...previewText.value.trim()].length;
  if (length < minPreviewChars || length > maxPreviewChars) return '请填写 15 至 200 字的试镜台词';
  return null;
};
const handlePlayTrial = (): void => {
  playTrack({
    id: trialTrackId,
    title: label.value.trim() || '试听设计音色',
    subtitle: `设计音色示例 · ${prompt.value.trim().slice(0, 32)}`,
    badge: '音色设计',
    duration: Math.max(4, Math.min(18, Math.ceil(previewText.value.trim().length / 5))),
  });
};

const handleGenerateTrial = (): void => {
  if (trialReady.value) {
    handlePlayTrial();
    return;
  }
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
  }, 420);
};

const handleSave = (): void => {
  if (!label.value.trim()) {
    hasError.value = true;
    errorMessage.value = '请填写音色名称';
    return;
  }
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
  if (isTrackActive(trialTrackId)) closePlayer();
};

watch(
  isOpen,
  (open) => {
    handleReset();
    assisting.value = false;
    suggestion.value = '';
    if (!open) return;
    label.value = props.initialLabel || (props.characterName ? `${props.characterName} · 定制声线` : '');
    prompt.value = props.initialPrompt || '';
    previewText.value =
      props.initialPreviewText || '外头雨越下越大，咱们把账簿摊在灯下慢慢算——这笔旧账，今夜总得有个着落。';
    gender.value = props.initialGender;
    ageGroup.value = props.initialAgeGroup;
  },
  { immediate: true }
);
watch([prompt, previewText], handleReset);
onBeforeUnmount(handleReset);
</script>

<style lang="scss" src="./index.scss" scoped></style>
