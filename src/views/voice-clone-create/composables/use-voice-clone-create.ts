import { toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type {
  CharacterAgeGroup,
  CharacterGender,
  MiniMaxSpeechModel,
  RecordedAudioPayload,
  SegmentedOption,
  SelectedAudioFile,
} from '@/types';
import {
  VOICE_CLONE_PREVIEW_MAX_CHARS,
  generateMiniMaxVoiceId,
  validateCloneAudioMeta,
  validatePromptAudioMeta,
} from '@/utils';

const PREVIEW_TEMPLATES = [
  {
    label: '武侠悬疑',
    text: '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。',
  },
  {
    label: '情绪对白',
    text: '(sighs)这把刀上一次见血，还是三年前的洛阳雪夜。<#0.4#>陆大人，你来得比我想的晚了半柱香。',
  },
  {
    label: '温润旁白',
    text: '深秋的风穿过长巷，吹散了檐下最后一缕茶烟，也把尘封十年的旧事重新翻了出来。',
  },
] as const;

const readLocalAudioDuration = (file: File): Promise<{ durationSec: number; objectUrl: string }> =>
  new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    if (typeof Audio === 'undefined') {
      resolve({ durationSec: 24, objectUrl });
      return;
    }
    const audio = new Audio();
    const controller = new AbortController();
    audio.preload = 'metadata';
    const settle = (durationSec: number) => {
      controller.abort();
      audio.src = '';
      resolve({ durationSec, objectUrl });
    };
    const timer = setTimeout(() => settle(24), 2500);
    audio.addEventListener(
      'loadedmetadata',
      () => {
        clearTimeout(timer);
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration) : 24;
        settle(dur);
      },
      { signal: controller.signal }
    );
    audio.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        settle(24);
      },
      { signal: controller.signal }
    );
    audio.src = objectUrl;
  });

/**
 * 管理新建音色克隆两步向导：第一步采集参考干声，第二步试听效果、命名与保存
 */
export const useVoiceCloneCreate = () => {
  const router = useRouter();
  const appStore = useAppStore();
  const { buildVoicePaths, createClonedVoice } = appStore;
  const player = useAudioPlayer();
  const { currentTrack } = player;

  const genderOptions: readonly SegmentedOption<CharacterGender>[] = [
    { value: 'male', label: '男声' },
    { value: 'female', label: '女声' },
    { value: 'neutral', label: '中性' },
  ];

  const ageGroupOptions: readonly SegmentedOption<CharacterAgeGroup>[] = [
    { value: 'youth', label: '少年' },
    { value: 'young', label: '青年' },
    { value: 'middle', label: '中年' },
    { value: 'elder', label: '老年' },
  ];

  const modelOptions = [
    { value: 'speech-2.8-hd', label: 'Speech 2.8 HD（高保真演播）' },
    { value: 'speech-2.8-turbo', label: 'Speech 2.8 Turbo（极速生成）' },
  ];

  const step = ref<1 | 2>(1);
  const isCloning = ref(false);
  const cloningStepText = ref('');

  const sourceAudio = ref<SelectedAudioFile | null>(null);
  const sourceAudioError = ref('');
  const isReadingAudio = ref(false);
  const isAuthorized = ref(false);
  const hasAuthError = ref(false);

  const label = ref('');
  const gender = ref<CharacterGender>('male');
  const ageGroup = ref<CharacterAgeGroup>('young');
  const hasLabelError = ref(false);

  const model = ref<MiniMaxSpeechModel>('speech-2.8-hd');
  const needNoiseReduction = ref(true);
  const needVolumeNormalization = ref(true);
  const aigcWatermark = ref(false);
  const previewText = ref<string>(PREVIEW_TEMPLATES[0].text);
  const isEditingPreview = ref(false);
  const isRegeneratingPreview = ref(false);

  const promptAudio = ref<SelectedAudioFile | null>(null);
  const promptAudioError = ref('');
  const promptText = ref('');

  const remoteVoiceId = ref(generateMiniMaxVoiceId());
  const isSubmitting = ref(false);
  const isTrialHelpOpen = ref(false);

  const sourcePreviewTrackId = 'voice-clone-create-source';
  const clonePreviewTrackId = computed(() => `voice-clone-create-demo-${remoteVoiceId.value}`);

  let isSavedToStore = false;

  const previewPaths = computed(() => buildVoicePaths(remoteVoiceId.value, sourceAudio.value?.name || 'source.wav'));
  const previewCharCount = computed(() => previewText.value.trim().length);
  const estimatedPreviewDurationSec = computed(() => Math.max(4, Math.round(previewCharCount.value / 4.5)));

  const isSourcePlaying = computed(() => player.isTrackPlaying(sourcePreviewTrackId));
  const isDemoPlaying = computed(() => player.isTrackPlaying(clonePreviewTrackId.value));

  const advancedSummary = computed(() => {
    const parts: string[] = [];
    if (needNoiseReduction.value && needVolumeNormalization.value) {
      parts.push('已开启智能降噪与音量归一');
    } else if (needNoiseReduction.value) {
      parts.push('已开启智能降噪');
    } else if (needVolumeNormalization.value) {
      parts.push('已开启音量归一');
    } else {
      parts.push('原声直出');
    }
    parts.push(model.value === 'speech-2.8-hd' ? 'Speech 2.8 HD' : 'Speech 2.8 Turbo');
    return parts.join(' · ');
  });

  const releaseAudio = (item: SelectedAudioFile | null): void => {
    if (item?.objectUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(item.objectUrl);
    }
  };

  const handleSelectSourceFile = async (file: File): Promise<void> => {
    isReadingAudio.value = true;
    sourceAudioError.value = '';
    const { durationSec, objectUrl } = await readLocalAudioDuration(file);
    isReadingAudio.value = false;

    const error = validateCloneAudioMeta({ name: file.name, sizeBytes: file.size, durationSec });
    if (error) {
      URL.revokeObjectURL(objectUrl);
      sourceAudioError.value = error;
      return;
    }

    if (player.isTrackActive(sourcePreviewTrackId)) player.closePlayer();
    releaseAudio(sourceAudio.value);
    sourceAudio.value = {
      name: file.name,
      sizeBytes: file.size,
      durationSec,
      objectUrl,
      origin: 'upload',
    };
    if (!label.value.trim()) {
      const baseName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .trim();
      if (baseName) label.value = baseName;
    }
  };

  const handleRecordedAudio = (payload: RecordedAudioPayload): void => {
    sourceAudioError.value = '';
    const error = validateCloneAudioMeta({
      name: payload.name,
      sizeBytes: payload.sizeBytes,
      durationSec: payload.durationSec,
    });
    if (error) {
      URL.revokeObjectURL(payload.objectUrl);
      sourceAudioError.value = error;
      return;
    }

    if (player.isTrackActive(sourcePreviewTrackId)) player.closePlayer();
    releaseAudio(sourceAudio.value);
    sourceAudio.value = {
      name: payload.name,
      sizeBytes: payload.sizeBytes,
      durationSec: payload.durationSec,
      objectUrl: payload.objectUrl,
      origin: 'record',
      isSimulated: payload.isSimulated,
    };
    if (!label.value.trim()) {
      label.value = payload.isSimulated ? '我的试录声音' : '我的实录声音';
      hasLabelError.value = false;
    }
    toast.success(
      payload.isSimulated
        ? `已生成 ${payload.durationSec} 秒试录 WAV，可试听或直接进入下一步`
        : `已完成 ${payload.durationSec} 秒录音，可先试听原声`
    );
  };

  const handleLoadSampleAudio = (): void => {
    if (player.isTrackActive(sourcePreviewTrackId)) player.closePlayer();
    releaseAudio(sourceAudio.value);
    sourceAudioError.value = '';
    sourceAudio.value = {
      name: 'night_temple_narrator_26s.wav',
      sizeBytes: 2_411_724,
      durationSec: 26,
      origin: 'sample',
    };
    if (!label.value.trim()) {
      label.value = '夜雨说书人 · 低沉';
      hasLabelError.value = false;
    }
    isAuthorized.value = true;
    hasAuthError.value = false;
    toast.info('已载入 26 秒示例参考干声');
  };

  const handleClearSourceAudio = (): void => {
    if (player.isTrackActive(sourcePreviewTrackId)) player.closePlayer();
    releaseAudio(sourceAudio.value);
    sourceAudio.value = null;
    sourceAudioError.value = '';
  };

  const handleTogglePlaySource = (): void => {
    if (!sourceAudio.value) return;
    let subtitle = '本地原始参考干声';
    if (sourceAudio.value.origin === 'sample') {
      subtitle = '示例参考干声（模拟试听）';
    } else if (sourceAudio.value.origin === 'record') {
      subtitle = sourceAudio.value.isSimulated ? '麦克风模拟试录 · 44.1kHz WAV' : '麦克风实录干声 · 44.1kHz WAV';
    }
    player.playTrack({
      id: sourcePreviewTrackId,
      title: sourceAudio.value.name,
      subtitle,
      badge: sourceAudio.value.origin === 'record' ? '实录干声' : '参考干声',
      duration: sourceAudio.value.durationSec,
      audioUrl: sourceAudio.value.objectUrl,
    });
  };

  const handleNextStep = async (): Promise<void> => {
    if (isCloning.value) return;
    let valid = true;
    if (!sourceAudio.value) {
      sourceAudioError.value = '请先录制或上传一段 10 秒至 5 分钟的参考干声';
      valid = false;
    }
    if (!isAuthorized.value) {
      hasAuthError.value = true;
      valid = false;
    }
    if (!valid) return;

    if (player.isTrackActive(sourcePreviewTrackId)) player.closePlayer();
    isCloning.value = true;
    cloningStepText.value = '正在上传参考干声至 MiniMax…';
    await new Promise((resolve) => setTimeout(resolve, 360));

    cloningStepText.value = '正在生成专属声纹与试听音频…';
    await new Promise((resolve) => setTimeout(resolve, 420));

    if (!label.value.trim()) {
      label.value = '我的克隆音色';
    }
    isCloning.value = false;
    step.value = 2;
  };

  const handlePreviousStep = (): void => {
    if (isCloning.value || isSubmitting.value) return;
    if (player.isTrackActive(clonePreviewTrackId.value)) player.closePlayer();
    step.value = 1;
  };

  const handleSelectPromptFile = async (file: File): Promise<void> => {
    promptAudioError.value = '';
    const { durationSec, objectUrl } = await readLocalAudioDuration(file);
    const error = validatePromptAudioMeta({ name: file.name, sizeBytes: file.size, durationSec });
    if (error) {
      URL.revokeObjectURL(objectUrl);
      promptAudioError.value = error;
      return;
    }
    releaseAudio(promptAudio.value);
    promptAudio.value = {
      name: file.name,
      sizeBytes: file.size,
      durationSec,
      objectUrl,
      origin: 'upload',
    };
  };

  const handleClearPromptAudio = (): void => {
    releaseAudio(promptAudio.value);
    promptAudio.value = null;
    promptAudioError.value = '';
    promptText.value = '';
  };

  const handleApplyPreviewTemplate = (text: string): void => {
    previewText.value = text;
  };

  const handleRegeneratePreview = async (): Promise<void> => {
    if (isRegeneratingPreview.value) return;
    if (!previewText.value.trim()) {
      toast.warning('请输入一段试听台词');
      return;
    }
    if (previewCharCount.value > VOICE_CLONE_PREVIEW_MAX_CHARS) {
      toast.warning(`试听台词不能超过 ${VOICE_CLONE_PREVIEW_MAX_CHARS} 字符`);
      return;
    }
    if (promptAudio.value && !promptText.value.trim()) {
      promptAudioError.value = '提供 8 秒增强音频时，需同步填写对应逐字稿';
      return;
    }
    if (!promptAudio.value && promptText.value.trim()) {
      promptAudioError.value = '填写示例逐字稿前，请先上传对应的 8 秒内增强音频';
      return;
    }

    promptAudioError.value = '';
    isRegeneratingPreview.value = true;
    await new Promise((resolve) => setTimeout(resolve, 420));
    isRegeneratingPreview.value = false;
    isEditingPreview.value = false;
    toast.success('已按最新设置刷新复刻试听');
  };

  const handleTogglePlayDemo = (): void => {
    player.playTrack({
      id: clonePreviewTrackId.value,
      title: `${label.value.trim() || '新克隆音色'} · 复刻试听`,
      subtitle: previewText.value.trim().slice(0, 36),
      badge: '复刻试听',
      duration: estimatedPreviewDurationSec.value,
      audioUrl: sourceAudio.value?.objectUrl,
    });
  };

  const handleSaveVoice = (): void => {
    if (!sourceAudio.value || isSubmitting.value) return;
    if (!label.value.trim()) {
      hasLabelError.value = true;
      return;
    }
    if (promptAudio.value && !promptText.value.trim()) {
      promptAudioError.value = '提供 8 秒增强音频时，需同步填写对应逐字稿';
      return;
    }

    isSubmitting.value = true;
    const created = createClonedVoice({
      label: label.value.trim(),
      gender: gender.value,
      ageGroup: ageGroup.value,
      style: '个人克隆音色',
      remoteVoiceId: remoteVoiceId.value,
      model: model.value,
      activationStatus: 'draft_trial',
      sourceAudioName: sourceAudio.value.name,
      sourceDurationSec: sourceAudio.value.durationSec,
      sourceSizeBytes: sourceAudio.value.sizeBytes,
      previewText: previewText.value.trim(),
      previewDurationSec: estimatedPreviewDurationSec.value,
      previewAudioUrl: sourceAudio.value.objectUrl,
      needNoiseReduction: needNoiseReduction.value,
      needVolumeNormalization: needVolumeNormalization.value,
      aigcWatermark: aigcWatermark.value,
      promptAudioName: promptAudio.value?.name,
      promptText: promptText.value.trim() || undefined,
    });
    isSavedToStore = true;
    isSubmitting.value = false;
    toast.success(`已保存音色「${created.label}」`);
    void router.push({ name: 'voice-clone' });
  };

  const handleCancel = (): void => {
    void router.push({ name: 'voice-clone' });
  };

  onBeforeUnmount(() => {
    if (!isSavedToStore) {
      releaseAudio(sourceAudio.value);
    }
    releaseAudio(promptAudio.value);
  });

  return {
    previewTemplates: PREVIEW_TEMPLATES,
    previewMaxChars: VOICE_CLONE_PREVIEW_MAX_CHARS,
    genderOptions,
    ageGroupOptions,
    modelOptions,
    currentTrack,
    step,
    isCloning,
    cloningStepText,
    sourceAudio,
    sourceAudioError,
    isReadingAudio,
    isAuthorized,
    hasAuthError,
    label,
    gender,
    ageGroup,
    hasLabelError,
    model,
    needNoiseReduction,
    needVolumeNormalization,
    aigcWatermark,
    previewText,
    previewCharCount,
    isEditingPreview,
    isRegeneratingPreview,
    promptAudio,
    promptAudioError,
    promptText,
    remoteVoiceId,
    previewPaths,
    advancedSummary,
    isSubmitting,
    isTrialHelpOpen,
    isSourcePlaying,
    isDemoPlaying,
    handleSelectSourceFile,
    handleRecordedAudio,
    handleLoadSampleAudio,
    handleClearSourceAudio,
    handleTogglePlaySource,
    handleNextStep,
    handlePreviousStep,
    handleSelectPromptFile,
    handleClearPromptAudio,
    handleApplyPreviewTemplate,
    handleRegeneratePreview,
    handleTogglePlayDemo,
    handleSaveVoice,
    handleCancel,
  };
};
