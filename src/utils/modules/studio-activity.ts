import type { ActivityCalendar, DailyActivity } from '@/types';

/**
 * 使用本地年月日作为活动键，避免时区换算把午夜记录归到前一天。
 */
export const localDateKey = (date: Date): string => {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
};

/**
 * PRD 历史样例按日期固定，模拟真实独立创作者疏密有致的创作节奏，避免每次进首页重新洗牌。
 */
export const sampleActivity = (date: Date): DailyActivity => {
  const seed = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const random = (salt: number) => {
    const value = Math.sin(seed * 12.9898 + salt) * 43758.5453;
    return value - Math.floor(value);
  };
  // 以约 20~26% 的自然活跃度叠加阶段性冲刺波峰，避免整图过密刺眼
  const burst = Math.sin(seed / 19) * 0.14 + Math.cos(seed / 7) * 0.06;
  const threshold = (date.getDay() === 0 || date.getDay() === 6 ? 0.64 : 0.78) - burst;
  const active = random(1) > threshold;
  const total = active ? 1 + Math.floor(random(2) ** 2.1 * 4) : 0;
  const chapters = Math.floor(random(3) * (total + 1));
  return { chapters, episodes: total - chapters };
};

/**
 * 从截至指定日期的连续一年中逐日读取活动，返回周一对齐的网格与活跃天数。回调应同步读取，不修改传入日期。
 */
export const buildCalendar = (today: Date, activityFor: (date: Date) => DailyActivity): ActivityCalendar => {
  // 按本地日历逐日推进，跨夏令时也不会错位。每周从周一开始。
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 364, 12);
  const offset = (cursor.getDay() + 6) % 7;
  const months: ActivityCalendar['months'] = [];
  const days = Array.from({ length: 365 }, (_, index) => {
    const row = (offset + index) % 7;
    const column = Math.floor((offset + index) / 7);
    const month = cursor.getMonth() + 1;
    if (index === 0 || cursor.getDate() === 1) {
      const previous = months.at(-1);
      if (previous && column - previous.column < 3) months.pop();
      if (column < 52) months.push({ column, label: month + '月' });
    }
    const { chapters, episodes } = activityFor(cursor);
    const count = chapters + episodes;
    const day = {
      key: localDateKey(cursor),
      date: `${cursor.getFullYear()}年${month}月${cursor.getDate()}日 · 周${'一二三四五六日'[row]}`,
      row,
      column,
      level: Math.min(count, 4),
      detail:
        [chapters && `创作小说 ${chapters} 章`, episodes && `制作有声剧 ${episodes} 集`].filter(Boolean).join(' · ') ||
        '暂无创作记录',
    };
    cursor.setDate(cursor.getDate() + 1);
    return day;
  });
  return { months, days, activeDays: days.filter((day) => day.level).length };
};
