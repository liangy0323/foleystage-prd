import { describe, expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { confirmEpisodes, readManuscript } from '@/engine/production';
import { useAppStore } from '@/stores';
import { resumeEpisode } from '@/utils';

describe('作品空间删除单集', () => {
  it('保留原稿并释放对应分集，余下剧集的序号与自动标题同步更新', () => {
    const app = useAppStore(createPinia());
    const work = app.dramas.find((item) => !item.episodes.length)!;
    const source = '第一章 起\n雨落。\n第二章 承\n风停。\n第三章 转\n云开。';
    work.manuscripts = [readManuscript(source)];
    const book = work.manuscripts[0]!;
    expect(confirmEpisodes(work, book)).toBe(3);
    const [first, second, third] = work.episodes;
    app.deleteEpisode(work.id, second!.id);
    expect(book.body).toBe(source);
    expect(book.parts.map((part) => part.episodeId)).toEqual([first!.id, undefined, third!.id]);
    expect(work.episodes[1]).toBe(third);
    expect(third).toMatchObject({ index: 2, title: '第 2 集 · 第三章 转', sourceText: '第三章 转\n云开。' });
    expect(confirmEpisodes(work, book)).toBe(1);
    expect(work.episodes[2]!.sourceText).toBe(second!.sourceText);
    expect(book.parts[1]!.episodeId).not.toBe(second!.id);
  });

  it('清理本集活动与续作入口，保留其他集的编辑记录和自定义标题', () => {
    const app = useAppStore(createPinia());
    const work = app.dramas.find((item) => !item.episodes.length)!;
    const first = app.createEpisode(work.id, { title: '', sourceText: '雨落。' })!;
    const second = app.createEpisode(work.id, { title: '第 2 集合点', sourceText: '风停。' })!;
    app.createEpisode(work.id, { title: '', sourceText: '云开。' });
    app.markEdit(work.id, 'episodes', first.id);
    app.deleteEpisode(work.id, first.id);
    expect(work.episodes.map((ep) => ep.title)).toEqual(['第 2 集合点', '第 2 集']);
    expect(app.lastEditedUnit[work.id]).toBeUndefined();
    expect(resumeEpisode(work)?.id).not.toBe(first.id);
    expect(app.recentEpisodes.some((ep) => ep.episodeId === first.id)).toBe(false);
    const activity = Object.values(app.activity).flatMap((day) => [...day.episodes]);
    expect(activity).not.toContain(work.id + '/' + first.id);
    expect(activity).toContain(work.id + '/' + second.id);
  });
});
