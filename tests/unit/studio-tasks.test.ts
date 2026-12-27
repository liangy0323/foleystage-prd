import { afterEach, beforeEach, describe, expect, it, rs } from '@rstest/core';
import { createPinia } from 'pinia';
import { useStudioTasks } from '@/stores';
import type { StudioJobInput } from '@/types';

const input = (episodeId: string, mode: StudioJobInput['mode'] = 'prepare'): StudioJobInput => ({
  dramaId: 'work',
  episodeId,
  mode,
  title: episodeId,
  note: '',
  tasks: [{ phase: '整理', label: '整理', detail: '', duration: 500 }],
});

describe('制作任务中心', () => {
  beforeEach(() => {
    rs.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
  });
  afterEach(() => {
    rs.useRealTimers();
  });

  it('后台切回前台沿用原任务，只提交一次', () => {
    const jobs = useStudioTasks(createPinia());
    const commit = rs.fn();
    const job = jobs.start(input('1'), commit);
    jobs.setBackground(job, true);
    rs.advanceTimersByTime(200);
    expect(jobs.visible[0]?.percent).toBe(40);
    expect(jobs.start(input('1'))).toBe(job);
    jobs.setBackground(job, false);
    rs.advanceTimersByTime(500);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(jobs.jobs).toHaveLength(0);
  });

  it('同类排队，跨环节并行，暂停后让出位置，恢复保留进度', () => {
    const jobs = useStudioTasks(createPinia());
    const first = jobs.start(input('1', 'record'));
    const next = jobs.start(input('2', 'remix'));
    const other = jobs.start(input('3', 'export'));
    jobs.setBackground(other, true);
    rs.advanceTimersByTime(200);
    expect(next.status).toBe('queued');
    jobs.pause(first);
    rs.advanceTimersByTime(300);
    expect(other.status).toBe('done');
    expect(jobs.visible[0]).toBe(other);
    expect(next.percent).toBe(60);
    expect(first.percent).toBe(40);
    jobs.resume(first);
    expect(first.status).toBe('queued');
    rs.advanceTimersByTime(500);
    expect(first.status).toBe('done');
  });

  it('取消不落盘，提交失败在任务中心保留处理入口', () => {
    const jobs = useStudioTasks(createPinia());
    const commit = rs.fn();
    const job = jobs.start(input('1'), commit);
    jobs.start(input('2'), () => {
      throw new Error('音色变化');
    });
    jobs.cancel(job);
    rs.advanceTimersByTime(600);
    expect(commit).not.toHaveBeenCalled();
    expect(jobs.visible[0]).toMatchObject({ status: 'failed', error: '音色变化' });
  });
});
