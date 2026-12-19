import { renderNovelBookMarkdown, stripChapterIndexPrefix } from '@/engine/novel-quality';
import type { NovelProject, NovelSaveStatus } from '@/types';

export type { NovelSaveStatus } from '@/types';

const storageKey = 'foleystage:novel-drafts:v1';

const normalizeLoadedNovel = (raw: NovelProject): NovelProject => {
  const chapters = raw.chapters.map((chapter, idx) => ({
    ...chapter,
    index: idx + 1,
    title: stripChapterIndexPrefix(chapter.title),
    finalizedContent:
      chapter.status === 'final' && chapter.finalizedContent === undefined ? chapter.content : chapter.finalizedContent,
  }));
  const normalized: NovelProject = {
    ...raw,
    chapters,
    confirmedFacts: Array.isArray(raw.confirmedFacts) ? raw.confirmedFacts : [],
    threads: Array.isArray(raw.threads) ? raw.threads : [],
    openingTryDone: raw.openingTryDone ?? chapters.some((item) => item.content.trim().length > 0),
  };
  if (!normalized.worldBible?.trim()) {
    normalized.worldBible = renderNovelBookMarkdown(normalized);
  }
  return normalized;
};

/**
 * 持久化本地原创小说正文、大纲与结构化档案，保障无 Key 断网手写刷新不丢且保存失败可见可重试。
 */
export const useNovelDrafts = (seed: NovelProject[]) => {
  const novels = ref<NovelProject[]>(structuredClone(seed).map(normalizeLoadedNovel));
  const createdNovels = ref(seed.length);
  const novelSaveStatus = ref<NovelSaveStatus>('saved');
  const novelSaveError = ref('');

  const snapshot = () => ({
    novels: novels.value,
    createdNovels: createdNovels.value,
  });

  const persistNow = (): boolean => {
    if (typeof window === 'undefined') return true;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify(snapshot(), (key, value: unknown) =>
          key === 'coverUrl' && typeof value === 'string' && value.startsWith('blob:') ? undefined : value
        )
      );
      novelSaveStatus.value = 'saved';
      novelSaveError.value = '';
      return true;
    } catch {
      novelSaveStatus.value = 'error';
      novelSaveError.value = '本地空间不足或存储被禁用，未能写入本地草稿';
      return false;
    }
  };

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as ReturnType<typeof snapshot>;
        if (
          !Array.isArray(saved.novels) ||
          !saved.novels.every((item) => Array.isArray(item.chapters) && Array.isArray(item.characters))
        ) {
          throw new Error('无效小说草稿');
        }
        novels.value = saved.novels.map(normalizeLoadedNovel);
        createdNovels.value = typeof saved.createdNovels === 'number' ? saved.createdNovels : saved.novels.length;
        novelSaveStatus.value = 'saved';
      }
    } catch {
      novelSaveStatus.value = 'error';
      novelSaveError.value = '读取上次本地小说草稿失败，已回退到示例作品';
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = undefined;
      persistNow();
    };

    watch(
      [novels, createdNovels],
      () => {
        clearTimeout(timer);
        novelSaveStatus.value = 'saving';
        novelSaveError.value = '';
        timer = setTimeout(flush, 350);
      },
      { deep: true }
    );

    window.addEventListener('pagehide', flush);
    onScopeDispose(() => {
      flush();
      window.removeEventListener('pagehide', flush);
    });
  }

  const retrySaveNovels = (): boolean => persistNow();

  return { novels, createdNovels, novelSaveStatus, novelSaveError, retrySaveNovels };
};
