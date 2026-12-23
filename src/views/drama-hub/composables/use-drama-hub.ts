import { getEpisodeTrack, resumeEpisode, workTimestamp } from '@/utils';
import { useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';

/**
 * 按关键词筛选剧目，并管理列表预览。
 */
export const useDramaHub = () => {
  const appStore = useAppStore();
  const { dramas, lastEditedUnit, lastEdit } = storeToRefs(appStore);
  const router = useRouter();
  const player = useAudioPlayer();
  const isPreviewEmpty = ref(false);
  const isEmpty = computed(() => isPreviewEmpty.value || !dramas.value.length);
  const keyword = ref('');

  const rows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    return dramas.value
      .filter(
        (drama) =>
          !query ||
          [drama.title, drama.description, ...drama.episodes.map((ep) => ep.title)].some((text) =>
            text.toLowerCase().includes(query)
          )
      )
      .map((drama) => {
        const episode = resumeEpisode(drama, lastEditedUnit.value[drama.id]);
        const track = episode && getEpisodeTrack(drama, episode);
        return { drama, episode, track, detail: { name: 'drama-detail', params: { dramaId: drama.id } } };
      })
      .sort(
        (a, b) =>
          workTimestamp(b.drama, lastEdit.value) - workTimestamp(a.drama, lastEdit.value) ||
          a.drama.id.localeCompare(b.drama.id)
      );
  });

  const handleResetFilters = () => {
    keyword.value = '';
  };

  const handleCreateDrama = () => router.push({ name: 'drama-create' });

  return { dramas, player, isPreviewEmpty, isEmpty, keyword, rows, handleResetFilters, handleCreateDrama };
};
