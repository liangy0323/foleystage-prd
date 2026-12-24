import type { StudioLine, MixCue } from '@/types';
import { mixRows } from './sound-plan';

/** 首次编辑会把原稿标记展开为 cues。比较实际声音，避免把整集误判为从第一句开始变化。 */
export function firstAudibleChange(before: StudioLine[], after: StudioLine[]) {
  const oldMix = mixRows(before);
  const newMix = mixRows(after);
  return after.findIndex((line, i) => {
    const previous = before[i];
    return (
      !previous ||
      line.text !== previous.text ||
      line.roleId !== previous.roleId ||
      line.speaker !== previous.speaker ||
      line.scene !== previous.scene ||
      line.delivery !== previous.delivery ||
      line.breakBefore !== previous.breakBefore ||
      line.soundscape !== previous.soundscape ||
      JSON.stringify(oldMix[i]) !== JSON.stringify(newMix[i])
    );
  });
}

/** 原型没有跨版本的场景 ID。只用两版中均唯一的署名和台词定位，场次序号不能当身份。 */
export function alignRecording(source: StudioLine[], target: StudioLine[], from: number, to: number) {
  const index = (lines: StudioLine[]) => {
    const map = new Map<string, number>();
    lines.forEach((line, i) => {
      const key = signature(line);
      map.set(key, map.has(key) ? -1 : i);
    });
    return map;
  };
  const signature = (line: StudioLine) => JSON.stringify([line.speaker ?? line.roleId, line.text.trim()]);
  const before = index(source),
    after = index(target);
  const match = (i: number) => {
    const key = signature(source[i]!);
    if (before.get(key) !== i) return;
    const j = after.get(key);
    return j !== undefined && j >= 0 ? j : undefined;
  };
  for (let i = from; i <= to && i < source.length; i++) {
    const j = match(i);
    if (j !== undefined) return { index: j, exact: i === from };
  }
  // 选区整段消失时先找同场仍保留的前后文，最后才尝试近邻。
  const candidates = source
    .flatMap((line, i) => {
      if (i >= from && i <= to) return [];
      const distance = i < from ? from - i : i - to;
      const same = source[from]?.scene === line.scene;
      if (!same && distance > 3) return [];
      const j = match(i);
      return j === undefined ? [] : [{ j, distance, same }];
    })
    .sort((a, b) => Number(b.same) - Number(a.same) || a.distance - b.distance);
  const first = candidates[0];
  if (!first) return;
  const scene = target[first.j]!.scene;
  return { index: first.same ? target.findIndex((line) => line.scene === scene) : first.j, exact: false };
}

/** 以下仅为离线演示。相同声音在同段重叠才提示，空间回响与普通环境音可以共存。 */
const examples = [
  { pattern: /雨声|小雨|细雨|下雨|密雨|大雨|远处的雨|窗外.*雨/, name: '雨声 · 小雨循环' },
  { pattern: /敲门|门响|叩门|轻敲|敲击/, name: '木门轻敲两下' },
  { pattern: /脚步|走路声|布鞋行走/, name: '石板路 · 布鞋行走' },
  { pattern: /雷声|打雷/, name: '远处的雷声' },
  { pattern: /风声|刮风/, name: '风声' },
];
export const soundExample = (text: string) => examples.find((item) => item.pattern.test(text));
export const sameSound = (a: string, b: string) =>
  Boolean(a && b && (a === b || examples.some((item) => item.pattern.test(a) && item.pattern.test(b))));
export const spaceEffect = (text: string) => /回响|混响|回声|空旷感|电话音|电话声|隔墙|空间感/.test(text);

export function directorNotes(lines: StudioLine[], rows: MixCue[][], focus: number) {
  const opening = lines[0];
  const scene = lines[focus]?.scene;
  const group = lines.flatMap((line, i) => (line.scene === scene && line.delivery.trim() ? [i] : []));
  if (!opening?.delivery.trim() || !group.length) return;
  const position = group.findIndex((i) => i >= focus);
  const start = Math.max(0, Math.min(position < 0 ? group.length - 1 : position, group.length - 2));
  const pair = group.slice(start, start + 2);
  const label = (line: StudioLine) => line.speaker || '第 ' + (lines.indexOf(line) + 1) + ' 句';
  const music = rows.flat().filter((cue) => cue.kind === 'bgm');
  const direction = (line: StudioLine) => {
    const text = line.delivery.trim().replace(/[。！]$/u, '');
    return text.length > 46 ? text.slice(0, 45) + '…' : text;
  };
  const ending = lines.at(-1)!;
  const outro =
    lines.length > 2 && ending.delivery.trim() && ending.delivery !== opening.delivery
      ? '到' + label(ending) + '收尾时，' + direction(ending) + '。'
      : '';
  const intro = label(opening) + '开场，' + direction(opening) + '。' + outro;
  const notes = pair
    .filter((i) => i !== 0 || lines[i]?.soundscape)
    .map((i) => {
      const line = lines[i]!;
      const wait = rows[i - 1]?.find((cue) => cue.kind === 'sfx' && cue.action === '等音效结束再接');
      return (
        (wait ? '等「' + wait.name + '」结束后，' : '') +
        label(line) +
        '说到「' +
        line.text.slice(0, 14).replace(/[，。！？、；]$/u, '') +
        (line.text.length > 14 ? '…' : '') +
        '」时，' +
        direction(line) +
        '。'
      );
    });
  if (lines[focus]?.soundscape) notes.push('随段录制 · ' + lines[focus].soundscape);
  return { intro: intro + (music.length ? '本集有 ' + music.length + ' 段配乐。' : ''), notes };
}
