import type { AuditionMode, DramaCharacter, EpisodeWorkbenchState, LineFilter, LinePatch, ScriptLine } from '@/types';

/**
 * 归属置信度与审听结论互相独立，只有合成完成的台词才能通过审听
 */
export const matchesLine = (line: ScriptLine, filter: LineFilter): boolean => {
  switch (filter) {
    case 'all':
      return true;
    case 'flagged':
      return line.confidence !== undefined;
    case 'pending':
      return line.audioState !== 'ready';
    case 'failed':
      return line.audioState === 'failed';
    case 'unapproved':
      return line.audioState === 'ready' && line.review !== 'approved';
    case 'review':
      return line.audioState === 'ready' && !line.review;
    default:
      return line.audioState === 'ready' && line.review === filter;
  }
};

export const invalidateAudio = (line: ScriptLine): void => {
  if (line.audioState !== 'pending') line.audioState = 'stale';
  line.review = undefined;
};

export const patchLine = (line: ScriptLine, patch: LinePatch): void => {
  const synthChanged = (['speakerId', 'text', 'emotion'] as const).some(
    (key) => patch[key] !== undefined && patch[key] !== line[key]
  );
  const mixChanged = (['speed', 'volume', 'gapSec'] as const).some(
    (key) => patch[key] !== undefined && patch[key] !== line[key]
  );
  if (patch.speakerId !== undefined) line.confidence = undefined;
  Object.assign(line, patch);
  if (synthChanged) invalidateAudio(line);
  if (mixChanged || line.audioState !== 'ready') line.review = undefined;
};

export const countChars = (line: ScriptLine): number => Array.from(line.text.trim()).length;

/**
 * 演示价按每千字符一元计算，仅展示原型消耗
 */
export const costLabel = (chars: number): string => '¥' + (chars / 1000).toFixed(3);

export const audioSignature = (line: ScriptLine, cast: readonly DramaCharacter[]): string =>
  JSON.stringify([line.text, line.speakerId, line.emotion, cast.find((c) => c.id === line.speakerId)?.voiceId]);

export const canSynthesize = (line: ScriptLine, cast: readonly DramaCharacter[]): boolean =>
  Boolean(line.text.trim() && cast.some((c) => c.id === line.speakerId && c.voiceId));

/**
 * 保留旧 Take，首次生成时替换待合成占位
 */
export const synthesizeLine = (
  line: ScriptLine,
  cast: readonly DramaCharacter[],
  duration = line.baseDurationSec
): boolean => {
  line.review = undefined;
  if (!canSynthesize(line, cast)) {
    line.audioState = 'failed';
    return false;
  }
  if (!line.takes.some((t) => t.signature)) line.takes = [];
  line.activeTakeVersion = line.takes.length + 1;
  line.takes.push({
    version: line.activeTakeVersion,
    label: line.emotion || '原声',
    durationSec: duration,
    createdAt: '刚刚',
    signature: audioSignature(line, cast),
  });
  line.baseDurationSec = duration;
  line.audioState = 'ready';
  return true;
};

export const synthesisPlan = (lines: readonly ScriptLine[], force = false) => {
  const targets = lines.filter((line) => force || line.audioState !== 'ready');
  const chars = targets.reduce((sum, line) => sum + countChars(line), 0);
  return {
    targets,
    chars,
    fresh: targets.filter((line) => line.audioState === 'pending').length,
    retry: targets.filter((line) => line.audioState === 'failed').length,
    stale: targets.filter((line) => line.audioState === 'stale').length,
    reuse: lines.length - targets.length,
    regenerate: targets.filter((line) => line.audioState === 'ready').length,
  };
};

/**
 * 连播保留气口，跨过已通过或未合成台词时直接跳至下一段
 */
export const auditionRanges = (lines: readonly ScriptLine[], id: string, mode: AuditionMode) => {
  const i = lines.findIndex((l) => l.id === id);
  if (i < 0) return [];
  const start = mode === 'context' ? Math.max(0, i - 1) : i;
  const end = mode === 'single' ? i + 1 : mode === 'context' ? i + 2 : lines.length;
  const selected = lines.slice(start, end).filter((line) => mode !== 'review' || matchesLine(line, 'unapproved'));
  return selected.map((line, index) => ({
    id: line.id,
    start: line.startSec,
    end: Number((line.startSec + line.durationSec + (index + 1 < selected.length ? line.gapSec : 0)).toFixed(2)),
  }));
};

export const checkEpisode = (
  state: EpisodeWorkbenchState,
  cast: readonly DramaCharacter[],
  presets: readonly { id?: string; name: string; keywords?: readonly string[] }[]
) => {
  const items: { label: string; id: string; count: number; blocking: boolean; filter: LineFilter }[] = [];
  const add = (label: string, match: (line: ScriptLine) => boolean, filter: LineFilter = 'all', blocking = true) => {
    const hits = state.lines.filter(match);
    if (hits.length) items.push({ label, id: hits[0].id, count: hits.length, blocking, filter });
  };
  const hasMatchedPreset = (pin: ScriptLine['sfxPins'][number]): boolean =>
    presets.some(
      (p) =>
        (pin.assetId && p.id === pin.assetId) ||
        p.name === pin.name ||
        Boolean(p.keywords?.some((kw) => kw === pin.name))
    );
  add('台词为空', (l) => !l.text.trim());
  add('未绑定音色', (l) => !cast.some((c) => c.id === l.speakerId && c.voiceId));
  add('待合成', (l) => l.audioState === 'pending', 'pending');
  add('修改后待重算', (l) => l.audioState === 'stale', 'pending');
  add('合成失败', (l) => l.audioState === 'failed', 'failed');
  add('音效素材缺失', (l) => l.sfxPins.some((pin) => !hasMatchedPreset(pin) || pin.durationSec <= 0));
  if (
    state.bgmSegments.some(
      (b) =>
        !b.name.trim() ||
        b.fromLineOrder < 1 ||
        b.fromLineOrder > state.lines.length ||
        (b.toLineOrder ?? state.lines.length) < b.fromLineOrder
    ) ||
    (state.ambient.enabled && !state.ambient.name.trim())
  ) {
    items.push({ label: '配乐或环境声配置异常', id: '', count: 1, blocking: true, filter: 'all' });
  }
  add('归属存疑', (l) => matchesLine(l, 'flagged'), 'flagged', false);
  add('待返工', (l) => matchesLine(l, 'rework'), 'rework', false);
  add('待审听', (l) => matchesLine(l, 'review'), 'review', false);
  return items;
};
