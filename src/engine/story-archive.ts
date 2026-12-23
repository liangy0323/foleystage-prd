import type { DramaCharacter, DramaProject, Manuscript } from '@/types';
import { sampleBook } from './production';

/** 原型只整理已经提供的材料。演示作品附带编剧稿，其他原稿只引用可核对的内容。 */
export const sampleSummary = '相隔七年，林夏和周远重返旧宅。早已拆掉发条的挂钟突然走动，门外响起熟悉的敲门声。';

const plain = (text: string) =>
  text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/([\\`*_<>[\]#|])/g, '\\$1');

interface ArchiveSource {
  book?: Manuscript;
  research?: string;
  description?: string;
  firstEpisode?: string;
}

export function initialArchive({ book, research, description, firstEpisode }: ArchiveSource) {
  const selected = book?.parts.filter((p) => !p.excluded);
  const parts = selected?.length ? selected : (book?.parts ?? []);
  const source = (book?.body || firstEpisode)?.slice(0, 4000);
  const sample =
    book?.body === sampleBook || research === sampleSummary || firstEpisode?.trim() === sampleBook.split('\n\n')[0];
  const sections: string[] = [];
  const summary = research?.trim() || description?.trim();
  if (sample) {
    sections.push(
      '## 故事主线\n\n' + plain(summary || sampleSummary),
      '## 人物关系\n\n林夏认出了父亲敲门的节奏，执意上楼。周远亲手拆过挂钟的发条，他比林夏更清楚，这座钟不可能自己走动。',
      '## 悬念与伏笔\n\n七年前，周远为什么要让钟停下来？让钟声和敲门声先后出现，暂时不解释两者的联系。'
    );
  } else {
    if (summary) sections.push('## 故事概述\n\n' + plain(summary));
    const opening = source
      ?.split(/\r?\n/)
      .map((s) => s.trim())
      .find((s) => s.length >= 12 && !/^(声明|作者|书名|字数|\[|第.{1,8}[章回集卷]|---)/.test(s));
    if (opening && !parts.length)
      sections.push('## 原稿开篇\n\n' + plain(opening.slice(0, 180)) + (opening.length > 180 ? '…' : ''));
  }
  if (parts.length && book) {
    const opening = parts.slice(0, 5).map((part) => {
      const name = plain(part.title || '未命名');
      if (sample) return name;
      const excerpt = book.body
        .slice(part.start, Math.min(part.end, part.start + 1600))
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => s.length >= 12 && !/^(声明|作者|书名|字数|\[|第.{1,8}[章回集卷]|---|《|用户上传)/.test(s));
      return (
        '- **' + name + '**' + (excerpt ? '　' + plain(excerpt.slice(0, 80)) + (excerpt.length > 80 ? '…' : '') : '')
      );
    });
    sections.push('## 开篇脉络\n\n' + opening.join(sample ? '　→　' : '\n'));
  }
  if (!sections.length && source?.trim()) sections.push('## 原稿开篇\n\n' + plain(source.slice(0, 180)));
  return sections.join('\n\n');
}

/** 初次确认角色时，补入作者选中的人物，旁白与音色由角色管理独立维护。 */
export function withArchiveCast(archive: string, cast: DramaCharacter[]) {
  if (!archive || archive.includes('## 人物关系')) return archive;
  const names = cast
    .filter((role) => role.roleType !== 'narrator')
    .map((role) => '- **' + plain(role.name) + '**' + (role.persona ? '　' + plain(role.persona) : ''));
  return names.length ? archive + '\n\n## 出场人物\n\n' + names.join('\n') : archive;
}

/** 已采纳的大纲始终优先。旧原型遗漏存档时，从已有资料恢复一次。 */
export function recoverArchive(
  work: Pick<DramaProject, 'worldBible' | 'manuscripts' | 'episodes' | 'characters' | 'description'>
) {
  if (work.worldBible?.trim() || (!work.manuscripts?.length && !work.episodes.length && !work.description?.trim()))
    return;
  work.worldBible = withArchiveCast(
    initialArchive({
      research: work.description === sampleSummary ? sampleSummary : undefined,
      description: work.description,
      book: work.manuscripts?.[0],
      firstEpisode: work.episodes[0]?.sourceText,
    }),
    work.characters
  );
}

/** 离线交互稿。示例通过预置改编段落演示调整，聊天指示以纯文本保留在待采纳版。 */
export function reviseArchive(base: string, request: string, style?: 'hook' | 'dialogue') {
  const lines = base.split('\n');
  const isClock = base.includes('周远') && base.includes('挂钟');
  const change =
    style === 'hook'
      ? isClock
        ? '先从空屋里的一声钟响切入。林夏刚要上楼，周远拦住她，直到此时才说出七年前是他亲手拆了发条。'
        : '开场先让听众听见异常动静，跟着人物的反应进入现场。等第一个冲突出现，再交代事件的前因。'
      : style === 'dialogue'
        ? isClock
          ? '删去解释挂钟来历的旁白。林夏追问“你怎么知道它不会响？”，周远沉默一拍，才承认自己拆过发条。'
          : '把背景交代拆进人物之间的一次追问和一次回避。只在转场或听众无法从对白判断地点时保留旁白。'
        : plain(request);
  const label = style === 'hook' ? '开场悬念' : style === 'dialogue' ? '对白设计' : '创作意图';
  const heading = '## 改编方向';
  const section = lines[0] === heading;
  const line = '- **' + label + '**　' + change;
  const current = section ? lines.findIndex((value) => value.startsWith('- **' + label + '**　')) : -1;
  if (!section) lines.unshift(heading, '', line, '');
  else if (current >= 0 && style) lines[current] = line;
  else if (!lines.includes(line)) lines.splice(2, 0, line);
  return {
    draft: lines.join('\n'),
    reply: style
      ? change
      : '已把这轮要求整理到左侧的「改编方向」，原有设定保留。可以继续提想法，或对照当前版本后再决定。',
  };
}
