import {
  countNovelChars,
  formatChapterHeading,
  formatNovelExportText,
  formatNovelWordCount,
} from '@/engine/novel-quality';
import { toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { NovelProject, SelectOption, SelectValue } from '@/types';

/**
 * 触发浏览器本地文件下载（用于导出小说 TXT / Markdown 及创作记录摘要）
 */
export const downloadTextFile = (fileName: string, content: string): void => {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * 管理本地原创小说列表页的检索、题材筛选、旧链接兼容跳转与行视图组装
 */
export const useNovelList = () => {
  const router = useRouter();
  const route = useRoute();
  const appStore = useAppStore();
  const { novels, lastEdit } = storeToRefs(appStore);
  const { deleteNovel, restoreSampleNovels } = appStore;

  const isPreviewEmpty = ref(false);
  const keyword = ref('');
  const genreFilter = ref<SelectValue>('all');

  // 兼容旧链接 /novels?create=original，直接重定向至新建原创小说向导。
  watch(
    () => route.query.create,
    (createFlag) => {
      if (createFlag === 'original') {
        void router.replace({ name: 'novel-create' });
      }
    },
    { immediate: true }
  );

  const ideatingNovels = computed(() =>
    [...novels.value]
      .filter((novel) => novel.stage === 'ideating')
      .sort((a, b) => (lastEdit.value[b.id] ?? 0) - (lastEdit.value[a.id] ?? 0))
  );

  const writingNovels = computed(() => novels.value.filter((novel) => novel.stage !== 'ideating'));

  const isEmpty = computed(() => isPreviewEmpty.value || novels.value.length === 0);

  const ideatingRows = computed(() =>
    ideatingNovels.value.map((novel) => ({
      novel,
      summary: novel.premise?.trim() || novel.theme?.trim() || '灵感构思草稿，点击继续与 AI 共创 book.md',
      metaLabel: `${novel.characters.length} 角色 · ${novel.updatedAt}`,
      resumeRoute: {
        name: 'novel-create',
        query: { draftId: novel.id },
      },
    }))
  );

  const genreOptions = computed<SelectOption[]>(() => {
    const unique = new Set<string>(['武侠悬疑', '古风悬疑', '都市奇谈', '科幻短篇']);
    for (const novel of writingNovels.value) {
      if (novel.genre.trim()) unique.add(novel.genre.trim());
    }
    return [{ value: 'all', label: '全部题材' }, ...[...unique].map((genre) => ({ value: genre, label: genre }))];
  });

  const rows = computed(() => {
    const query = keyword.value.trim().toLowerCase();
    const activeGenre = typeof genreFilter.value === 'string' ? genreFilter.value : 'all';

    return [...writingNovels.value]
      .sort((a, b) => (lastEdit.value[b.id] ?? 0) - (lastEdit.value[a.id] ?? 0))
      .filter((novel) => {
        if (activeGenre !== 'all' && novel.genre !== activeGenre) return false;
        if (!query) return true;
        return [
          novel.title,
          novel.genre,
          novel.theme ?? '',
          novel.premise ?? '',
          ...novel.chapters.map((chapter) => chapter.title),
        ].some((text) => text.toLowerCase().includes(query));
      })
      .map((novel) => {
        const totalWords = novel.chapters.reduce((sum, chapter) => sum + countNovelChars(chapter.content), 0);
        const writtenCount = novel.chapters.filter((chapter) => chapter.content.trim().length > 0).length;
        const finalCount = novel.chapters.filter((chapter) => chapter.status === 'final').length;
        const latestChapter = novel.chapters.at(-1);
        return {
          novel,
          totalWords,
          wordCountLabel: formatNovelWordCount(totalWords),
          writtenCount,
          finalCount,
          latestChapter,
          latestChapterHeading: latestChapter ? formatChapterHeading(latestChapter.index, latestChapter.title) : '',
          detailRoute: {
            name: 'novel-detail',
            params: { novelId: novel.id },
          },
          editorRoute: {
            name: 'novel-editor',
            params: { novelId: novel.id },
          },
        };
      });
  });

  const handleDeleteIdeating = (novel: NovelProject): void => {
    deleteNovel(novel.id);
    toast.success(`已删除构思草稿《${novel.title}》`);
  };

  const handleResetFilters = (): void => {
    keyword.value = '';
    genreFilter.value = 'all';
  };

  const handleRestoreNovels = (): void => {
    if (novels.value.length === 0) restoreSampleNovels();
    handleResetFilters();
    isPreviewEmpty.value = false;
  };

  const handleCreateNovel = (): void => {
    void router.push({ name: 'novel-create' });
  };

  const handleExportNovel = (novel: NovelProject, format: 'txt' | 'md'): void => {
    const safeName = novel.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    const content = formatNovelExportText(novel, format, true);
    downloadTextFile(`${safeName}.${format}`, content);
    toast.success(`已导出《${novel.title}》.${format}（含创作记录摘要）`);
  };

  return {
    novels,
    writingNovels,
    ideatingRows,
    isPreviewEmpty,
    isEmpty,
    keyword,
    genreFilter,
    genreOptions,
    rows,
    handleResetFilters,
    handleRestoreNovels,
    handleCreateNovel,
    handleDeleteIdeating,
    handleExportNovel,
  };
};
