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

  it('删除作品清理本剧的单集、缓存和续作入口，不影响其他作品', () => {
    const { store, drama, episode } = editedEpisode();
    const count = store.createdDramas;
    const others = store.dramas.filter((item) => item.id !== drama.id);
    expect(store.deleteDrama(drama.id)).toBe(true);
    expect(store.getWorkbenchState(episode.id)).toBeUndefined();
    expect(store.lastEditedUnit[drama.id]).toBeUndefined();
    expect(store.lastEdit[drama.id]).toBeUndefined();
    expect(store.recentEpisodes.some((item) => item.dramaId === drama.id)).toBe(false);
    expect(store.createdDramas).toBe(count);
    expect(Object.values(store.activity).some((day) => day.episodes.has(drama.id + '/' + episode.id))).toBe(false);
    expect(store.getDramaById(drama.id)).toBeUndefined();
    expect(store.getEpisodeById(drama.id, episode.id)).toBeUndefined();
    expect(store.deleteDrama(drama.id)).toBe(false);
    expect(store.dramas).toEqual(others);
    expect('archives' in store).toBe(false);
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
