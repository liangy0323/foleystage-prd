import { describe, expect, it } from '@rstest/core';
import {
  directSoundscape,
  performanceBlocks,
  restage,
  mixChanged,
  recordedVoices,
  recordingScope,
} from '@/engine/performance';
import { stageScript, importedDraft, sampleChapter, sampleScript } from '@/engine/production';
import { editMix, mixRows, cueEnd } from '@/engine/sound-plan';
import type { StudioLine, StudioTake } from '@/types';

const record = (lines: StudioLine[]): StudioTake => ({
  draft: sampleScript,
  lines,
  voices: lines.map((l) => l.speaker ?? ''),
  duration: 21,
});

describe('导演台按连录段复用人声', () => {
  it('整段对戏不断开，旁白、换场和第四个角色另起一段', () => {
    const groups = (text: string) => performanceBlocks(stageScript(text, [])).map((b) => [b.start, b.end]);
    expect(groups(sampleScript)).toEqual([
      [0, 0],
      [1, 4],
      [5, 5],
      [6, 6],
    ]);
    expect(groups('甲：一\n乙：二\n丙：三\n乙：四\n丁：五\n\n丁：六')).toEqual([
      [0, 3],
      [4, 4],
      [5, 5],
    ]);
    expect(importedDraft(sampleChapter, '忠实演播')).toContain('雨落在旧宅的瓦上');
    expect(importedDraft(sampleChapter, '有声剧改编')).toBe(sampleScript);
  });

  it('改一句演法或从第 5 句手动拆段，只需重录第 2–5 句', () => {
    const lines = stageScript(sampleScript, []);
    const take = record(lines);
    for (const patch of [{ delivery: '哽咽' }, { breakBefore: true }]) {
      const edited = lines.map((l, i) => (i === 4 ? { ...l, ...patch } : l));
      expect(recordingScope(edited, take)).toEqual([1, 2, 3, 4]);
    }
  });

  it('插入开场不影响后面的段，重复内容不会误用同一条录音', () => {
    const lines = stageScript(sampleScript, []);
    const take = record(lines);
    const next = stageScript('旁白：序幕。\n\n' + sampleScript, []);
    expect(recordingScope(next, take)).toEqual([0]);
    const second = performanceBlocks(next)[2]!;
    expect(recordedVoices(take).get(second.key)).toEqual(['林夏', '周远', '林夏', '周远']);
    expect(recordingScope([...lines, ...lines], take)).toEqual([7, 8, 9, 10, 11, 12, 13]);
  });

  it('场景声音仅使对应连录段失效，移除后恢复，拆段保留原有描述', () => {
    const lines = stageScript(sampleScript, []);
    const take = record(lines);
    const group = performanceBlocks(lines)[1]!;
    const directed = directSoundscape(lines, group, ' 远处风声 ');
    expect(recordingScope(directed, take)).toEqual([1, 2, 3, 4]);
    expect(directed[1]?.soundscape).toBe('远处风声');
    expect(lines[1]?.soundscape).toBeUndefined();
    expect(recordingScope(directSoundscape(directed, group, ''), take)).toEqual([]);
    directed[4]!.breakBefore = true;
    const shifted = restage(stageScript(sampleScript, []), lines, directed);
    expect(shifted[4]?.soundscape).toBe('远处风声');
    expect(shifted[5]?.soundscape).toBeUndefined();
    expect(performanceBlocks(shifted)).toHaveLength(5);
  });

  it('重排时保留手调音效、配乐终点和拆段，作者重新写入的演法优先', () => {
    const lines = stageScript(sampleScript, []);
    const changed = editMix(lines, 5, 0, { kind: 'sfx', name: '两声轻敲', action: '句尾' })!;
    changed[4]!.breakBefore = true;
    const draft = sampleScript.replace('旁白（放慢语速', '林夏：停。\n旁白（放慢语速');
    const shifted = restage(stageScript(draft, []), lines, changed);
    expect(shifted[4]?.breakBefore).toBe(true);
    expect(shifted[4]?.cues?.[0]?.length).toBe(3);
    expect(shifted[6]?.cues?.[0]?.name).toBe('两声轻敲');
    const updated = restage(
      stageScript(sampleScript.replace('像怕惊动门外的人，气声很轻，尾音微颤着上扬', '低声'), []),
      lines,
      changed
    );
    expect(updated[6]?.delivery).toBe('低声');
  });

  it('配乐独立跨段，调整强度、移除音效或移动落点均不需要返录', () => {
    const lines = stageScript(sampleScript, []);
    const take = record(lines);
    const music = mixRows(lines)[4]![0]!;
    expect(music).toMatchObject({ kind: 'bgm', length: 2, exit: '淡出' });
    expect(cueEnd(4, music, lines.length)).toBe(5);
    const quiet = editMix(lines, 4, 0, { ...music, level: '轻衬', length: 4 }, 2)!;
    expect(mixRows(quiet)[2]![0]?.level).toBe('轻衬');
    expect(editMix(quiet, 5, -1, music)).toBeUndefined();
    const removed = editMix(quiet, 5, 0)!;
    expect(mixRows(removed)[5]).toEqual([]);
    expect(mixRows(lines)[5]![0]?.name).toBe('木门轻敲两下');
    expect(recordingScope(removed, take)).toEqual([]);
    expect(mixChanged(removed, take)).toBe(true);
    expect(mixChanged(lines, take)).toBe(false);
  });
});
