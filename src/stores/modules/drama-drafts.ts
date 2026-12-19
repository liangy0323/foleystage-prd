import type { DramaProject, EpisodeWorkbenchState } from '@/types';

const storageKey = 'foleystage:drama-drafts:v1';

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
      try {
        // 临时图片地址仅在当前文档有效，跨会话回退到内置封面。
        window.localStorage.setItem(
          storageKey,
          JSON.stringify(snapshot(), (key, value: unknown) =>
            key === 'coverUrl' && typeof value === 'string' && value.startsWith('blob:') ? undefined : value
          )
        );
        saveStatus.value = '已自动保存';
      } catch {
        saveStatus.value = '保存失败，请检查本地空间';
      }
    };
    watch(
      [dramas, workbenchCache, createdDramas],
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
  return { dramas, workbenchCache, createdDramas, lastEdit, lastEditedUnit, saveStatus };
};
