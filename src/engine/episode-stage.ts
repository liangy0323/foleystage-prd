import { reviewEpisode } from './production';
import { mixChanged, recordingScope } from './performance';
import type { DramaCharacter, DramaEpisode, EpisodeStageStatus, StudioJob, VoiceActorOption } from '@/types';

export const episodeStageLabels: Record<EpisodeStageStatus, string> = {
  planned: '未开始',
  preparing: '剧本制作中',
  draft: '待配音',
  recording: '配音中',
  ready: '已完成',
  exporting: '导出中',
  changed: '待更新',
  queued: '排队中',
  paused: '已暂停',
  failed: '需处理',
};

/** 只将当前会话的任务叠加到剧集状态上，取消后直接回到已保存的制作阶段。 */
export const episodeStage = (
  episode: DramaEpisode,
  job: StudioJob | undefined,
  cast: DramaCharacter[],
  voices: Pick<VoiceActorOption, 'id'>[]
): EpisodeStageStatus => {
  if (job?.status === 'running') {
    if (job.mode === 'prepare') return 'preparing';
    if (job.mode === 'export') return 'exporting';
    return 'recording';
  }
  if (job && job.status !== 'done') return job.status;
  const data = episode.production;
  if (!data) return episode.stage ?? (episode.durationText === '00:00' ? 'planned' : 'ready');
  const take = data.takes[data.selected];
  if (!take) return 'draft';
  // 角色管理也能改变配音条件。对照当前版本复检，避免让不可导出的单集继续展示导出。
  if (
    data.trials?.length ||
    mixChanged(data.lines, take) ||
    recordingScope(data.lines, take).length ||
    reviewEpisode(data.lines, cast, voices).pending.length
  )
    return 'changed';
  return 'ready';
};
