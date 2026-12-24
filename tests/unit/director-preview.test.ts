import { describe, expect, it } from '@rstest/core';
import { alignRecording, firstAudibleChange, sameSound, directorNotes } from '@/engine/director-preview';
import { sampleScript, stageScript } from '@/engine/production';
import { editMix, mixRows } from '@/engine/sound-plan';
import { restage } from '@/engine/performance';

describe('导演台引用、版本和独立声音', () => {
  const lines = stageScript(sampleScript, []);
  it('03 被删时用选区内仍保留的 04，不按旧的段号猜测', () => {
    const old = lines.filter((_, i) => i !== 2);
    old.unshift({ ...lines[0]!, text: '另一场的序幕' });
    expect(alignRecording(lines, old, 2, 4)).toEqual({ index: 3, exact: false });
    expect(alignRecording(lines, old, 5, 5)).toEqual({ index: 5, exact: true });
  });
  it('整段消失时查找共同上下文，重复短句和整场重写不误配', () => {
    const old = lines.filter((_, i) => i < 2 || i > 4);
    expect(alignRecording(lines, old, 2, 4)).toEqual({ index: 0, exact: false });
    expect(alignRecording(lines, [lines[3]!, lines[3]!], 3, 3)).toBeUndefined();
    expect(alignRecording(lines, stageScript('旁白：换场。', []), 2, 4)).toBeUndefined();
  });
  it('只换第六句敲门声，保留接话关系，回听起点不会误落在开场', () => {
    const row = mixRows(lines)[5]!;
    const j = row.findIndex((c) => c.kind === 'sfx');
    const next = editMix(lines, 5, j, { ...row[j]!, name: '轻敲两下' })!;
    expect(mixRows(next)[5]![j]?.action).toBe('等音效结束再接');
    expect(firstAudibleChange(lines, next)).toBe(5);
    expect(directorNotes(next, mixRows(next), 6)?.notes.join('')).toContain('轻敲两下');
  });
  it('场景声音和独立声音只对相似的内容提醒', () => {
    expect(sameSound('窗外的雨声很轻', '雨声 · 小雨循环')).toBe(true);
    expect(sameSound('旧宅有回响', '远处的雷声')).toBe(false);
    expect(directorNotes(lines, [], 1)?.intro).not.toContain('配乐');
  });
  it('编辑其他台词之后仍保留本句手改提示', () => {
    const directed = lines.map((l, i) => (i === 2 ? { ...l, manualDelivery: true, delivery: '压低声音' } : l));
    const next = restage(stageScript('旁白：开场。\n' + sampleScript, []), lines, directed);
    expect(next[3]).toMatchObject({ manualDelivery: true, delivery: '压低声音' });
  });
});
