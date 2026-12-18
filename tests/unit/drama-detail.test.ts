import { expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { useAppStore } from '@/stores';
import { episodeDisplayTitle, formatDramaDuration, getEpisodeTrack } from '@/utils';

it('剧集独立显示序号，保留只有集号的默认标题和正文中的数字', () => {
  expect(episodeDisplayTitle('第 1 集 · 破庙夜雨')).toBe('破庙夜雨');
  expect(episodeDisplayTitle('第 9 章：旧事')).toBe('旧事');
  expect(episodeDisplayTitle('第 1 集')).toBe('第 1 集');
  expect(episodeDisplayTitle('第 9 集合点')).toBe('第 9 集合点');
});

it('有声剧列表与详情复用同一试听音轨，草稿、零时长和异常时长不提供试听', () => {
  const project = useAppStore(createPinia()).dramas.find((drama) => drama.episodes.length)!;
  const episode = project.episodes[0];
  const track = getEpisodeTrack(project, { ...episode, status: 'ready', durationText: '01:02:03' });
  expect(track?.id).toBe('drama-preview-' + episode.id);
  expect(track?.duration).toBe(3723);
  expect(formatDramaDuration(3723)).toBe('01:02:03');
  expect(formatDramaDuration(115)).toBe('01:55');
  expect(getEpisodeTrack(project, { ...episode, status: 'draft' })).toBeUndefined();
  for (const durationText of ['00:00', '--:--']) {
    expect(getEpisodeTrack(project, { ...episode, durationText })).toBeUndefined();
  }
});
