import { describe, expect, it } from '@rstest/core';
import { newRole, readManuscript, sampleBook } from '@/engine/production';
import { applyReviewedRoles } from '@/engine/role-suggestions';
import { initialArchive, recoverArchive, reviseArchive, sampleSummary, withArchiveCast } from '@/engine/story-archive';

describe('自带原稿的故事档案', () => {
  it('仅确认搜索资料，或导入后跳过分集，都有首版可读', () => {
    expect(initialArchive({ research: sampleSummary })).toContain('## 人物关系');
    const book = readManuscript('第一章 门外\n李叔：白天有人来找过你，说是你的老同学。');
    book.pendingReview = true;
    const first = initialArchive({ book });
    expect(first).toContain('老同学');
    expect(withArchiveCast(first, [newRole('旁白', 'narrator'), newRole('李叔')])).toContain('**李叔**');
    expect(withArchiveCast(first, [newRole('旁白', 'narrator')])).toBe(first);
    expect(initialArchive({})).toBe('');
  });

  it('多轮调整只改变预览，重新加载时已有大纲优先', () => {
    const work = {
      worldBible: '',
      description: '',
      characters: [],
      manuscripts: [readManuscript(sampleBook)],
      episodes: [],
    };
    recoverArchive(work);
    const first = work.worldBible;
    expect(first).toContain('故事主线');
    const preview = reviseArchive(first, '把悬念提前', 'hook');
    const more = reviseArchive(preview.draft, '少用旁白', 'dialogue');
    expect(more.draft).toContain('开场悬念');
    expect(more.draft).toContain('对白设计');
    expect(work.worldBible).toBe(first);
    work.worldBible = more.draft;
    recoverArchive(work);
    expect(work.worldBible).toBe(more.draft);
    expect(work.manuscripts[0]!.body).toBe(sampleBook);
  });

  it('跳过时保持已有旁白，确认换声后沿用同一角色', () => {
    const narrator = { ...newRole('旁白', 'narrator'), voiceId: 'old' };
    const cast = [narrator];
    const id = narrator.id;
    applyReviewedRoles(cast, []);
    expect(narrator.voiceId).toBe('old');
    applyReviewedRoles(cast, [{ ...newRole('旁白', 'narrator'), voiceId: 'next' }, newRole('林夏')]);
    expect(cast).toHaveLength(2);
    expect(narrator.id).toBe(id);
    expect(narrator.voiceId).toBe('next');
    expect(applyReviewedRoles([], [])[0]?.roleType).toBe('narrator');
  });
});
