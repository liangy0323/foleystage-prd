import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { AudioPlayerTrack, VoiceActorOption, VoiceCloneActivationStatus } from '@/types';
import { formatCloneStatusLabel, projectAvatar } from '@/utils';

/**
 * 管理音色克隆列表页的筛选、7 天留存规则说明、重新复刻与试听状态
 */
export const useVoiceCloneList = () => {
  const appStore = useAppStore();
  const { voiceActors } = storeToRefs(appStore);
  const { getVoiceBindings, recloneVoice, restoreSampleClonedVoices } = appStore;
  const router = useRouter();
  const player = useAudioPlayer();

  const isPreviewEmpty = ref(false);
  const statusFilter = ref<'all' | VoiceCloneActivationStatus>('all');
  const genderFilter = ref<'all' | 'male' | 'female' | 'neutral'>('all');
  const keyword = ref('');
  const editingVoiceId = ref('');
  const isDetailOpen = ref(false);
  const isTrialHelpOpen = ref(false);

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

  const clonedVoices = computed(() => voiceActors.value.filter((voice) => voice.source === 'clone'));
  const isEmpty = computed(() => isPreviewEmpty.value || clonedVoices.value.length === 0);

  const editingVoice = computed(() =>
    editingVoiceId.value ? clonedVoices.value.find((voice) => voice.id === editingVoiceId.value) : undefined
  );

  const buildPreviewTrack = (voice: VoiceActorOption): AudioPlayerTrack | undefined => {
    const meta = voice.cloneMeta;
    if (!meta || meta.activationStatus === 'expired') return undefined;
    return {
      id: voice.id,
      title: voice.label,
      subtitle: `${meta.model} · ${voice.style}`,
      badge: meta.activationStatus === 'activated' ? '个人克隆' : '试听中克隆',
      coverUrl: meta.coverUrl || projectAvatar(voice.id),
      duration: meta.previewDurationSec || 10,
      audioUrl: meta.previewAudioUrl,
    };
  };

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
  };

  const handleRestoreVoices = (): void => {
    if (!clonedVoices.value.length) restoreSampleClonedVoices();
    handleResetFilters();
    isPreviewEmpty.value = false;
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

  return {
    clonedVoices,
    player,
    isPreviewEmpty,
    isEmpty,
    statusOptions,
    statusFilter,
    genderOptions,
    genderFilter,
    keyword,
    rows,
    editingVoice,
    isDetailOpen,
    isTrialHelpOpen,
    handleResetFilters,
    handleRestoreVoices,
    handleCreateVoice,
    handleOpenDetail,
    handleOpenTrialHelp,
    handleRecloneVoice,
  };
};
