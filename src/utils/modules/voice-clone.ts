import type { CharacterAgeGroup, CharacterGender, VoiceCloneActivationStatus } from '@/types';

/**
 * MiniMax 声音克隆参考干声的最短时长限制（秒）
 */
export const VOICE_CLONE_MIN_DURATION_SEC = 10;

/**
 * MiniMax 声音克隆参考干声的最长时长限制（秒）
 */
export const VOICE_CLONE_MAX_DURATION_SEC = 300;

/**
 * MiniMax 声音克隆参考干声的最大文件体积（20 MiB）
 */
export const VOICE_CLONE_MAX_SIZE_BYTES = 20 * 1024 * 1024;

/**
 * MiniMax 可选增强示例音频（clone_prompt.prompt_audio）的最长建议时长（秒）
 */
export const VOICE_CLONE_PROMPT_MAX_SEC = 8;

/**
 * MiniMax 试听文本字符上限
 */
export const VOICE_CLONE_PREVIEW_MAX_CHARS = 500;

/**
 * MiniMax 克隆音色未正式合成前的临时保留时长（7 天，168 小时）
 */
export const VOICE_CLONE_TRIAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * MiniMax 允许的参考音频文件扩展名白名单
 */
export const VOICE_CLONE_ALLOWED_EXTS = ['wav', 'mp3', 'm4a'] as const;

const VOICE_ID_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{6,254}[A-Za-z0-9]$/;

const GENDER_LABELS: Record<CharacterGender, string> = {
  male: '男声',
  female: '女声',
  neutral: '中性',
};

const AGE_GROUP_LABELS: Record<CharacterAgeGroup, string> = {
  youth: '少年',
  young: '青年',
  middle: '中年',
  elder: '老年',
};

/**
 * 校验字符串是否符合 MiniMax voice_id 命名规范：8–256 位、英文字母开头、仅含字母数字下划线和连字符、不能以符号结尾
 */
export const isValidMiniMaxVoiceId = (voiceId: string): boolean => VOICE_ID_PATTERN.test(voiceId);

/**
 * 生成全局唯一且 100% 符合 MiniMax voice_id 约束的默认标识符
 */
export const generateMiniMaxVoiceId = (nowMs = Date.now()): string => {
  const timePart = Math.max(0, Math.floor(nowMs)).toString(36).slice(-6).padStart(6, '0');
  const randomPart = Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  return `fs_clone_${timePart}_${randomPart}`;
};

/**
 * 提取文件名后缀（小写），缺失时返回空字符串
 */
export const getAudioExtension = (fileName: string): string => {
  const clean = fileName.trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1) : '';
};

/**
 * 校验待上传的参考干声是否满足 MiniMax 官方格式、体积与时长硬约束，合规返回 null，否则返回中文错误提示
 */
export const validateCloneAudioMeta = (input: {
  name: string;
  sizeBytes: number;
  durationSec: number;
}): string | null => {
  const ext = getAudioExtension(input.name);
  if (!VOICE_CLONE_ALLOWED_EXTS.includes(ext as (typeof VOICE_CLONE_ALLOWED_EXTS)[number])) {
    return '仅支持 WAV、MP3 或 M4A 格式的音频文件';
  }
  if (input.sizeBytes <= 0) {
    return '音频文件为空，请重新选择';
  }
  if (input.sizeBytes > VOICE_CLONE_MAX_SIZE_BYTES) {
    return '参考音频超过 20 MB 上限，请先裁剪或转为高码率 MP3 / M4A';
  }
  if (!Number.isFinite(input.durationSec) || input.durationSec < VOICE_CLONE_MIN_DURATION_SEC) {
    return '参考音频不足 10 秒，MiniMax 要求时长在 10 秒至 5 分钟之间';
  }
  if (input.durationSec > VOICE_CLONE_MAX_DURATION_SEC) {
    return '参考音频超过 5 分钟上限，请截取 20 至 60 秒清晰纯人声片段';
  }
  return null;
};

/**
 * 校验可选增强示例音频（clone_prompt.prompt_audio）是否满足格式、体积和 8 秒时长约束
 */
export const validatePromptAudioMeta = (input: {
  name: string;
  sizeBytes: number;
  durationSec: number;
}): string | null => {
  const ext = getAudioExtension(input.name);
  if (!VOICE_CLONE_ALLOWED_EXTS.includes(ext as (typeof VOICE_CLONE_ALLOWED_EXTS)[number])) {
    return '辅助示例音频仅支持 WAV、MP3 或 M4A 格式';
  }
  if (input.sizeBytes > VOICE_CLONE_MAX_SIZE_BYTES) {
    return '辅助示例音频不能超过 20 MB';
  }
  if (!Number.isFinite(input.durationSec) || input.durationSec <= 0 || input.durationSec > VOICE_CLONE_PROMPT_MAX_SEC) {
    return '辅助示例音频时长建议控制在 8 秒以内';
  }
  return null;
};

/**
 * 将音频时长（秒）格式化为 mm:ss
 */
export const formatAudioDuration = (seconds: number): string => {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/**
 * 将字节数格式化为易读的 KB / MB 文本
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * 计算试听草稿距离 7 天自动清理还剩的向上取整天数，已过期返回 0
 */
export const getRemainingTrialDays = (expiresAtMs?: number, nowMs = Date.now()): number => {
  if (!expiresAtMs) return 0;
  const diff = expiresAtMs - nowMs;
  if (diff <= 0) return 0;
  return Math.max(1, Math.ceil(diff / (24 * 60 * 60 * 1000)));
};

/**
 * 返回克隆音色状态胶囊的中文展示文案
 */
export const formatCloneStatusLabel = (
  status: VoiceCloneActivationStatus,
  expiresAtMs?: number,
  nowMs = Date.now()
): string => {
  if (status === 'activated') return '长期保留';
  if (status === 'expired') return '已过期';
  const days = getRemainingTrialDays(expiresAtMs, nowMs);
  return days > 0 ? `试听中 · 剩 ${days} 天` : '试听即将到期';
};

/**
 * 将声线性别枚举转为界面显示文案
 */
export const formatVoiceGender = (gender: CharacterGender): string => GENDER_LABELS[gender];

/**
 * 将声线年龄段枚举转为界面显示文案
 */
export const formatVoiceAgeGroup = (ageGroup: CharacterAgeGroup): string => AGE_GROUP_LABELS[ageGroup];
