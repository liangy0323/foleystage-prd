import type { DramaCharacter, Manuscript, StudioLine } from '@/types';
import { VOICE_CLONE_PREVIEW_MAX_CHARS, VOICE_DESIGN_PREVIEW_MIN_CHARS } from '@/utils/modules/voice-clone';
import { importedDraft, newRole, sampleBook, stageScript } from './production';

const sampleParts = sampleBook.split('\n\n');
const isSample = (excerpts: string[]) =>
  excerpts.length > 0 && excerpts.every((text) => sampleParts.includes(text.trim()));

/** 仅示例原稿带有预置的旁白风格。核对时编辑副本，确认前不修改作品。 */
export function draftNarrator(excerpts: string[], original?: DramaCharacter) {
  const narrator = original ? { ...original } : newRole('旁白', 'narrator');
  if (!narrator.persona && isSample(excerpts)) {
    narrator.persona = '像贴近听众讲旧宅里的亲身经历，声音放轻，讲到异响时收住尾音。';
  }
  return narrator;
}

/** 已配戏的单集按角色 ID 取词，初稿只看已选开篇。试镜不朗读演播指导和音效标记。 */
export function narratorAudition(narrator: DramaCharacter, sources: (string | StudioLine[])[]) {
  for (const source of sources) {
    const lines = typeof source === 'string' ? stageScript(importedDraft(source), [narrator]) : source;
    for (const line of lines) {
      if (line.roleId !== narrator.id) continue;
      const text = [...line.text.trim()];
      if (text.length >= VOICE_DESIGN_PREVIEW_MIN_CHARS && text.length <= VOICE_CLONE_PREVIEW_MAX_CHARS) {
        return line.text.trim();
      }
    }
  }
  return '';
}

/** 仅取已选原稿的开篇片段，避免一次性处理整本书。 */
export const openingExcerpts = (book: Manuscript) => {
  const excerpts: string[] = [];
  for (const part of book.parts) {
    if (part.excluded || part.episodeId) continue;
    excerpts.push(book.body.slice(part.start, Math.min(part.end, part.start + 4000)));
    if (excerpts.length === 3) break;
  }
  return excerpts;
};

export const castNames = (cast: DramaCharacter[]) =>
  new Set([
    '旁白',
    ...cast.flatMap((role) => [role.name, ...(role.aliases || '').split(/[，,、]/)]).map((name) => name.trim()),
  ]);

/** 离线原型只提供可核对的姓名线索。示例的性格描述由样稿预置。 */
export function suggestRoles(excerpts: string[], cast: DramaCharacter[] = []) {
  const source = excerpts.join('\n');
  const existing = castNames(cast);
  const found = new Map<string, { role: DramaCharacter; evidence: string; selected: boolean }>();
  const add = (name: string, line: string, persona = '', lead = false) => {
    if (existing.has(name) || found.has(name) || found.size >= 20) return;
    const start = Math.max(0, line.indexOf(name) - 12);
    const evidence = line.slice(start, start + 68);
    const role = newRole(name, lead ? 'lead' : 'unspecified');
    role.persona = persona;
    found.set(name, { role, evidence, selected: true });
  };
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (isSample(excerpts)) {
    for (const [name, persona] of [
      ['林夏', '敏锐、执着，遇到反常的事总想追问到底。对父亲的思念让她容易冲动。'],
      ['周远', '谨慎克制，习惯先保护身边的人。谈到旧宅的往事时，总有几分犹豫。'],
    ] as const) {
      const line = lines.find((text) => text.includes(name));
      if (line) add(name, line, persona, true);
    }
  }
  for (const line of lines) {
    const name = line.match(/^([\p{Script=Han}A-Za-z·]{1,10})(?:[（(][^）)]{1,30}[）)])?[：:]\s*\S/u)?.[1];
    if (
      name &&
      !/^(作者|书名|简介|内容简介|字数|声明|时间|地点|场景|音效|配乐|背景音乐|角色|第.+[章节集回卷]|https?)$/i.test(
        name
      )
    )
      add(name, line);
  }
  // 叙事文本只推荐反复出现且紧接人物动作或说话标记的姓名。
  const dialogue =
    /(?:^|[，。！？；”」])([\u4e00-\u9fa5]{2,3}?)(?=一听|一见|说完|说着|看在眼里|听闻|问道|叫道|望着|喊道|轻声|笑道|回答道)/gu;
  const pattern =
    /(?:^|[，。！？；”」])([赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦许何吕张孔曹严华金魏陶姜谢邹苏潘范彭鲁马方任袁唐薛雷贺汤罗郝安于傅齐康顾江段林钟徐邱高夏蔡田胡叶杜白萧司宋陆刘邓梁黄董郭程楚姚温莫柳小老][\u4e00-\u9fa5]{1,2}?)(?=低声|轻声|说道|笑道|问道|回道|喊道|开口|摇头|点头|皱|看着|望着|听到|不由|心中|说[：:“]|问[：:“])/gu;
  for (const line of lines) {
    for (const match of line.matchAll(dialogue)) {
      const name = match[1]!.replace(/^[那这](?=..$)/u, '');
      // “说着说着”等连续动词不是署名。非明确署名至少在选段中出现三次。
      if (line.startsWith(name + name, match.index + match[0].length - name.length)) continue;
      const second = source.indexOf(name, source.indexOf(name) + name.length);
      if (second !== -1 && source.includes(name, second + name.length)) add(name, line);
    }
    for (const match of line.matchAll(pattern)) {
      const name = match[1]!;
      if (source.indexOf(name) !== source.lastIndexOf(name)) add(name, line);
    }
  }
  return [...found.values()];
}

/** 角色初稿中的旁白是副本。确认后沿用原角色 ID，跳过则保持已有绑定。 */
export function applyReviewedRoles(cast: DramaCharacter[], roles: DramaCharacter[]) {
  const narrator = cast.find((role) => role.roleType === 'narrator');
  const reviewed = roles.find((role) => role.roleType === 'narrator');
  if (narrator && reviewed) Object.assign(narrator, reviewed, { id: narrator.id });
  if (!narrator) cast.unshift(reviewed ?? newRole('旁白', 'narrator'));
  cast.push(...roles.filter((role) => role.roleType !== 'narrator'));
  return cast;
}
