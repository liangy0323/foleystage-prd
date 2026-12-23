import { recoverArchive } from '@/engine/story-archive';
import type { DramaProject, EpisodeWorkbenchState } from '@/types';

const storageKey = 'foleystage:workspaces:v1';

/** 整本导入后，原稿和未改动的单集正文只在本地快照存一份。 */
const manuscriptSources = (work: DramaProject) => {
  const sources = new Map<string, string>();
  for (const book of work.manuscripts ?? []) {
    for (const part of book.parts)
      if (part.episodeId) sources.set(part.episodeId, book.body.slice(part.start, part.end));
  }
  return sources;
};
const compactWork = (work: DramaProject) => {
  if (!work.manuscripts?.length) return work;
  const sources = manuscriptSources(work);
  return {
    ...work,
    episodes: work.episodes.map((ep) => (sources.get(ep.id) === ep.sourceText ? { ...ep, sourceText: undefined } : ep)),
  };
};
const restoreSources = (work: DramaProject) => {
  if (!work.manuscripts?.length) return;
  const sources = manuscriptSources(work);
  for (const ep of work.episodes) {
    if (ep.sourceText !== undefined) continue;
    const text = sources.get(ep.id);
    if (text === undefined) throw new Error('未找到剧集原稿');
    ep.sourceText = text;
  }
};

/**
 * 只保存剧目和画本，不保存密钥、弹窗或播放状态
 */
export const useDramaDrafts = (seed: DramaProject[]) => {
  const dramas = ref<DramaProject[]>(structuredClone(seed));
  const archives = ref<{ work: DramaProject; lastEpisode?: string; editedAt?: number }[]>([]);
  const workbenchCache = reactive<Record<string, EpisodeWorkbenchState>>({});
  const createdDramas = ref(seed.length);
  const lastEdit = reactive<Record<string, number>>({});
  const lastEditedUnit = reactive<Record<string, string>>({});
  const saveStatus = ref('已自动保存');
  const snapshot = () => ({
    dramas: dramas.value,
    archives: archives.value,
    workbenchCache,
    createdDramas: createdDramas.value,
    lastEdit,
    lastEditedUnit,
  });
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as ReturnType<typeof snapshot>;
        if (
          !Array.isArray(saved.dramas) ||
          !saved.workbenchCache ||
          !saved.dramas.every((d) => Array.isArray(d.episodes) && Array.isArray(d.characters))
        )
          throw new Error('无效草稿');
        const restoreWork = (work: DramaProject) => {
          restoreSources(work);
          recoverArchive(work);
        };
        saved.dramas.forEach(restoreWork);
        saved.archives?.forEach((item) => restoreWork(item.work));
        dramas.value = saved.dramas;
        archives.value = Array.isArray(saved.archives) ? saved.archives : [];
        createdDramas.value = saved.createdDramas;
        Object.assign(workbenchCache, saved.workbenchCache);
        Object.assign(lastEdit, saved.lastEdit);
        Object.assign(lastEditedUnit, saved.lastEditedUnit);
      }
    } catch {
      saveStatus.value = '读取草稿失败';
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => {
      if (!timer) return;
      clearTimeout(timer);
      timer = undefined;
      try {
        // 临时图片地址仅在当前文档有效，跨会话回退到内置封面。
        window.localStorage.setItem(
          storageKey,
          JSON.stringify(
            {
              ...snapshot(),
              dramas: dramas.value.map(compactWork),
              archives: archives.value.map((item) => ({ ...item, work: compactWork(item.work) })),
            },
            (key, value: unknown) =>
              key === 'coverUrl' && typeof value === 'string' && value.startsWith('blob:') ? undefined : value
          )
        );
        saveStatus.value = '已自动保存';
      } catch {
        saveStatus.value = '保存失败，请检查本地空间';
      }
    };
    watch(
      [dramas, archives, workbenchCache, createdDramas, lastEdit, lastEditedUnit],
      () => {
        clearTimeout(timer);
        saveStatus.value = '保存中…';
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
  return { dramas, archives, workbenchCache, createdDramas, lastEdit, lastEditedUnit, saveStatus };
};
