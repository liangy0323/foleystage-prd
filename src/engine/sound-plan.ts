import type { StudioLine } from '@/types';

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
