import type { DramaEpisode } from './projects';

export type EpisodeStageStatus =
  | DramaEpisode['stage']
  | 'preparing'
  | 'recording'
  | 'exporting'
  | 'queued'
  | 'paused'
  | 'failed';

export interface StudioTask {
  phase: string;
  label: string;
  detail: string;
  duration: number;
}

export interface StudioJobInput {
  dramaId: string;
  episodeId: string;
  title: string;
  note: string;
  mode: 'prepare' | 'record' | 'remix' | 'export';
  tasks: StudioTask[];
  preview?: string;
}

export interface StudioJob extends StudioJobInput {
  status: 'queued' | 'running' | 'paused' | 'done' | 'failed';
  background: boolean;
  elapsed: number;
  index: number;
  percent: number;
  error: string;
}
