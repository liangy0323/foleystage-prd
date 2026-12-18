import { ROLE_COLORS } from '@/constants';
import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { DramaCharacterDraft, DramaEpisode, SelectOption, VoiceActorOption } from '@/types';

/**
 * 管理剧目详情中的单集和角色编辑。
 */
export const useDramaDetail = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const {
    getDramaById,
    getVoiceActorById,
    rebuildEpisodeFromChapter,
    deleteEpisode,
    updateDramaCharacters,
    updateDramaBible,
  } = appStore;
  const { playTrack, isTrackPlaying } = useAudioPlayer();

  const roleTypeOptions: readonly SelectOption[] = [
    { value: 'narrator', label: '旁白' },
    { value: 'lead', label: '主角' },
    { value: 'supporting', label: '配角' },
  ];

  const genderOptions: readonly SelectOption[] = [
    { value: 'male', label: '男' },
    { value: 'female', label: '女' },
    { value: 'neutral', label: '中性' },
  ];

  const ageGroupOptions: readonly SelectOption[] = [
    { value: 'youth', label: '少年' },
    { value: 'young', label: '青年' },
    { value: 'middle', label: '中年' },
    { value: 'elder', label: '老年' },
  ];

  const dramaId = computed(() => String(route.params.dramaId ?? ''));
  const drama = computed(() => getDramaById(dramaId.value));

  const pageMeta = computed(() => {
    const project = drama.value;
    if (!project) return undefined;
    const source = project.sourceType === 'novel' ? '关联本地小说' : '自带文案';
    return `${source} · ${project.episodes.length} 章节`;
  });

  const activeTab = ref<'episodes' | 'cast' | 'bible'>('episodes');
  const isCreateEpisodeOpen = ref(false);
  const isVoicePickerOpen = ref(false);
  const editingCharacterId = ref('');

  const castDrafts = ref<DramaCharacterDraft[]>([]);
  const bibleDraft = ref('');

  const tabOptions = computed(
    () =>
      [
        { value: 'episodes', label: `章节列表 (${drama.value?.episodes.length ?? 0})` },
        { value: 'cast', label: `角色与配音 (${drama.value?.characters.length ?? 0})` },
        { value: 'bible', label: '作品档案' },
      ] as const
  );

  const dramaSummary = computed(() => {
    if (!drama.value) return '';
    if (drama.value.description.trim()) return drama.value.description.trim();
    const firstLine = drama.value.worldBible
      .split('\n')
      .map((line) => line.replace(/^#+\s*/, '').trim())
      .find((line) => line.length > 0 && !line.startsWith('《'));
    return firstLine || '暂无作品简介，可在「作品档案」中补充立意与背景说明。';
  });

  const isBibleDirty = computed(() => Boolean(drama.value && bibleDraft.value !== drama.value.worldBible));

  const editingCharacter = computed(() => castDrafts.value.find((item) => item.id === editingCharacterId.value));

  const syncDraftsFromStore = (): void => {
    if (!drama.value) {
      castDrafts.value = [];
      bibleDraft.value = '';
      return;
    }
    castDrafts.value = drama.value.characters.map((ch) => ({
      id: ch.id,
      name: ch.name,
      roleType: ch.roleType,
      gender: ch.gender,
      ageGroup: ch.ageGroup,
      color: ch.color,
      persona: ch.persona,
      voiceId: ch.voiceId,
    }));
    bibleDraft.value = drama.value.worldBible;
  };

  watch(dramaId, syncDraftsFromStore, { immediate: true });

  const formatEpisodeStatus = (status: DramaEpisode['status']): string => {
    if (status === 'ready') return '已就绪';
    if (status === 'reviewing') return '制作中';
    return '草稿';
  };

  const getBoundVoice = (voiceId: string): VoiceActorOption | undefined =>
    voiceId ? getVoiceActorById(voiceId) : undefined;

  const isCharacterVoicePlaying = (char: DramaCharacterDraft): boolean =>
    Boolean(char.voiceId && isTrackPlaying(char.voiceId));

  const handleOpenEpisode = (episodeId: string): void => {
    if (!drama.value) return;
    void router.push({
      name: 'episode',
      params: { dramaId: drama.value.id, episodeId },
    });
  };

  const handleResyncChapter = async (episodeId: string, chapterId: string, title: string): Promise<void> => {
    if (!drama.value) return;
    const currentDrama = drama.value;
    const confirmed = await confirmDialog({
      title: '重拉最新小说章节',
      message: `确定从关联小说重新拉取最新正文覆盖「${title}」的当前文案快照吗？`,
      type: 'warning',
      confirmText: '重新拉取',
    });
    if (!confirmed || drama.value !== currentDrama || !currentDrama.episodes.some((item) => item.id === episodeId))
      return;
    rebuildEpisodeFromChapter(drama.value.id, episodeId, chapterId);
    toast.success(`已重新同步「${title}」的正文快照`);
  };

  const handleDeleteEpisode = async (episodeId: string, title: string): Promise<void> => {
    if (!drama.value) return;
    const currentDrama = drama.value;
    const confirmed = await confirmDialog({
      title: '删除章节',
      message: `确定删除章节「${title}」吗？该章节下的台词与试听草稿将一并移除。`,
      type: 'danger',
      confirmText: '删除',
    });
    if (!confirmed || drama.value !== currentDrama || !currentDrama.episodes.some((item) => item.id === episodeId))
      return;
    deleteEpisode(drama.value.id, episodeId);
    toast.success(`已删除「${title}」`);
  };

  const handlePersistCast = (): void => {
    if (!drama.value) return;
    updateDramaCharacters(drama.value.id, castDrafts.value);
  };

  const handleAddCharacterRow = (): void => {
    const nextIndex = castDrafts.value.length;
    castDrafts.value.push({
      id: `dc-${Date.now()}-${nextIndex}`,
      name: `新角色 ${nextIndex + 1}`,
      roleType: 'supporting',
      gender: 'male',
      ageGroup: 'young',
      color: ROLE_COLORS[nextIndex % ROLE_COLORS.length],
      persona: '',
      voiceId: '',
    });
    handlePersistCast();
  };

  const handleRemoveCharacterRow = (id: string): void => {
    castDrafts.value = castDrafts.value.filter((item) => item.id !== id);
    handlePersistCast();
  };

  const handleOpenVoicePicker = (char: DramaCharacterDraft): void => {
    editingCharacterId.value = char.id;
    isVoicePickerOpen.value = true;
  };

  const handleVoiceSelected = (voice: VoiceActorOption): void => {
    const target = castDrafts.value.find((item) => item.id === editingCharacterId.value);
    if (!target) return;
    target.voiceId = voice.id;
    handlePersistCast();
    toast.success(`已为「${target.name || '角色'}」绑定配音：${voice.label}`);
  };

  const handlePreviewVoice = (char: DramaCharacterDraft): void => {
    const voice = getBoundVoice(char.voiceId);
    if (!voice) return;
    playTrack({
      id: voice.id,
      title: voice.label,
      subtitle: `${voice.provider} · ${voice.style}`,
      badge: voice.source === 'clone' ? '本地克隆' : '预置声库',
      duration: 12,
    });
  };

  const handleSaveBible = (): void => {
    if (!drama.value) return;
    updateDramaBible(drama.value.id, bibleDraft.value);
    toast.success('作品档案已保存');
  };

  return {
    router,
    roleTypeOptions,
    genderOptions,
    ageGroupOptions,
    drama,
    pageMeta,
    activeTab,
    isCreateEpisodeOpen,
    isVoicePickerOpen,
    castDrafts,
    bibleDraft,
    tabOptions,
    dramaSummary,
    isBibleDirty,
    editingCharacter,
    formatEpisodeStatus,
    getBoundVoice,
    isCharacterVoicePlaying,
    handleOpenEpisode,
    handleResyncChapter,
    handleDeleteEpisode,
    handlePersistCast,
    handleAddCharacterRow,
    handleRemoveCharacterRow,
    handleOpenVoicePicker,
    handleVoiceSelected,
    handlePreviewVoice,
    handleSaveBible,
  };
};
