import { getEpisodeTrack, resumeEpisode, workTimestamp } from '@/utils';
import { toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';

/**
 * 按来源与关键词筛选剧目，并管理列表预览。
 */
export const useDramaHub = () => {
  const appStore = useAppStore();
  const { dramas, lastEditedUnit, lastEdit } = storeToRefs(appStore);
  const router = useRouter();
  const player = useAudioPlayer();
  const isPreviewEmpty = ref(false);
  const isEmpty = computed(() => isPreviewEmpty.value || !dramas.value.length);
  const sources = [
    { value: 'all', label: '全部来源' },
    { value: 'original', label: '灵感原创' },
    { value: 'manual', label: '自带原稿' },
  ];
  const source = ref('all');
  const keyword = ref('');

  const rows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    return dramas.value
      .filter(
        (drama) => source.value === 'all' || (drama.sourceType === 'manual' ? 'manual' : 'original') === source.value
      )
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
    source.value = 'all';
  };

  const showingCreate = ref(false);
  const choices = useTemplateRef<HTMLDivElement>('choices');
  let createTrigger: HTMLElement | null = null;

  const handleCreateDrama = (event: MouseEvent) => {
    createTrigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
    showingCreate.value = true;
  };

  const keepCreateFocus = (event: KeyboardEvent) => {
    const dialog = event.currentTarget;
    if (!(dialog instanceof HTMLElement)) return;
    const buttons = dialog.querySelectorAll('button');
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  const restoreCreateFocus = () => {
    createTrigger?.focus({ preventScroll: true });
    createTrigger = null;
  };

  const chooseSource = (from: 'idea' | 'import') => {
    if (from === 'idea') return toast.info('暂未规划');
    void router.push({ name: 'drama-create', query: { from } });
  };

  return {
    dramas,
    showingCreate,
    choices,
    keepCreateFocus,
    restoreCreateFocus,
    chooseSource,
    player,
    isPreviewEmpty,
    isEmpty,
    sources,
    source,
    keyword,
    rows,
    handleResetFilters,
    handleCreateDrama,
  };
};
