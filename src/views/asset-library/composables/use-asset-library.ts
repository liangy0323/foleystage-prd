import type BasePage from '@/components/base/base-page/index.vue';
import { confirmDialog, toast, useAudioPlayer, useLibraryPages } from '@/composables';
import { BGM_MOODS, SFX_CATEGORIES, useAssetsStore } from '@/stores';
import type { AssetLibraryTab, BgmAssetItem, SfxAssetItem } from '@/types';

type Item = SfxAssetItem | BgmAssetItem;

const sourceOptions = [
  { value: 'all', label: '来源' },
  { value: 'builtin', label: '内置' },
  { value: 'local', label: '本地导入' },
];
const loopOptions = [
  { value: 'all', label: '模式' },
  { value: 'loop', label: '循环' },
  { value: 'once', label: '单次' },
];

const description = (item: Item) => ('sceneHint' in item ? item.sceneHint : '匹配词：' + item.keywords.join(' · '));
const spec = (item: Item) => {
  const seconds = Math.round(item.durationSec);
  const duration =
    'category' in item
      ? item.durationSec.toFixed(1) + 's'
      : [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':');
  return [duration, item.format, item.sizeLabel].join(' · ');
};

export const useAssetLibrary = () => {
  const page = useTemplateRef<InstanceType<typeof BasePage>>('page');
  const assetsStore = useAssetsStore();
  const player = useAudioPlayer();
  const activeTab = ref<AssetLibraryTab>('sfx');
  const isSfx = computed(() => activeTab.value === 'sfx');
  const typeLabel = computed(() => (isSfx.value ? '音效' : '背景音乐'));
  const tabOptions = computed(() => [
    { value: 'sfx' as const, label: '音效', count: assetsStore.sfxItems.length },
    { value: 'bgm' as const, label: '背景音乐', count: assetsStore.bgmItems.length },
  ]);
  const groupOptions = computed(() => [
    { value: 'all', label: isSfx.value ? '分类' : '情绪' },
    ...(isSfx.value ? SFX_CATEGORIES : BGM_MOODS).map((value) => ({ value, label: value })),
  ]);
  const sites = computed(() => [
    {
      name: '爱给网',
      detail: isSfx.value ? '音效素材库' : '背景配乐库',
      url: isSfx.value ? 'https://www.aigei.com/sound/class/' : 'https://www.aigei.com/music/class/',
    },
    { name: '站长素材', detail: '中文音效与配乐', url: 'https://sc.chinaz.com/yinxiao/' },
    {
      name: 'Mixkit',
      detail: isSfx.value ? '海外音效库' : '海外音乐库',
      url: isSfx.value ? 'https://mixkit.co/free-sound-effects/' : 'https://mixkit.co/free-stock-music/',
    },
  ]);
  const guideOpen = ref(false);
  const isImportDialogOpen = ref(false);
  const keyword = ref('');
  const group = ref('all');
  const sourceFilter = ref('all');
  const loopFilter = ref('all');
  const batching = ref(false);
  const hasFilter = computed(
    () => !!keyword.value.trim() || [group, sourceFilter, loopFilter].some((f) => f.value !== 'all')
  );

  const filtered = computed<Item[]>(() => {
    const query = keyword.value.trim().toLowerCase();
    const items: Item[] = isSfx.value ? assetsStore.sfxItems : assetsStore.bgmItems;
    return items.filter((item) => {
      const label = 'category' in item ? item.category : item.mood;
      if (group.value !== 'all' && group.value !== label) return false;
      if (sourceFilter.value !== 'all' && sourceFilter.value !== item.source) return false;
      if (loopFilter.value !== 'all' && (loopFilter.value === 'loop') !== item.loop) return false;
      if (!query) return true;
      return [
        item.name,
        label,
        item.fileName,
        ...item.keywords,
        ...('category' in item ? [item.object, item.action, item.enKeyword] : [item.sceneHint]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  });
  const pages = useLibraryPages(filtered, 50);
  const reset = () => {
    keyword.value = '';
    group.value = sourceFilter.value = loopFilter.value = 'all';
  };
  const exitBatch = () => {
    batching.value = false;
    pages.selectedIds.value.clear();
  };
  const firstPage = () => {
    pages.resetPage();
    page.value?.scrollElement?.scrollTo({ top: 0 });
  };
  const afterImport = () => {
    reset();
    firstPage();
  };
  watch(activeTab, () => {
    exitBatch();
    reset();
  });
  watch([activeTab, keyword, group, sourceFilter, loopFilter], firstPage);

  const trackId = (item: Item) => 'asset-' + ('category' in item ? 'sfx' : 'bgm') + '-' + item.id;
  const playing = (item: Item) => player.isTrackPlaying(trackId(item));
  const play = (item: Item) =>
    player.playTrack('category' in item ? assetsStore.toSfxPlayerTrack(item) : assetsStore.toBgmPlayerTrack(item));
  const remove = async (single?: Item) => {
    const kind = activeTab.value;
    const targets = single ? [single] : pages.selected.value;
    if (!targets.length) return;
    const label = single
      ? '「' + single.name + '」'
      : '选中的 ' + targets.length + (isSfx.value ? ' 条音效' : ' 首背景音乐');
    const confirmed = await confirmDialog({
      type: 'danger',
      title: (single ? '删除' : '批量删除') + typeLabel.value,
      message: '确定从素材库移除' + label + '吗？保留基础包和原始文件。后续制作可能需要重新选择素材。',
      confirmText: '确认删除',
    });
    if (!confirmed || activeTab.value !== kind) return;
    const visible = new Set(single ? pages.rows.value : pages.selected.value);
    if (targets.some((item) => !visible.has(item))) return;
    try {
      await assetsStore.removeAssets(
        kind,
        targets.map((item) => item.id)
      );
      if (targets.some((item) => player.isTrackActive(trackId(item)))) player.closePlayer();
      exitBatch();
      toast.success('已移除' + label);
    } catch {
      toast.error('移除失败，请重试');
    }
  };
  return {
    page,
    assetsStore,
    activeTab,
    typeLabel,
    tabOptions,
    keyword,
    group,
    sourceFilter,
    loopFilter,
    groupOptions,
    sourceOptions,
    loopOptions,
    isImportDialogOpen,
    guideOpen,
    sites,
    hasFilter,
    ...pages,
    batching,
    exitBatch,
    player,
    playing,
    play,
    remove,
    reset,
    description,
    spec,
    afterImport,
  };
};
