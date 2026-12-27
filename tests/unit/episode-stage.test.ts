import { describe, expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { useAppStore, useStudioTasks } from '@/stores';
import { episodeStage } from '@/engine/episode-stage';
import { confirmEpisodes, makeProduction, readManuscript, stageScript, sampleRain } from '@/engine/production';

describe('作品空间单集状态', () => {
  it('开始、暂停和取消剧本制作不会覆盖已保存的阶段', () => {
    const pinia = createPinia();
    const app = useAppStore(pinia);
    const work = app.dramas.find((d) => !d.episodes.length)!;
    confirmEpisodes(work, readManuscript('第一章 雨夜\n雨停了。'));
    const ep = work.episodes[0]!;
    const tasks = useStudioTasks(pinia);
    const stage = () => episodeStage(ep, tasks.find(work.id, ep.id), work.characters, app.voiceActors);
    expect(stage()).toBe('planned');
    const job = tasks.start({
      dramaId: work.id,
      episodeId: ep.id,
      title: ep.title,
      note: '',
      mode: 'prepare',
      tasks: [{ phase: '准备', label: '读取', detail: '', duration: 1000 }],
    });
    expect(stage()).toBe('preparing');
    tasks.pause(job);
    expect(stage()).toBe('paused');
    tasks.cancel(job);
    expect(stage()).toBe('planned');
    expect(ep.production).toBeUndefined();
  });

  it('待配音的剧集生成后才能导出，缺失音色或改稿后收回导出入口', () => {
    const app = useAppStore(createPinia());
    const work = app.getDramaById('drama-rainy-blade')!;
    const ep = work.episodes[0]!;
    const data = makeProduction(sampleRain);
    data.lines = stageScript(data.draft, work.characters);
    ep.production = data;
    const stage = () => episodeStage(ep, undefined, work.characters, app.voiceActors);
    expect(stage()).toBe('draft');
    data.takes.push({
      draft: data.draft,
      lines: data.lines.map((line) => ({ ...line })),
      voices: data.lines.map((line) => work.characters.find((role) => role.id === line.roleId)!.voiceId),
      duration: 115,
    });
    data.selected = 0;
    expect(stage()).toBe('ready');
    expect(episodeStage(ep, undefined, work.characters, [])).toBe('changed');
    data.lines[0]!.text += '雨还没有停。';
    expect(stage()).toBe('changed');
  });
});
