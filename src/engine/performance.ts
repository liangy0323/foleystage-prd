import type { PerformanceBlock, StudioLine, StudioTake } from '@/types';

/** 离线预估用于段落试听与进度。实际时长和费用不能从字数换算。 */
export const performanceBlocks = (lines: StudioLine[]) => {
  const blocks: PerformanceBlock[] = [];
  let voices = new Set<string>();
  let length = 0;
  const repeats = new Map<string, number>();
  let start = 0;
  let duration = 0;
  const close = (end: number) => {
    const content = JSON.stringify(
      lines
        .slice(start, end + 1)
        .map((l) => [l.roleId, l.speaker, l.text, l.delivery, ...(l.soundscape ? [l.soundscape] : [])])
    );
    const ordinal = repeats.get(content) ?? 0;
    repeats.set(content, ordinal + 1);
    blocks.push({ start, end, duration, key: ordinal + '-' + content });
    start = end + 1;
    voices = new Set();
    duration = length = 0;
  };
  lines.forEach((line, i) => {
    const prev = lines[i - 1];
    const who = line.roleId || line.speaker || '';
    const seconds = Math.max(2, Math.ceil(line.text.length / 4));
    const size = line.text.length + line.delivery.length + (line.speaker?.length ?? 0) + 12;
    if (
      prev &&
      (line.breakBefore ||
        line.scene !== prev.scene ||
        line.soundscape !== prev.soundscape ||
        (prev.speaker === '旁白') !== (line.speaker === '旁白') ||
        (voices.size >= 3 && !voices.has(who)) ||
        duration + seconds > 90 ||
        length + size > 2800)
    )
      close(i - 1);
    if (!voices.size) length += line.soundscape?.length ?? 0;
    voices.add(who);
    duration += seconds;
    length += size;
  });
  if (lines.length) close(lines.length - 1);
  return blocks;
};

/** 将场景声音限定在当前连录段，手动拆段后两侧继承原描述。 */
export const directSoundscape = (lines: StudioLine[], block: PerformanceBlock, prompt: string) =>
  lines.map((line, i) =>
    i >= block.start && i <= block.end ? { ...line, soundscape: prompt.trim() || undefined } : line
  );

/** 用录制内容与段边界关联上一次录音。即使前面插入新场，也能沿用后面已录好的声线。 */
export const recordedVoices = (take?: StudioTake) =>
  new Map(
    performanceBlocks(take?.lines ?? []).map((block) => [block.key, take!.voices.slice(block.start, block.end + 1)])
  );

export const blockIndices = (block: PerformanceBlock) =>
  Array.from({ length: block.end - block.start + 1 }, (_, i) => block.start + i);

export const recordingScope = (lines: StudioLine[], take?: StudioTake) => {
  const existing = recordedVoices(take);
  return performanceBlocks(lines)
    .filter((block) => !existing.has(block.key))
    .flatMap(blockIndices);
};

/** 已有段落调序或裁掉一整段也需要重新混音。 */
export const mixChanged = (lines: StudioLine[], take: StudioTake) =>
  lines.length !== take.lines.length ||
  lines.some((line, i) => {
    const before = take.lines[i]!;
    return (
      line.text !== before.text ||
      line.roleId !== before.roleId ||
      line.delivery !== before.delivery ||
      line.scene !== before.scene ||
      line.soundscape !== before.soundscape ||
      line.sound !== before.sound ||
      JSON.stringify(line.cues) !== JSON.stringify(before.cues)
    );
  });

/** 重排剧本时按前后未改的台词对齐，防止在开场插一句就清空后面的手动配戏和混音。 */
export const restage = (parsed: StudioLine[], original: StudioLine[], directed: StudioLine[]) => {
  const delta = parsed.length - original.length;
  const matches = (i: number, j: number) =>
    parsed[i]?.text === original[j]?.text && parsed[i]?.speaker === original[j]?.speaker;
  let prefix = 0;
  let tail = parsed.length;
  while (prefix < Math.min(parsed.length, original.length) && matches(prefix, prefix)) prefix++;
  while (tail > prefix && tail - delta > prefix && matches(tail - 1, tail - delta - 1)) tail--;
  return parsed.map((line, i) => {
    if (delta && i >= prefix && i < tail) return line;
    const j = i >= tail ? i - delta : i;
    const prev = directed[j];
    const source = original[j];
    if (!prev || !source || line.speaker !== source.speaker) return line;
    if (prev.roleId && (line.speaker || line.text === source.text)) line.roleId = prev.roleId;
    if (line.delivery === source.delivery) {
      line.delivery = prev.delivery;
      if (prev.manualDelivery) line.manualDelivery = true;
    }
    if (line.sound === source.sound) {
      line.sound = prev.sound;
      line.cues = prev.cues?.map((cue) => {
        if (!delta || i >= prefix || cue.kind !== 'bgm' || !cue.length || i + cue.length <= prefix) return cue;
        // 跨越增删位置的音乐仍收在原来的末句，删除了末句时收在切口前。
        return { ...cue, length: i + cue.length <= tail - delta ? prefix - i : cue.length + delta };
      });
    }
    line.breakBefore = prev.breakBefore;
    line.soundscape = prev.soundscape;
    return line;
  });
};
