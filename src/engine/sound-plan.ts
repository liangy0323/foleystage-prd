import type { StudioLine, MixCue } from '@/types';

export interface SoundCue {
  kind: 'sfx' | 'bgm';
  name: string;
  action: string;
}

/** 离线台本只读取明确给出的声音标记，不根据台词内容猜测音效或指定曲目。 */
export function readSoundTags(text: string) {
  const tags: string[] = [];
  const body = text.replace(/^(?:【[^】]+】\s*)+/u, (prefix) => {
    for (const tag of prefix.matchAll(/【([^】]+)】/gu)) tags.push(tag[1]!.trim());
    return '';
  });
  return { tags, body: body.trim() };
}

const splitTags = (sound: string) =>
  sound
    .split(/、|[，,](?=(?:BGM|配乐|背景音乐|弦乐|音效|SFX))/iu)
    .map((t) => t.trim())
    .filter(Boolean);
const musicTag = /^(?:配乐|背景音乐|音乐|BGM|弦乐(?=渐入|淡出|停))\s*[：:]?\s*/iu;
const fadeIn = /(?:淡入|轻入|渐入|开始)$/u;
const fadeOut = /(?:淡出|渐出|结束|停止|停)$/u;

export const withoutMusic = (sound: string) =>
  splitTags(sound)
    .filter((tag) => !musicTag.test(tag))
    .join('、');

/** 先按原顺序展开段落，再投影到台词。换场不会沿用上一场的配乐。 */
export function planSounds(lines: Pick<StudioLine, 'sound' | 'scene'>[]) {
  let active: string | undefined;
  let effects = 0;
  let segments = 0;
  const rows = lines.map((line, index) => {
    if (lines[index - 1]?.scene !== line.scene) active = undefined;
    const row: SoundCue[] = [];
    let hasMusicTag = false;
    for (const tag of splitTags(line.sound)) {
      if (!musicTag.test(tag)) {
        const [name, action = ''] = tag.replace(/^(?:音效|SFX)\s*[：:]\s*/iu, '').split(/[｜|]/u);
        if (name?.trim()) {
          row.push({ kind: 'sfx', name: name.trim(), action: action.trim() });
          effects++;
        }
        continue;
      }
      hasMusicTag = true;
      const value = tag.replace(musicTag, '');
      const end = fadeOut.test(value);
      const start = fadeIn.test(value);
      const track = value
        .replace(fadeIn, '')
        .replace(fadeOut, '')
        .replace(/[｜|]\s*$/u, '')
        .trim();
      const name = track || (!start && active) || '曲目待定';
      if (!end && (active !== name || start)) segments++;
      const action = end
        ? /停(?:止)?$/u.test(value)
          ? '停止'
          : '淡出'
        : start
          ? '淡入'
          : active === name
            ? '延续'
            : '开始';
      row.push({ kind: 'bgm', name, action });
      active = end ? undefined : name;
    }
    if (!hasMusicTag && active) row.push({ kind: 'bgm', name: active, action: '延续' });
    return row;
  });
  return { rows, effects, segments };
}

/** 将原稿中连续的音乐标记归成一段，手调后只保存起点、覆盖范围和结束动作。 */
export const mixRows = (lines: StudioLine[]): MixCue[][] => {
  const rows: MixCue[][] = lines.map((line) => line.cues ?? []);
  let current: MixCue | undefined;
  const plan = planSounds(lines);
  for (const [i, cues] of plan.rows.entries()) {
    if (lines[i]?.cues) {
      current = undefined;
      continue;
    }
    if (lines[i - 1]?.scene !== lines[i]?.scene) current = undefined;
    for (const cue of cues) {
      if (cue.kind === 'sfx') rows[i]!.push({ ...cue });
      else if (cue.action === '淡出' || cue.action === '停止') {
        if (current) {
          current.length = (current.length ?? 0) + 1;
          current.exit = cue.action;
        }
        current = undefined;
      } else if (current && cue.action === '延续') current.length = (current.length ?? 0) + 1;
      else {
        current = { ...cue, length: 1, exit: '停止', level: '标准' };
        rows[i]!.push(current);
      }
    }
  }
  return rows;
};

export const cueEnd = (start: number, cue: MixCue, total: number) => Math.min(total - 1, start + (cue.length ?? 1) - 1);

/** 替换一处音效或一个音乐区间，不改变原稿、台词或演播指导。 */
export const editMix = (lines: StudioLine[], start: number, index: number, cue?: MixCue, target = start) => {
  const rows = mixRows(lines).map((row) => row.slice());
  if (index >= 0) rows[start]?.splice(index, 1);
  if (cue) {
    if (
      cue.kind === 'bgm' &&
      rows.some((row, i) =>
        row.some(
          (item) =>
            item.kind === 'bgm' && i <= cueEnd(target, cue, lines.length) && cueEnd(i, item, lines.length) >= target
        )
      )
    )
      return;
    rows[target]!.push({ ...cue });
  }
  return lines.map((line, i) => ({ ...line, cues: rows[i] }));
};
