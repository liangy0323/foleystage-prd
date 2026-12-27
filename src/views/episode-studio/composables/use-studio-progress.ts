import type { StudioTask, StudioLine } from '@/types';

export const exportTasks = (version: number, duration: string): StudioTask[] => [
  { phase: '成片检查', label: '确认录音', detail: '使用版本 ' + version + ' 的整集混音', duration: 800 },
  { phase: '成片检查', label: '核对时长', detail: '对齐人声、音效与配乐 · ' + duration, duration: 750 },
  { phase: '音频导出', label: '渲染音轨', detail: '合并各段音频，保留接话与留白', duration: 900 },
  { phase: '音频导出', label: '处理尾音', detail: '检查片尾淡出与静音区间', duration: 750 },
  { phase: '音频导出', label: '编码成片', detail: '输出整集音频 · ' + duration, duration: 1050 },
  { phase: '导出校验', label: '核对成片', detail: '检查音频完整性与播放时长', duration: 750 },
];

export const prepareTasks = (
  characters: number,
  lines: Pick<StudioLine, 'speaker' | 'text'>[],
  preview = false,
  examples?: string[]
): StudioTask[] => {
  const duration = preview ? 1500 : 600;
  const result: StudioTask[] = [
    {
      phase: '剧本规划',
      label: '读取原稿',
      detail: '整理段落与场景 · ' + characters.toLocaleString('zh-CN') + ' 字',
      duration,
    },
    { phase: '剧本规划', label: '分析剧情', detail: '梳理出场顺序和人物对话', duration },
  ];
  const count = Math.min(lines.length, preview ? 20 : 6);
  for (let i = 1; i <= count; i++) {
    const number = Math.ceil((i * lines.length) / count);
    const line = lines[number - 1]!;
    result.push({
      phase: '剧本规划',
      label: '第 ' + number + ' 句',
      detail: (line.speaker || '待确认') + ' · ' + line.text,
      duration: preview ? 1700 : 630,
    });
  }
  const checks = [
    ['台词归属', '核对说话人', '逐句核对旁白与角色对白'],
    ['角色音色', '检查音色', '对照配音阵容，检查旁白和角色是否已选声'],
    ['演播指导', '整理演法', '梳理情绪变化、停顿和角色之间的接话'],
    ['音效配乐', '核对落点', '检查音效位置和配乐起止时间'],
  ] as const;
  checks.forEach(([phase, label, detail], i) => {
    result.push({ phase, label, detail: examples?.[i] ?? detail, duration: preview ? 3200 : 950 });
  });
  return result;
};
