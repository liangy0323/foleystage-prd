import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { AudioPlayerTrack, VoiceActorOption, VoiceCloneActivationStatus } from '@/types';
import { formatCloneStatusLabel, projectAvatar } from '@/utils';

export type VoiceStudioTab = 'design' | 'preset' | 'clone';

/**
 * PRD 2.0 第 6 章音色设计工坊状态引擎：
 * 统一三 Tab：我的音色（voice_design）/ 内置声音（MiniMax /v1/get_voice）/ 音色克隆（voice_clone）
 */
export const useVoiceCloneList = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { voiceActors } = storeToRefs(appStore);
  const {
    getVoiceBindings,
    recloneVoice,
    redesignVoice,
    deleteDesignedVoice,
    restoreSampleClonedVoices,
    restoreSampleDesignedVoices,
  } = appStore;
  const player = useAudioPlayer();

  const activeTab = ref<VoiceStudioTab>('design');
  const isPreviewEmpty = ref(false);
  const statusFilter = ref<'all' | VoiceCloneActivationStatus>('all');
  const genderFilter = ref<'all' | 'male' | 'female' | 'neutral'>('all');
  const onlyChineseNaturalPreset = ref(true);
  const keyword = ref('');

  const editingVoiceId = ref('');
  const isDetailOpen = ref(false);
  const isTrialHelpOpen = ref(false);
  const isDesignDialogOpen = ref(false);

  const statusOptions = [
    { value: 'all', label: '全部状态' },
    { value: 'activated', label: '长期保留' },
    { value: 'draft_trial', label: '试听中' },
    { value: 'expired', label: '已过期' },
  ];

  const genderOptions = [
    { value: 'all', label: '全部声线' },
    { value: 'male', label: '男声' },
    { value: 'female', label: '女声' },
    { value: 'neutral', label: '中性' },
  ];

  const designedVoices = computed(() => voiceActors.value.filter((voice) => voice.source === 'design'));
  const presetVoices = computed(() => voiceActors.value.filter((voice) => voice.source === 'preset'));
  const clonedVoices = computed(() => voiceActors.value.filter((voice) => voice.source === 'clone'));

  const tabOptions = computed<ReadonlyArray<{ value: VoiceStudioTab; label: string; count: number }>>(() => [
    { value: 'design', label: '我的音色', count: designedVoices.value.length },
    { value: 'preset', label: '内置声音', count: presetVoices.value.length },
    { value: 'clone', label: '音色克隆', count: clonedVoices.value.length },
  ]);

  const personalVoiceCount = computed(() => designedVoices.value.length + clonedVoices.value.length);

  const isEmpty = computed(() => {
    if (isPreviewEmpty.value) return true;
    if (activeTab.value === 'design') return designedVoices.value.length === 0;
    if (activeTab.value === 'clone') return clonedVoices.value.length === 0;
    return presetVoices.value.length === 0;
  });

  const editingVoice = computed(() =>
    editingVoiceId.value ? clonedVoices.value.find((voice) => voice.id === editingVoiceId.value) : undefined
  );

  const buildPreviewTrack = (voice: VoiceActorOption): AudioPlayerTrack | undefined => {
    if (voice.source === 'design') {
      const meta = voice.designMeta;
      if (!meta || meta.activationStatus === 'expired') return undefined;
      return {
        id: voice.id,
        title: voice.label,
        subtitle: `文生设计 · ${meta.prompt.slice(0, 36)}`,
        badge: meta.activationStatus === 'activated' ? '我的音色' : '试听 trial_audio',
        coverUrl: meta.coverUrl || projectAvatar(voice.id),
        duration: meta.previewDurationSec || 10,
        audioUrl: meta.previewAudioUrl,
      };
    }

    if (voice.source === 'clone') {
      const meta = voice.cloneMeta;
      if (!meta || meta.activationStatus === 'expired') return undefined;
      return {
        id: voice.id,
        title: voice.label,
        subtitle: `${meta.model} · ${voice.style}`,
        badge: meta.activationStatus === 'activated' ? '音色克隆' : '试听中克隆',
        coverUrl: meta.coverUrl || projectAvatar(voice.id),
        duration: meta.previewDurationSec || 10,
        audioUrl: meta.previewAudioUrl,
      };
    }

    return {
      id: voice.id,
      title: voice.label,
      subtitle: `MiniMax 系统音色 · ${voice.style}`,
      badge: '内置声音',
      coverUrl: projectAvatar(voice.id),
      duration: 10,
    };
  };

  // Tab 1：我的音色（voice_design）行数据
  const designRows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    const now = Date.now();
    return designedVoices.value
      .filter((voice) => {
        const status = voice.designMeta?.activationStatus ?? 'activated';
        if (statusFilter.value !== 'all' && status !== statusFilter.value) return false;
        if (genderFilter.value !== 'all' && voice.gender !== genderFilter.value) return false;
        if (!query) return true;
        return [
          voice.label,
          voice.style,
          voice.designMeta?.prompt ?? '',
          voice.designMeta?.remoteVoiceId ?? '',
          voice.designMeta?.linkedNovelTitle ?? '',
          voice.designMeta?.linkedCharacterName ?? '',
        ].some((text) => text.toLowerCase().includes(query));
      })
      .map((voice) => {
        const meta = voice.designMeta;
        const status: VoiceCloneActivationStatus = meta?.activationStatus ?? 'activated';
        const bindings = getVoiceBindings(voice.id);
        return {
          voice,
          meta,
          status,
          statusLabel: formatCloneStatusLabel(status, meta?.expiresAtMs, now),
          bindingCount: bindings.length,
          track: buildPreviewTrack(voice),
        };
      });
  });

  // Tab 2：内置声音（MiniMax 300+ 系统音色，默认优先展示中文自然演播声线）
  const presetRows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    return presetVoices.value
      .filter((voice) => {
        if (onlyChineseNaturalPreset.value) {
          if (voice.language === 'en' || voice.voiceCategory === 'broadcast') return false;
        }
        if (genderFilter.value !== 'all' && voice.gender !== genderFilter.value) return false;
        if (!query) return true;
        return [voice.label, voice.style, voice.remoteVoiceId ?? ''].some((text) => text.toLowerCase().includes(query));
      })
      .map((voice) => ({
        voice,
        track: buildPreviewTrack(voice),
      }));
  });

  const hiddenPresetCount = computed(
    () => presetVoices.value.filter((v) => v.language === 'en' || v.voiceCategory === 'broadcast').length
  );

  // Tab 3：音色克隆（沿用现有完整逻辑）
  const rows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    const now = Date.now();
    return clonedVoices.value
      .filter((voice) => {
        const status = voice.cloneMeta?.activationStatus ?? 'activated';
        if (statusFilter.value !== 'all' && status !== statusFilter.value) return false;
        if (genderFilter.value !== 'all' && voice.gender !== genderFilter.value) return false;
        if (!query) return true;
        return [
          voice.label,
          voice.style,
          voice.cloneMeta?.remoteVoiceId ?? '',
          voice.cloneMeta?.sourceAudioName ?? '',
        ].some((text) => text.toLowerCase().includes(query));
      })
      .map((voice) => {
        const meta = voice.cloneMeta;
        const status: VoiceCloneActivationStatus = meta?.activationStatus ?? 'activated';
        const bindings = getVoiceBindings(voice.id);
        const dramaIds = new Set(bindings.map((item) => item.dramaId));
        return {
          voice,
          meta,
          status,
          statusLabel: formatCloneStatusLabel(status, meta?.expiresAtMs, now),
          bindings,
          boundDramaCount: dramaIds.size,
          track: buildPreviewTrack(voice),
        };
      });
  });

  const handleResetFilters = (): void => {
    keyword.value = '';
    statusFilter.value = 'all';
    genderFilter.value = 'all';
    onlyChineseNaturalPreset.value = false;
  };

  const handleRestoreVoices = (): void => {
    if (activeTab.value === 'design' && !designedVoices.value.length) restoreSampleDesignedVoices();
    if (activeTab.value === 'clone' && !clonedVoices.value.length) restoreSampleClonedVoices();
    keyword.value = '';
    statusFilter.value = 'all';
    genderFilter.value = 'all';
    isPreviewEmpty.value = false;
  };

  const handleOpenDesignDialog = (): void => {
    activeTab.value = 'design';
    isDesignDialogOpen.value = true;
  };

  const handleCreateVoice = (): void => {
    void router.push({ name: 'voice-clone-create' });
  };

  const handleOpenDetail = (voice: VoiceActorOption): void => {
    editingVoiceId.value = voice.id;
    isDetailOpen.value = true;
  };

  const handleOpenTrialHelp = (): void => {
    isTrialHelpOpen.value = true;
  };

  const handleRedesignVoice = async (voice: VoiceActorOption): Promise<void> => {
    const confirmed = await confirmDialog({
      title: '使用本地 Prompt 重新生成音色',
      message: `将基于本地永久留存的声学人设描述重新调用 MiniMax voice_design，生成新的 Voice ID 并恢复 7 天试听保留期。`,
      type: 'info',
      confirmText: '立即重新生成',
    });
    if (!confirmed) return;
    const updated = redesignVoice(voice.id);
    if (updated?.designMeta) {
      toast.success(`已重新生成「${updated.label}」（${updated.designMeta.remoteVoiceId}）`);
    }
  };

  const handleDeleteDesignedVoice = async (voice: VoiceActorOption): Promise<void> => {
    const bindings = getVoiceBindings(voice.id);
    const hint =
      bindings.length > 0
        ? `当前正被 ${bindings.map((b) => `《${b.dramaTitle}》·${b.characterName}`).join('、')} 绑定，删除后将自动解除绑定。`
        : '当前尚未绑定任何作品角色。';
    const confirmed = await confirmDialog({
      title: '删除设计音色',
      message: `确定删除「${voice.label}」吗？${hint}`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    if (player.isTrackActive(voice.id)) player.closePlayer();
    deleteDesignedVoice(voice.id);
    toast.success(`已删除设计音色「${voice.label}」`);
  };

  const handleRecloneVoice = async (voice: VoiceActorOption): Promise<void> => {
    const sourceName = voice.cloneMeta?.sourceAudioName || '本地参考干声';
    const confirmed = await confirmDialog({
      title: '使用本地干声重新复刻',
      message: `将基于本地留存的「${sourceName}」重新调用 MiniMax 快速复刻并生成新的 Voice ID，恢复 7 天临时试听有效期。`,
      type: 'info',
      confirmText: '立即重新复刻',
    });
    if (!confirmed) return;
    const updated = recloneVoice(voice.id);
    if (updated?.cloneMeta) {
      toast.success(`已重新复刻「${updated.label}」，新标识：${updated.cloneMeta.remoteVoiceId}`);
    }
  };

  // 支持从工作台「音色设计」卡片携带 ?action=design 直达弹窗，或 ?tab=clone 定位页签
  watch(
    () => [route.query.action, route.query.tab],
    ([action, tab]) => {
      if (tab === 'design' || tab === 'preset' || tab === 'clone') {
        activeTab.value = tab;
      }
      if (action === 'design') {
        activeTab.value = 'design';
        isDesignDialogOpen.value = true;
        void router.replace({ query: { ...route.query, action: undefined } });
      }
    },
    { immediate: true }
  );

  return {
    activeTab,
    tabOptions,
    personalVoiceCount,
    designedVoices,
    presetVoices,
    clonedVoices,
    player,
    isPreviewEmpty,
    isEmpty,
    statusOptions,
    statusFilter,
    genderOptions,
    genderFilter,
    onlyChineseNaturalPreset,
    hiddenPresetCount,
    keyword,
    designRows,
    presetRows,
    rows,
    editingVoice,
    isDetailOpen,
    isTrialHelpOpen,
    isDesignDialogOpen,
    handleResetFilters,
    handleRestoreVoices,
    handleOpenDesignDialog,
    handleCreateVoice,
    handleOpenDetail,
    handleOpenTrialHelp,
    handleRedesignVoice,
    handleDeleteDesignedVoice,
    handleRecloneVoice,
  };
};
