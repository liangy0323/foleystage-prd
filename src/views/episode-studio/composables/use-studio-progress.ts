export interface StudioTask {
  phase: string;
  label: string;
  detail: string;
  duration: number;
}

export const exportTasks = (version: number, duration: string): StudioTask[] => [
  { phase: '成片检查', label: '确认录音', detail: '使用版本 ' + version + ' 的整集混音', duration: 800 },
  { phase: '成片检查', label: '核对时长', detail: '对齐人声、音效与配乐 · ' + duration, duration: 750 },
  { phase: '音频导出', label: '渲染音轨', detail: '合并各段音频，保留接话与留白', duration: 900 },
  { phase: '音频导出', label: '处理尾音', detail: '检查片尾淡出与静音区间', duration: 750 },
  { phase: '音频导出', label: '编码成片', detail: '输出整集音频 · ' + duration, duration: 1050 },
  { phase: '导出校验', label: '核对成片', detail: '检查音频完整性与播放时长', duration: 750 },
];

/** 原型仅在任务演示结束后写回。停止或离开本集时放弃挂起的操作。 */
export const useStudioProgress = (preparing: boolean) => {
  type Mode = 'record' | 'remix' | 'export';
  const progress = shallowRef<{ mode: 'prepare' } | { mode: Mode; tasks: StudioTask[] }>();
  if (preparing) progress.value = { mode: 'prepare' };
  let resolveRun: ((completed: boolean) => void) | undefined;
  const run = (mode: Mode, tasks: StudioTask[]) =>
    new Promise<boolean>((resolve) => {
      resolveRun = resolve;
      // 长剧本的本地演示最多等待 12 秒，避免随段数无限延长。
      const scale = Math.min(1, 12000 / tasks.reduce((sum, task) => sum + task.duration, 0));
      progress.value = { mode, tasks: tasks.map((task) => ({ ...task, duration: task.duration * scale })) };
    });
  const finish = (completed = false) => {
    resolveRun?.(completed);
    resolveRun = undefined;
    progress.value = undefined;
  };
  onBeforeUnmount(() => finish());
  return { progress, run, finish };
};
