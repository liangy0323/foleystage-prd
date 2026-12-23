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
  const workbenchCache = reactive<Record<string, EpisodeWorkbenchState>>({});
  const createdDramas = ref(seed.length);
  const lastEdit = reactive<Record<string, number>>({});
  const lastEditedUnit = reactive<Record<string, string>>({});
  const saveStatus = ref('已自动保存');
  const snapshot = () => ({
    dramas: dramas.value,
    workbenchCache,
    createdDramas: createdDramas.value,
    lastEdit,
    lastEditedUnit,
  });
  const persist = (data: ReturnType<typeof snapshot>) => {
    if (typeof window === 'undefined') return true;
    try {
      // 临时封面只在当前会话有效。
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ ...data, dramas: data.dramas.map(compactWork) }, (key, value: unknown) =>
          key === 'coverUrl' && typeof value === 'string' && value.startsWith('blob:') ? undefined : value
        )
      );
      saveStatus.value = '已自动保存';
      return true;
    } catch {
      saveStatus.value = '保存失败，请检查本地空间';
      return false;
    }
  };
  // 删除先写入完整新快照，写入失败保留原列表和工作台。
  const removeWork = (work: DramaProject) => {
    const next = {
      ...snapshot(),
      dramas: dramas.value.filter((item) => item.id !== work.id),
      workbenchCache: { ...workbenchCache },
      lastEdit: { ...lastEdit },
      lastEditedUnit: { ...lastEditedUnit },
    };
    delete next.lastEdit[work.id];
    delete next.lastEditedUnit[work.id];
    for (const ep of work.episodes) delete next.workbenchCache[ep.id];
    if (!persist(next)) return false;
    dramas.value = next.dramas;
    delete lastEdit[work.id];
    delete lastEditedUnit[work.id];
    for (const ep of work.episodes) delete workbenchCache[ep.id];
    return true;
  };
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
        dramas.value = saved.dramas;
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
      persist(snapshot());
    };
    watch(
      [dramas, workbenchCache, createdDramas, lastEdit, lastEditedUnit],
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
  return { dramas, removeWork, workbenchCache, createdDramas, lastEdit, lastEditedUnit, saveStatus };
};
