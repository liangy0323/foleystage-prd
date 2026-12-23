import { describe, expect, it } from '@rstest/core';

import { createPinia } from 'pinia';
import { useAppStore } from '@/stores';
import { buildCalendar, localDateKey, recentWorks, sampleActivity } from '../../src/utils';

const emptyDay = () => ({ chapters: 0, episodes: 0 });

describe('首页最近创作', () => {
  it('两个起点混排，取同日编辑时间最新的两部，同名或同来源不合并', () => {
    const store = useAppStore(createPinia());
    const [first, second] = store.dramas;
    const time = new Date(2026, 11, 23, 10, 0).getTime();
    const third = { ...second!, id: 'third', createdAt: time + 10 };
    const works = [first!, second!, third];
    const edits = { [first!.id]: time, [second!.id]: time + 20 };
    const cards = recentWorks(works, edits, {});
    expect(cards.map((item) => item.id)).toEqual([second!.id, third.id]);
    expect(cards.map((item) => item.kind)).toEqual(['自带原稿', '自带原稿']);
    expect(cards[0]!.quickRoute).toEqual(cards[0]!.route);
    edits[first!.id] = time + 30;
    expect(recentWorks(works, edits, {}).map((item) => item.id)).toEqual([first!.id, second!.id]);
    expect(works[0]!.id).toBe(first!.id);
  });
  it('同一时刻用作品 ID 稳定排序，无作品时返回空列表', () => {
    const store = useAppStore(createPinia());
    const works = ['c', 'a', 'b'].map((id) => ({ ...store.dramas[0]!, id, createdAt: 1 }));
    expect(recentWorks(works, {}, {}).map((item) => item.id)).toEqual(['a', 'b']);
    expect(recentWorks([], {}, {})).toEqual([]);
  });
  it('继续制作与展示集保持一致，失效时按单集编辑时间回退', () => {
    const work = useAppStore(createPinia()).dramas.find((item) => item.episodes.length)!;
    const first = { ...work.episodes[0]!, editedAt: 300 };
    const second = { ...first, id: 'ep2', title: '第二集', index: 2, editedAt: 200 };
    const only = [{ ...work, episodes: [first, second] }];
    const card = (id: string) => recentWorks(only, {}, { [work.id]: id })[0]!;
    expect(card(second.id).latestUnit).toBe(second.title);
    expect(card(second.id).quickRoute).toEqual({ name: 'episode', params: { dramaId: work.id, episodeId: second.id } });
    expect(card('missing').latestUnit).toBe(first.title);
    expect(card('missing').quickRoute).toEqual({ name: 'episode', params: { dramaId: work.id, episodeId: first.id } });
  });
});

describe('首页创作热力图', () => {
  it('跨闰日时仍按本地日期连续排列 365 天，周一在第一行，截止今天', () => {
    const { days, activeDays } = buildCalendar(new Date(2024, 2, 3, 23, 59), emptyDay);
    expect(days).toHaveLength(365);
    expect(new Set(days.map((day) => day.key)).size).toBe(365);
    expect(days[0]).toMatchObject({ key: '2023-03-05', column: 0, row: 6 });
    expect(days.at(-4)).toMatchObject({ key: '2024-02-29', row: 3 });
    expect(days.at(-1)).toMatchObject({ key: '2024-03-03', column: 52, row: 6 });
    expect(activeDays).toBe(0);
  });

  it('每周独占一列，跨年月份标签不重叠', () => {
    const { days, months } = buildCalendar(new Date(2025, 0, 1), emptyDay);
    expect(days.at(-1)).toMatchObject({ key: '2025-01-01', row: 2 });
    expect(months.map((month) => month.label)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1 + '月'));
    for (const [i, month] of months.entries()) {
      if (i) expect(month.column - months[i - 1].column).toBeGreaterThanOrEqual(3);
    }
  });

  it('合并当天的章节和单集，色阶最高为 4，明细保留实际数量', () => {
    const today = new Date(2026, 11, 18);
    const { days, activeDays } = buildCalendar(today, (date) =>
      localDateKey(date) === localDateKey(today) ? { chapters: 5, episodes: 2 } : emptyDay()
    );
    expect(activeDays).toBe(1);
    expect(days.at(-1)).toMatchObject({ level: 4, detail: '编写剧本 5 集 · 制作有声剧 2 集' });
    expect(days.at(-2)?.level).toBe(0);
  });

  it('同一自然日的历史示例不随重开页面变化', () => {
    expect(sampleActivity(new Date(2026, 6, 7, 1))).toEqual(sampleActivity(new Date(2026, 6, 7, 23)));
  });
});
