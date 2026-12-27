import type { StudioJob, StudioJobInput } from '@/types';

export const jobLabels = { prepare: '剧本规划', record: '生成配音', remix: '更新混音', export: '导出成片' };
export const isPending = (job: StudioJob): boolean => job.status !== 'done' && job.status !== 'failed';
export const taskClock = (ms: number): string =>
  [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60].map((n) => String(n).padStart(2, '0')).join(':');
const channel = (job: StudioJob) => (job.mode === 'remix' ? 'record' : job.mode);

/** 本地演示任务按制作环节排队，回到前台只接管显示，不重新执行。 */
export const useStudioTasks = defineStore('studio-tasks', () => {
  const jobs = ref<StudioJob[]>([]);
  const commits = new Map<StudioJob, () => void>();
  const visible = computed(() => jobs.value.filter((job) => job.background));
  const find = (dramaId: string, episodeId: string) =>
    jobs.value.find((job) => job.dramaId === dramaId && job.episodeId === episodeId);
  let timer: ReturnType<typeof setInterval> | undefined;
  let previous = 0;

  const schedule = () => {
    for (const job of jobs.value) {
      if (
        job.status === 'queued' &&
        !jobs.value.some((other) => other.status === 'running' && channel(other) === channel(job))
      )
        job.status = 'running';
    }
    if (!jobs.value.some((job) => job.status === 'running')) {
      clearInterval(timer);
      timer = undefined;
    } else if (timer === undefined) {
      previous = performance.now();
      timer = setInterval(tick, 100);
    }
  };
  const remove = (job: StudioJob) => {
    commits.delete(job);
    const i = jobs.value.indexOf(job);
    if (i >= 0) jobs.value.splice(i, 1);
  };
  const cancel = (job: StudioJob) => {
    remove(job);
    schedule();
  };
  const pause = (job: StudioJob) => {
    if (!isPending(job)) return;
    job.status = 'paused';
    schedule();
  };
  const resume = (job: StudioJob) => {
    if (job.status !== 'paused') return;
    job.status = 'queued';
    schedule();
  };

  function tick() {
    const now = performance.now();
    const delta = now - previous;
    previous = now;
    for (const job of jobs.value.filter((item) => item.status === 'running')) {
      job.elapsed += delta;
      let remaining = job.elapsed;
      let index = 0;
      while (index < job.tasks.length && remaining >= job.tasks[index]!.duration) {
        remaining -= job.tasks[index++]!.duration;
      }
      job.index = index;
      if (index < job.tasks.length) {
        job.percent = Math.floor((100 * (index + remaining / job.tasks[index]!.duration)) / job.tasks.length);
        continue;
      }
      job.percent = 100;
      try {
        commits.get(job)?.();
        job.status = 'done';
        if (!job.background && !job.preview) remove(job);
      } catch (error) {
        job.status = 'failed';
        job.error = error instanceof Error ? error.message : '制作未完成，请返回本集检查';
        job.background = true;
      } finally {
        commits.delete(job);
      }
    }
    schedule();
  }

  const start = (input: StudioJobInput, commit?: () => void): StudioJob => {
    const existing = find(input.dramaId, input.episodeId);
    if (existing && isPending(existing)) return existing;
    if (existing) remove(existing);
    jobs.value.push({ ...input, status: 'queued', background: false, elapsed: 0, index: 0, percent: 0, error: '' });
    const job = jobs.value.at(-1)!;
    if (commit) commits.set(job, commit);
    schedule();
    return job;
  };
  onScopeDispose(() => clearInterval(timer));
  const setBackground = (job: StudioJob, value: boolean) => {
    job.background = value;
  };
  return { jobs, setBackground, visible, find, start, pause, resume, cancel };
});
