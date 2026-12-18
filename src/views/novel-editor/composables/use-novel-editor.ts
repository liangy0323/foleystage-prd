import { useAppStore } from '@/stores';

/**
 * 按路由选择章节并将标题与正文变更同步到作品。
 */
export const useNovelEditor = () => {
  const route = useRoute();
  const appStore = useAppStore();
  const { getNovelById, addNovelChapter, updateNovelChapter } = appStore;

  const novelId = computed(() => String(route.params.novelId ?? ''));
  const novel = computed(() => getNovelById(novelId.value));
  const activeChapterId = ref('');

  watch(
    [novel, () => route.query.chapter],
    ([project, chapterId]) => {
      const chapters = project?.chapters ?? [];
      activeChapterId.value = chapters.find((ch) => ch.id === chapterId)?.id ?? chapters[0]?.id ?? '';
    },
    { immediate: true }
  );

  const activeChapter = computed(() => novel.value?.chapters.find((item) => item.id === activeChapterId.value));

  const handleAddChapter = (): void => {
    if (!novel.value) return;
    const created = addNovelChapter(novel.value.id);
    if (created) activeChapterId.value = created.id;
  };

  const handleTitleInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      title: (event.target as HTMLInputElement).value,
    });
  };

  const handleContentInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      content: (event.target as HTMLTextAreaElement).value,
    });
  };

  return { novel, activeChapterId, activeChapter, handleAddChapter, handleTitleInput, handleContentInput };
};
