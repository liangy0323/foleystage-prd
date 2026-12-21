import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { BGM_MOODS, SFX_CATEGORIES, useAssetsStore } from '@/stores';
import type { AssetLibraryTab, AssetSourceKind, BgmAssetItem, SelectOption, SfxAssetItem } from '@/types';

/**
 * 管理「素材」工坊的音效 / 背景音乐双 Tab 筛选、试听与本地导入交互
 */
export const useAssetLibrary = () => {
  const assetsStore = useAssetsStore();
  const player = useAudioPlayer();

  const activeTab = ref<AssetLibraryTab>('sfx');
  const keyword = ref('');
  const selectedSfxCategory = ref<string>('all');
  const selectedBgmMood = ref<string>('all');
  const sourceFilter = ref<'all' | AssetSourceKind>('all');
  const loopFilter = ref<'all' | 'loop' | 'oneshot'>('all');
  const isImportDialogOpen = ref(false);

  const tabOptions = computed(() => [
    { value: 'sfx' as const, label: '音效', count: assetsStore.sfxItems.length },
    { value: 'bgm' as const, label: '背景音乐', count: assetsStore.bgmItems.length },
  ]);

  const sourceOptions: readonly SelectOption[] = [
    { value: 'all', label: '全部来源' },
    { value: 'builtin', label: '内置基础包' },
    { value: 'local', label: '本地导入' },
  ];

  const loopOptions: readonly SelectOption[] = [
    { value: 'all', label: '全部模式' },
    { value: 'loop', label: '循环音效' },
    { value: 'oneshot', label: '单次音效' },
  ];

  const sfxCategoryChips = computed(() => [
    { value: 'all', label: '全部', count: assetsStore.sfxItems.length },
    ...SFX_CATEGORIES.map((category) => ({
      value: category,
      label: category,
      count: assetsStore.sfxItems.filter((item) => item.category === category).length,
    })),
  ]);

  const bgmMoodChips = computed(() => [
    { value: 'all', label: '全部情绪', count: assetsStore.bgmItems.length },
    ...BGM_MOODS.map((mood) => ({
      value: mood,
      label: mood,
      count: assetsStore.bgmItems.filter((item) => item.mood === mood).length,
    })),
  ]);

  const filteredSfx = computed(() => {
    const q = keyword.value.trim().toLowerCase();
    return assetsStore.sfxItems.filter((item) => {
      if (selectedSfxCategory.value !== 'all' && item.category !== selectedSfxCategory.value) return false;
      if (sourceFilter.value !== 'all' && item.source !== sourceFilter.value) return false;
      if (loopFilter.value === 'loop' && !item.loop) return false;
      if (loopFilter.value === 'oneshot' && item.loop) return false;
      if (!q) return true;
      return [item.name, item.category, item.object, item.action, item.fileName, ...item.keywords]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  });

  const filteredBgm = computed(() => {
    const q = keyword.value.trim().toLowerCase();
    return assetsStore.bgmItems.filter((item) => {
      if (selectedBgmMood.value !== 'all' && item.mood !== selectedBgmMood.value) return false;
      if (sourceFilter.value !== 'all' && item.source !== sourceFilter.value) return false;
      if (!q) return true;
      return [item.name, item.mood, item.sceneHint, item.fileName, ...item.keywords]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  });

  const isSfxPlaying = (item: SfxAssetItem): boolean => player.isTrackPlaying(`asset-sfx-${item.id}`);
  const isBgmPlaying = (item: BgmAssetItem): boolean => player.isTrackPlaying(`asset-bgm-${item.id}`);

  const handlePlaySfx = (item: SfxAssetItem): void => {
    player.playTrack(assetsStore.toSfxPlayerTrack(item));
  };

  const handlePlayBgm = (item: BgmAssetItem): void => {
    player.playTrack(assetsStore.toBgmPlayerTrack(item));
  };

  const handleDeleteSfx = async (item: SfxAssetItem): Promise<void> => {
    if (item.source !== 'local') return;
    const confirmed = await confirmDialog({
      title: '删除本地音效',
      message: `确定从本地素材库移除「${item.name}」吗？移除后不可恢复，已有剧本引用会标为待补素材。`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    if (isSfxPlaying(item)) player.closePlayer();
    assetsStore.deleteSfxAsset(item.id);
    toast.success(`已删除本地音效「${item.name}」`);
  };

  const handleDeleteBgm = async (item: BgmAssetItem): Promise<void> => {
    if (item.source !== 'local') return;
    const confirmed = await confirmDialog({
      title: '删除本地背景音乐',
      message: `确定从本地素材库移除「${item.name}」吗？`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    if (isBgmPlaying(item)) player.closePlayer();
    assetsStore.deleteBgmAsset(item.id);
    toast.success(`已删除本地配乐「${item.name}」`);
  };

  const handleResetFilters = (): void => {
    keyword.value = '';
    selectedSfxCategory.value = 'all';
    selectedBgmMood.value = 'all';
    sourceFilter.value = 'all';
    loopFilter.value = 'all';
  };

  const formatBgmClock = (sec: number): string => {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  watch(activeTab, () => {
    keyword.value = '';
    sourceFilter.value = 'all';
    loopFilter.value = 'all';
  });

  return {
    assetsStore,
    activeTab,
    keyword,
    selectedSfxCategory,
    selectedBgmMood,
    sourceFilter,
    loopFilter,
    isImportDialogOpen,
    tabOptions,
    sourceOptions,
    loopOptions,
    sfxCategoryChips,
    bgmMoodChips,
    filteredSfx,
    filteredBgm,
    isSfxPlaying,
    isBgmPlaying,
    handlePlaySfx,
    handlePlayBgm,
    handleDeleteSfx,
    handleDeleteBgm,
    handleResetFilters,
    formatBgmClock,
  };
};
