import { describe, expect, it } from '@rstest/core';
import {
  confirmEpisodes,
  suggestedTitle,
  importedDraft,
  listIssues,
  inspectEpisode,
  reviewEpisode,
  mergePart,
  newRole,
  prepareCast,
  readManuscript,
  recordingScope,
  sampleScript,
  sampleBook,
  splitPart,
  stageScript,
} from '@/engine/production';
import { openingExcerpts, suggestRoles } from '@/engine/role-suggestions';
import { planSounds, withoutMusic } from '@/engine/sound-plan';
import type { DramaEpisode, StudioTake } from '@/types';

describe('同一部作品的原稿、角色与连续表演', () => {
  it('角色候选只读所选开篇，不改动原稿、已有角色或音色', () => {
    const book = readManuscript(
      '第一章门外？\n李叔：回家。\n第二章你，不配！\n旁白：雨停了。\n小夏：好。\n周远：慢点。\n周远：等我。\n第三章散场。\n' +
        '甲'.repeat(4500) +
        '\n第四章再见\n乙。\n第五章明天\n陈方：在吗？'
    );
    expect(book.parts).toHaveLength(5);
    book.parts[0]!.excluded = true;
    const cast = [{ ...newRole('林夏'), aliases: '小夏', voiceId: 'original' }];
    const excerpts = openingExcerpts(book);
    expect(excerpts).toHaveLength(3);
    expect(excerpts[1]).toHaveLength(4000);
    const candidates = suggestRoles(excerpts, cast);
    expect(candidates.map((c) => c.role.name)).toEqual(['周远']);
    expect(candidates[0]?.role.voiceId).toBe('');
    expect(candidates[0]?.role.roleType).toBe('unspecified');
    expect(candidates[0]?.evidence).toContain('慢点');
    expect(cast.map((c) => c.voiceId)).toEqual(['original']);
    expect(book.parts.every((p) => !p.episodeId)).toBe(true);
  });

  it('示例可预览角色性格，未确认的角色不写入阵容', () => {
    const candidates = suggestRoles(openingExcerpts(readManuscript(sampleBook)));
    expect(candidates.map((c) => c.role.name)).toEqual(['林夏', '周远']);
    expect(candidates.every((c) => c.role.persona && !c.role.voiceId)).toBe(true);
    const cast = [newRole('旁白', 'narrator')];
    expect(stageScript(sampleScript, cast)[1]?.roleId).toBe('');
    expect(cast).toHaveLength(1);
    expect(suggestRoles(['窗外下起了雨。'])).toEqual([]);
    const prose = '那陈叔说着走了过来。陈叔一听就笑了。陈叔说着说着停了下来。';
    expect(suggestRoles([prose]).map((item) => item.role.name)).toEqual(['陈叔']);
  });

  it('保留前言和换行，合并两章后能从下一章接续', () => {
    const input = '书名\r\n前言\r\n第一章 开场\r\n甲。\r\n第二章 续集\r\n乙。\r\n第三章 散场\r\n丙。';
    const book = readManuscript(input);
    expect(book.parts).toHaveLength(3);
    expect(mergePart(book, 0)).toBe(true);
    expect(book.parts.map((p) => book.body.slice(p.start, p.end)).join('')).toBe(input);
    const first = book.parts[0]!;
    expect(importedDraft(input.slice(first.start, first.end))).not.toContain('第二章');
    first.episodeId = 'ep';
    expect(splitPart(book, 0, 2)).toBe(false);
    expect(mergePart(book, 0)).toBe(false);
    expect(book.parts[1]?.title).toBe('第三章 散场');
  });
  it('只把独立章标题作为切点，示例改编稿与原稿可对照', () => {
    expect(readManuscript('第一章 回家\n第一回见面时，我们都还小。\n第二天，天晴。').parts).toHaveLength(1);
    const book = readManuscript(sampleBook);
    const first = book.body.slice(0, book.parts[0]!.end);
    expect(importedDraft(first)).toBe(sampleScript);
    expect(first).toContain('雨落在旧宅');
    expect(book.body).toBe(sampleBook);
  });
  it('无目录允许光标分集，不切断字符，不制造空集', () => {
    const book = readManuscript('甲🌙乙');
    expect(splitPart(book, 0, 2)).toBe(false);
    expect(splitPart(book, 0, 3)).toBe(true);
    expect(book.parts.map((p) => book.body.slice(p.start, p.end))).toEqual(['甲🌙', '乙']);
    expect(readManuscript(' ').parts).toHaveLength(0);
  });
  it('配乐按段延续，音效留在本句，声音标注不进入台词', () => {
    const cast = [newRole('周远')];
    const lines = stageScript(
      '【BGM：夜雨｜淡入】\n周远（轻声）：【音效：脚步｜句前】别去。\n周远：听。\n【音效：敲门】【配乐淡出】周远：是谁？\n周远：嘘。',
      cast
    );
    expect(lines.map((line) => line.text)).toEqual(['别去。', '听。', '是谁？', '嘘。']);
    expect(lines.every((line) => line.roleId === cast[0]?.id)).toBe(true);
    expect(lines[0]?.delivery).toBe('轻声');
    const plan = planSounds(lines);
    expect(plan.effects).toBe(2);
    expect(plan.segments).toBe(1);
    expect(plan.rows.map((row) => row.map((cue) => [cue.name, cue.action]))).toEqual([
      [
        ['夜雨', '淡入'],
        ['脚步', '句前'],
      ],
      [['夜雨', '延续']],
      [
        ['敲门', ''],
        ['夜雨', '淡出'],
      ],
      [],
    ]);
    const dry = lines.map((line) => ({ ...line, sound: withoutMusic(line.sound) }));
    expect(planSounds(dry)).toMatchObject({ effects: 2, segments: 0 });
    expect(recordingScope(dry, { lines, voices: [], draft: '', duration: 20 })).toEqual([]);
  });

  it('换场不延续上一段音乐，旧版混合标记去掉配乐后保留拟音', () => {
    const lines = stageScript('【配乐轻入】旁白：天黑了。\n\n旁白：第二天。', []);
    expect(planSounds(lines).rows[1]).toEqual([]);
    expect(withoutMusic('酒壶落桌，弦乐停')).toBe('酒壶落桌');
  });

  it('只提示出场者缺声，旁白独立，别名重名需要确认', () => {
    const roles = [newRole('旁白', 'narrator'), newRole('后来者')];
    const lines = prepareCast(sampleScript, roles);
    expect(roles.map((r) => r.name)).toEqual(['旁白', '后来者', '林夏', '周远']);
    expect(listIssues(lines, roles, [])).toEqual([0, 1, 2]);
    expect(lines[0]?.roleId).toBe(roles[0]?.id);
    roles[2]!.aliases = '夏夏，小夏';
    expect(prepareCast('小夏：在。', roles)[0]?.roleId).toBe(roles[2]?.id);
    roles[3]!.aliases = '小夏';
    expect(prepareCast('小夏：在。', roles)[0]?.roleId).toBe('');
    expect(roles).toHaveLength(4);
  });
  it('复检按台词检查归属，按本集出场人物检查音色，修正后不保留旧问题', () => {
    const narrator = newRole('旁白', 'narrator');
    const lead = { ...newRole('小安'), voiceId: 'missing' };
    const cast = [narrator, lead, newRole('未出场')];
    const lines = stageScript('夜深了。\n小安：你听。\n“什么？”\n小安：嘘。\n“有人吗？”', cast);
    for (const line of lines) line.delivery = '压低声音';
    const voices = [{ id: 'present' }];
    expect(inspectEpisode(lines, cast, voices)).toEqual([
      { kind: 'unbound', index: 0 },
      { kind: 'unavailable', index: 1 },
      { kind: 'speaker', index: 2 },
      { kind: 'speaker', index: 4 },
    ]);
    narrator.voiceId = lead.voiceId = 'present';
    lines[2]!.roleId = lines[4]!.roleId = lead.id;
    expect(inspectEpisode(lines, cast, voices)).toEqual([]);
    expect(inspectEpisode(lines, cast, [])).toEqual([
      { kind: 'unavailable', index: 0 },
      { kind: 'unavailable', index: 1 },
    ]);
  });
  it('逐句校验同时缺声、缺演播指导的台词，音色按角色汇总，补完一项仍需检查其他项', () => {
    const actor = { ...newRole('林夏'), memory: '一贯轻声' };
    const cast = [actor];
    const lines = stageScript('林夏（说得急，尾音放轻）：等一下。\n林夏：别开门。\n“谁在那？”', cast);
    const voices = [{ id: 'v1' }];
    expect(lines[1]!.delivery).toBe('');
    const initial = reviewEpisode(lines, cast, voices);
    expect(initial.byLine).toEqual([['unbound'], ['unbound', 'delivery'], ['speaker', 'delivery']]);
    expect(initial.report.filter((item) => item.kind === 'unbound')).toHaveLength(1);
    expect(initial.pending).toEqual([0, 1, 2]);
    actor.voiceId = 'v1';
    lines[1]!.delivery = '   ';
    expect(reviewEpisode(lines, cast, voices).pending).toEqual([1, 2]);
    lines[1]!.delivery = '轻声，收住尾音';
    lines[2]!.roleId = actor.id;
    expect(reviewEpisode(lines, cast, voices).pending).toEqual([2]);
    lines[2]!.delivery = '惊讶地追问';
    expect(reviewEpisode(lines, cast, voices).pending).toEqual([]);
    expect(reviewEpisode(lines, cast, []).pending).toEqual([0, 1, 2]);
  });
  it('同段返录，单改配乐复用所有人声', () => {
    const lines = stageScript(sampleScript, []);
    const take: StudioTake = { lines, draft: sampleScript, voices: [], duration: 18 };
    const adjusted = lines.map((line) => ({ ...line, sound: '' }));
    expect(recordingScope(adjusted, take)).toEqual([]);
    adjusted[1]!.delivery = '留出气口';
    expect(recordingScope(adjusted, take)).toEqual([1, 2, 3, 4]);
    expect(take.lines[1]?.delivery).toContain('屏住呼吸');
  });
});

describe('自带原稿批量建集', () => {
  it('按章预建，原稿、选集和剧本互相独立', () => {
    const book = readManuscript('第一卷 暮色\r\n第一章夜雨\r\n甲\r\n## 第二章 后记\r\n乙\r\n第三章 重逢\r\n丙');
    expect(book.parts.map((p) => suggestedTitle(p.title))).toEqual(['夜雨', '后记', '重逢']);
    const work = { id: 'test', episodes: [] as DramaEpisode[] };
    book.parts[1]!.excluded = true;
    book.parts[2]!.title = '新标题';
    book.pendingReview = true;
    expect(confirmEpisodes(work, book)).toBe(2);
    expect(book.pendingReview).toBe(false);
    expect(work.episodes[1]).toMatchObject({
      index: 2,
      title: '第 2 集 · 新标题',
      sourceText: '第三章 重逢\r\n丙',
      stage: 'planned',
    });
    expect(work.episodes[0]?.production).toBeUndefined();
    expect(book.parts[1]?.episodeId).toBeUndefined();
    expect(confirmEpisodes(work, book)).toBe(0);
    expect(work.episodes).toHaveLength(2);
  });
  it('全选按完整目录建集，不受一页 50 项限制', () => {
    const book = readManuscript(
      Array.from({ length: 1200 }, (_, i) => '第 ' + (i + 1) + ' 章 起风\n夜深了。').join('\n')
    );
    const work = { id: 'full', episodes: [] as DramaEpisode[] };
    expect(confirmEpisodes(work, book)).toBe(1200);
    expect(work.episodes.map((ep) => ep.sourceText).join('')).toBe(book.body);
    expect(work.episodes[1199]?.id).toBe(book.parts[1199]?.episodeId);
  });
});
