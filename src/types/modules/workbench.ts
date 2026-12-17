import type { LucideIconName } from './ui';

export interface ScriptLineTake {
  version: number;
  label: string;
  durationSec: number;
  createdAt: string;
}

export interface ScriptSfxPin {
  id: string;
  name: string;
  icon: LucideIconName;
  /** 相对于本句起点的偏移（秒） */
  offsetSec: number;
  /** 音效时长估算（秒） */
  durationSec: number;
  volume: number;
}

export type ScriptLineAudioState = 'ready' | 'stale' | 'pending';

export interface ScriptLine {
  id: string;
  order: number;
  speakerId: string;
  emotion: string;
  text: string;
  /** 当前播放速度倍率（0.75 ~ 1.35） */
  speed: number;
  /** 基础语速下的估算或实测时长（秒） */
  baseDurationSec: number;
  /** 实际时间轴时长 = baseDurationSec / speed */
  durationSec: number;
  /** 句后气口停顿（秒） */
  gapSec: number;
  /** 在整集时间轴上的起点（秒，自动重算） */
  startSec: number;
  /** 归属置信度（低于 0.8 时标黄待快速核对，确认后置空） */
  confidence?: number;
  /** 多 Take 列表（保留历史便于 A/B 对比） */
  takes: ScriptLineTake[];
  activeTakeVersion: number;
  audioState: ScriptLineAudioState;
  sfxPins: ScriptSfxPin[];
}

export interface EpisodeAmbientTrack {
  id: string;
  name: string;
  icon: LucideIconName;
  volume: number;
  enabled: boolean;
}

export interface EpisodeBgmSegment {
  id: string;
  name: string;
  mood: string;
  fromLineOrder: number;
  toLineOrder: number | null;
  color: string;
  volume: number;
}

export interface DirectorTraceStep {
  tool: string;
  summary: string;
}

export interface DirectorDiffChange {
  kind: 'emotion' | 'sfx_add' | 'gap' | 'speed' | 'speaker';
  lineOrder?: number;
  label: string;
  before?: string;
  after: string;
  payload: {
    lineOrder?: number;
    emotion?: string;
    gapDeltaRatio?: number;
    gapSec?: number;
    sfx?: Omit<ScriptSfxPin, 'id'>;
    speakerId?: string;
  };
}

export interface DirectorDraftDiff {
  id: string;
  title: string;
  status: 'pending' | 'adopted' | 'discarded';
  changes: DirectorDiffChange[];
}

export interface DirectorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  traces?: DirectorTraceStep[];
  diff?: DirectorDraftDiff;
  createdAt: string;
}

export interface EpisodeVersionSnapshot {
  id: string;
  label: string;
  note: string;
  createdAt: string;
  lines: ScriptLine[];
}

export interface EpisodeWorkbenchState {
  isParsed: boolean;
  lines: ScriptLine[];
  ambient: EpisodeAmbientTrack;
  bgmSegments: EpisodeBgmSegment[];
  messages: DirectorChatMessage[];
  versions: EpisodeVersionSnapshot[];
  activeVersionId: string;
}
