import { projectAvatar } from '@/utils';
import { useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';

/**
 * 按来源与关键词筛选剧目，并管理列表预览。
 */
export const useDramaHub = () => {
  const appStore = useAppStore();
  const { dramas, lastEditedUnit, lastEdit } = storeToRefs(appStore);
  const { restoreSampleProjects } = appStore;
  const router = useRouter();
  const player = useAudioPlayer();
  const isPreviewEmpty = ref(false);
  const isEmpty = computed(() => isPreviewEmpty.value || !dramas.value.length);
  const sources = [
    { value: 'all', label: '全部来源' },
    { value: 'novel', label: '关联小说' },
    { value: 'manual', label: '自带文案' },
  ];
  const source = ref('all');
  const keyword = ref('');

  const rows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    return dramas.value
      .filter((drama) => source.value === 'all' || drama.sourceType === source.value)
      .filter(
        (drama) =>
          !query ||
          [drama.title, drama.description, ...drama.episodes.map((ep) => ep.title)].some((text) =>
            text.toLowerCase().includes(query)
          )
      )
      .map((drama) => {
        const episode = drama.episodes.find((ep) => ep.id === lastEditedUnit.value[drama.id]) ?? drama.episodes.at(-1);
        const duration =
          episode?.durationText.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0) ?? 0;
        const track =
          episode && episode.status !== 'draft' && duration > 0
            ? {
                id: 'drama-preview-' + episode.id,
                title: drama.title,
                subtitle: episode.title,
                badge: '模拟试听',
                coverUrl: drama.coverUrl || projectAvatar(drama.id),
                duration,
              }
            : undefined;
        return { drama, episode, track, detail: { name: 'drama-detail', params: { dramaId: drama.id } } };
      })
      .sort((a, b) => (lastEdit.value[b.drama.id] ?? 0) - (lastEdit.value[a.drama.id] ?? 0));
  });

  const handleResetFilters = () => {
    keyword.value = '';
    source.value = 'all';
  };

  const handleRestoreDramas = () => {
    if (!dramas.value.length) restoreSampleProjects();
    handleResetFilters();
    isPreviewEmpty.value = false;
  };

  const handleCreateDrama = () => router.push({ name: 'drama-create' });

  return {
    dramas,
    player,
    isPreviewEmpty,
    isEmpty,
    sources,
    source,
    keyword,
    rows,
    handleResetFilters,
    handleRestoreDramas,
    handleCreateDrama,
  };
};
