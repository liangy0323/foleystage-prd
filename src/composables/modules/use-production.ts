import { recoverArchive } from '@/engine/story-archive';
import { useAppStore } from '@/stores';
import type { DramaProject, DramaEpisode, ReadingPart } from '@/types';

/**
 * 首集与续集共用建集与跳转。已消费的原文区间只能回到原集。
 */
export const useProduction = () => {
  const router = useRouter();
  const { createEpisode, markEdit } = useAppStore();
  const open = (work: DramaProject, id: string, action?: 'record' | 'export') =>
    router.push({
      name: 'episode',
      params: { dramaId: work.id, episodeId: id },
      state: action ? { episodeAction: action } : undefined,
    });
  const touch = (work: DramaProject, ep: DramaEpisode) => {
    ep.editedAt = Date.now();
    work.updatedAt = ep.updatedAt = '刚刚更新';
    markEdit(work.id, 'episodes', ep.id);
  };
  const produce = (work: DramaProject, title: string, source: string, part?: ReadingPart) => {
    if (part?.episodeId) return open(work, part.episodeId);
    if (!source.trim()) return;
    const index = work.episodes.length + 1;
    const ep = createEpisode(work.id, {
      title: '第 ' + index + ' 集 · ' + (title.trim() || '未命名'),
      sourceText: source,
    });
    if (!ep) return;
    if (part) part.episodeId = ep.id;
    // 原稿先留存，首次准备完成后再交付剧本。中途离开仍可从「开始制作」重试。
    ep.stage = 'planned';
    ep.lineCount = 0;
    ep.flaggedCount = 0;
    if (index === 1) recoverArchive(work);
    touch(work, ep);
    return open(work, ep.id);
  };
  return { produce, open, touch };
};
