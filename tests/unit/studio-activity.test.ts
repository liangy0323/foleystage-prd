import { describe, expect, it } from '@rstest/core';

import { buildCalendar, localDateKey, sampleActivity } from '../../src/utils/studio-activity';

const emptyDay = () => ({ chapters: 0, episodes: 0 });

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
    expect(days.at(-1)).toMatchObject({ level: 4, detail: '创作小说 5 章 · 制作有声剧 2 集' });
    expect(days.at(-2)?.level).toBe(0);
  });

  it('同一自然日的历史示例不随重开页面变化', () => {
    expect(sampleActivity(new Date(2026, 6, 7, 1))).toEqual(sampleActivity(new Date(2026, 6, 7, 23)));
  });
});
