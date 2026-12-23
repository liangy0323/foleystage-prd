import { describe, expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { useAppStore } from '@/stores';
import {
  createUnparsedWorkbenchState,
  createPresetWorkbenchState,
  formatClock,
  recalculateTimeline,
} from '@/views/drama-workbench/mock-episode-script';

const editedEpisode = () => {
  const store = useAppStore(createPinia());
  const drama = store.dramas.find((item) => item.episodes.length);
  if (!drama) throw new Error('缺少包含单集的示例剧目');
  const episode = drama.episodes[0];
  store.setWorkbenchState(episode.id, createUnparsedWorkbenchState());
  store.updateEpisodeWorkbenchMeta(drama.id, episode.id, { lineCount: 5 });
  expect(store.lastEditedUnit[drama.id]).toBe(episode.id);
  return { store, drama, episode };
};

describe('最近编辑与工作台缓存', () => {
  it('示例单集在侧栏、列表和导演台显示同一时长', () => {
    const store = useAppStore(createPinia());
    const recent = store.recentEpisodes[0];
    const episode = store.getEpisodeById(recent.dramaId, recent.episodeId);
    const drama = store.getDramaById(recent.dramaId);
    if (!episode || !drama) throw new Error('缺少示例画本');
    const { lines } = createPresetWorkbenchState(episode, drama.characters);
    const duration = formatClock(recalculateTimeline(lines));
    expect(recent.durationText).toBe(duration);
    expect(episode.durationText).toBe(duration);
  });

  it('从关联小说重新拉取章节后清除旧画本与试听长度', () => {
    const { store, drama, episode } = editedEpisode();
    const chapter = store.getNovelById(drama.linkedNovelId ?? '')?.chapters.at(-1);
    if (!chapter) throw new Error('缺少关联小说章节');
    store.rebuildEpisodeFromChapter(drama.id, episode.id, chapter.id);
    expect(store.getWorkbenchState(episode.id)).toBeUndefined();
    expect(episode.sourceText).toBe(chapter.content);
    expect(episode.durationText).toBe('00:00');
    expect(episode.status).toBe('draft');
  });

  it('归档移除续作入口，恢复保留原稿、剧集与上次编辑位置', () => {
    const { store, drama, episode } = editedEpisode();
    const count = store.createdDramas;
    const source = episode.sourceText;
    const previousUnit = store.lastEditedUnit[drama.id];
    store.archiveDrama(drama.id);
    expect(store.getWorkbenchState(episode.id)).toBeUndefined();
    expect(store.lastEditedUnit[drama.id]).toBeUndefined();
    expect(store.lastEdit[drama.id]).toBeUndefined();
    expect(store.recentEpisodes.some((item) => item.dramaId === drama.id)).toBe(false);
    expect(store.createdDramas).toBe(count);
    expect(store.getDramaById(drama.id)).toBeUndefined();
    store.restoreDrama(drama.id);
    store.restoreDrama(drama.id);
    expect(store.dramas.filter((d) => d.id === drama.id)).toHaveLength(1);
    expect(store.getEpisodeById(drama.id, episode.id)?.sourceText).toBe(source);
    expect(store.lastEditedUnit[drama.id]).toBe(previousUnit);
  });

  it('单集只能由所属剧目删除，删除后不会继续指向旧画本', () => {
    const { store, drama, episode } = editedEpisode();
    const other = store.dramas.find((item) => item.id !== drama.id);
    if (!other) throw new Error('缺少第二部示例剧目');
    store.deleteEpisode(other.id, episode.id);
    expect(store.getWorkbenchState(episode.id)).toBeDefined();
    store.deleteEpisode(drama.id, episode.id);
    expect(store.getWorkbenchState(episode.id)).toBeUndefined();
    expect(store.lastEditedUnit[drama.id]).toBeUndefined();
    expect(store.getDramaById(drama.id)).toBeDefined();
  });
});
