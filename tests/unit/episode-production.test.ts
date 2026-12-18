import { describe, expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { useAppStore } from '@/stores';
import {
  auditionRanges,
  canSynthesize,
  checkEpisode,
  costLabel,
  matchesLine,
  patchLine,
  synthesisPlan,
  synthesizeLine,
} from '@/engine/episode-production';
import { createPresetWorkbenchState, SFX_LIBRARY_PRESETS } from '@/views/drama-workbench/mock-episode-script';

const example = () => {
  const store = useAppStore(createPinia());
  const drama = store.dramas.find((d) => d.episodes.length);
  if (!drama) throw new Error('缺少示例剧目');
  const cast = drama.characters;
  const state = createPresetWorkbenchState(drama.episodes[0], cast);
  return { state, cast, lines: state.lines };
};

describe('单集制作工作流', () => {
  it('角色存疑和审听结论独立，备注不影响结论，改正文后重新审听', () => {
    const { lines } = example();
    const line = lines[0];
    line.confidence = 0.5;
    patchLine(line, { review: 'approved' });
    patchLine(line, { note: '留出停顿' });
    expect(matchesLine(line, 'approved')).toBe(true);
    expect(matchesLine(line, 'flagged')).toBe(true);
    patchLine(line, { text: '更新对白' });
    expect(matchesLine(line, 'pending')).toBe(true);
    expect(matchesLine(line, 'approved')).toBe(false);
    expect(line.note).toBe('留出停顿');
    patchLine(line, { review: 'approved' });
    expect(line.review).toBeUndefined();
  });

  it('只改增益、语速或气口时复用音频，清空审听结论', () => {
    const { lines } = example();
    patchLine(lines[0], { review: 'approved' });
    patchLine(lines[0], { speed: 1.2, gapSec: 0.8 });
    expect(matchesLine(lines[0], 'review')).toBe(true);
    expect(synthesisPlan(lines).chars).toBe(0);
  });

  it('上下文试听不越界，连续审听跳过已通过和待合成', () => {
    const { lines } = example();
    const ranges = auditionRanges(lines, lines[1].id, 'context');
    expect(ranges.map((r) => r.id)).toEqual(lines.slice(0, 3).map((l) => l.id));
    expect(ranges[0].end).toBeCloseTo(lines[1].startSec);
    expect(auditionRanges(lines, lines[0].id, 'context')).toHaveLength(2);
    expect(auditionRanges(lines, lines[lines.length - 1].id, 'context')).toHaveLength(2);
    lines[1].review = 'approved';
    lines[2].audioState = 'pending';
    lines[3].review = 'rework';
    expect(auditionRanges(lines, lines[1].id, 'review')[0].id).toBe(lines[3].id);
    expect(auditionRanges(lines, lines[1].id, 'continuous')).toHaveLength(lines.length - 1);
    expect(auditionRanges(lines, lines[1].id, 'single')).toHaveLength(1);
  });

  it('增量费用按本次目标字符数计算，失败结果可重新合成', () => {
    const { lines, cast } = example();
    const line = lines[0];
    patchLine(line, { text: '风起了。' });
    expect(synthesisPlan(lines)).toMatchObject({ chars: 4, reuse: lines.length - 1, stale: 1 });
    expect(costLabel(4)).toBe('¥0.004');
    expect(canSynthesize(line, [])).toBe(false);
    expect(synthesizeLine(line, [])).toBe(false);
    expect(synthesisPlan(lines).retry).toBe(1);
    expect(synthesizeLine(line, cast)).toBe(true);
    expect(matchesLine(line, 'review')).toBe(true);
    expect(synthesisPlan(lines).targets).toHaveLength(0);
    expect(synthesisPlan(lines, true).targets).toHaveLength(lines.length);
  });

  it('未审听只提示，缺音、缺少绑定、缺素材阻止导出，能定位问题行', () => {
    const { state, cast, lines } = example();
    const inspect = () => checkEpisode(state, cast, SFX_LIBRARY_PRESETS);
    expect(inspect().every((i) => !i.blocking)).toBe(true);
    lines[0].audioState = 'failed';
    expect(inspect()).toContainEqual(expect.objectContaining({ id: lines[0].id, blocking: true, filter: 'failed' }));
    lines[0].audioState = 'ready';
    expect(checkEpisode(state, [], []).filter((i) => i.blocking).length).toBeGreaterThanOrEqual(2);
    lines.forEach((l) => {
      l.review = 'approved';
      l.confidence = undefined;
    });
    expect(inspect()).toEqual([]);
  });
});
