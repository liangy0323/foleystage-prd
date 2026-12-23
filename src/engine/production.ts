import { readSoundTags } from './sound-plan';
import type {
  DramaCharacter,
  DramaEpisode,
  DramaProject,
  Manuscript,
  Production,
  ReadingPart,
  StudioLine,
  StudioTake,
  VoiceActorOption,
} from '@/types';

/**
 * 只识别明确的章节标记。第一段包含书名与序言，原字符串和换行不变。
 */
const chapterHeading =
  /^[ \t\u3000]*(?:#{1,6}[ \t]+)?第[ \t]*[零〇一二三四五六七八九十百千万两\d]+[ \t]*([章节集回卷])(?:[ \t\u3000·:：、—-][^\r\n]*|(?<=章)[^。；\r\n]{1,36}。?)?[ \t]*\r?$/gmu;
export const readManuscript = (body: string): Manuscript => {
  const headings = [...body.matchAll(chapterHeading)];
  // 有章目时，卷名只作分组，不单独建集。仅有卷的作品仍保留原分段。
  const chapters = headings.filter((m) => m[1] !== '卷');
  const marks = chapters.length ? chapters : headings;
  const parts: ReadingPart[] = marks.map((m, i) => ({
    start: i === 0 ? 0 : m.index,
    end: marks[i + 1]?.index ?? body.length,
    title: m[0].trim().replace(/^#+\s*/, ''),
  }));
  if (!parts.length && body.trim()) parts.push({ start: 0, end: body.length, title: '未命名' });
  return { body, parts };
};

/**
 * 拆分仅作用于待制作部分，拒绝空段和截断字符。
 */
export const splitPart = (book: Manuscript, index: number, offset: number): boolean => {
  const part = book.parts[index];
  if (!part || part.episodeId || offset <= part.start || offset >= part.end || !Number.isInteger(offset)) return false;
  if (
    !book.body.slice(part.start, offset).trim() ||
    !book.body.slice(offset, part.end).trim() ||
    /[\uD800-\uDBFF]/.test(book.body.charAt(offset - 1))
  )
    return false;
  book.parts.splice(index + 1, 0, {
    start: offset,
    end: part.end,
    title: part.title + '（续）',
    excluded: part.excluded,
  });
  part.end = offset;
  return true;
};

/**
 * 只合并紧邻的未制作区间。
 */
export const mergePart = (book: Manuscript, index: number): boolean => {
  const a = book.parts[index],
    b = book.parts[index + 1];
  if (!a || !b || a.episodeId || b.episodeId || a.end !== b.start) return false;
  a.end = b.end;
  book.parts.splice(index + 1, 1);
  return true;
};

/** 保留上传内容和原始标记，仅在集名中移除重复的章号。 */
export const suggestedTitle = (title: string) =>
  title.replace(/^第[\s零〇一二三四五六七八九十百千万两\d]+[章节集回卷][\s·:：、—-]*/u, '').trim() || title;

/** 一次提交选中的分集。未选原文留在目录中，不自动准备剧本或配音。 */
export const confirmEpisodes = (work: Pick<DramaProject, 'id' | 'episodes'>, book: Manuscript) => {
  const pending = book.parts.filter((part) => !part.episodeId && !part.excluded);
  const episodes = pending.map((part, i): DramaEpisode => {
    const index = work.episodes.length + i + 1;
    return {
      id: 'ep-' + crypto.randomUUID(),
      dramaId: work.id,
      index,
      title: '第 ' + index + ' 集 · ' + (part.title.trim() || '未命名'),
      sourceText: book.body.slice(part.start, part.end),
      planned: true,
      status: 'draft',
      durationText: '00:00',
      lineCount: 0,
      flaggedCount: 0,
      estimatedCost: '',
      updatedAt: '刚刚创建',
    };
  });
  episodes.forEach((ep, i) => {
    pending[i]!.episodeId = ep.id;
  });
  work.episodes.push(...episodes);
  book.pendingReview = false;
  return episodes.length;
};

/**
 * 新人物只需名字。作品内单独维护长期记忆，音色属性来自全局库。
 */
export const newRole = (name: string, roleType: DramaCharacter['roleType'] = 'supporting'): DramaCharacter => ({
  id: crypto.randomUUID(),
  name,
  roleType,
  gender: 'neutral',
  ageGroup: 'young',
  color: 'var(--color-primary)',
  persona: '',
  relations: '',
  voiceId: '',
  voiceLabel: '',
  ttsEngine: '',
  memory: '',
  aliases: '',
  avatar: '',
});

/**
 * 音色更换只改角色的默认选择，不触碰历史录音。
 */
export const castVoice = (role: DramaCharacter, voice: VoiceActorOption): void => {
  role.voiceId = voice.id;
  role.voiceLabel = voice.label;
  role.ttsEngine = voice.provider;
};

/**
 * 首集和续集使用相同的样稿容器。模拟配戏只读取显式的说话人标记和括号提示。
 */
export const makeProduction = (draft: string): Production => ({
  draft,
  lines: [],
  takes: [],
  messages: [],
  selected: -1,
});

/**
 * 只在演播稿中略过独立章标题。保留整段输入和目录供作者核对。
 */
export const importedDraft = (text: string): string => {
  // 只给内置示例配一份事先写好的改编稿。用户输入仅排版，不伪造模型回复。
  const draft = text.startsWith(sampleChapter) ? sampleScript + text.slice(sampleChapter.length) : text;
  return draft.replace(chapterHeading, '').trim() || text;
};

/**
 * 明确署名且查无同名、别称的说话人自动加入阵容，同名候选仍留给作者决定。
 */
export const prepareCast = (draft: string, cast: DramaCharacter[]): StudioLine[] => {
  if (!cast.some((role) => role.roleType === 'narrator')) cast.unshift(newRole('旁白', 'narrator'));
  const lines = stageScript(draft, cast);
  for (const line of lines) {
    if (!line.speaker || line.roleId) continue;
    const matches = cast.filter((r) => matchesSpeaker(r, line.speaker!));
    if (matches.length > 1) continue;
    const role = matches[0] ?? newRole(line.speaker);
    if (!matches.length) cast.push(role);
    line.roleId = role.id;
  }
  return lines;
};
export const matchesSpeaker = (role: DramaCharacter, name: string) =>
  role.name === name || role.aliases?.split(/[，,、]/).some((alias) => alias.trim() === name);

/**
 * 离线排版演示，空行表示场次。无署名的引语保留疑问，交给作者就地指定。
 */
export const stageScript = (draft: string, cast: DramaCharacter[]): StudioLine[] => {
  const lines: StudioLine[] = [];
  const narrator = cast.find((r) => r.roleType === 'narrator');
  let scene = 0;
  for (const section of draft.trim().split(/\r?\n[ \t]*\r?\n+/)) {
    const pending: string[] = [];
    for (const raw of section.split(/\r?\n/)) {
      const lead = readSoundTags(raw.trim());
      pending.push(...lead.tags);
      const text = lead.body;
      if (!text) continue;
      const prefix = text.match(/^([^：:（）()「“。！？，、‘”\s]{1,12})(?:[（(]([^）)]+)[）)])?[:：]\s*(.+)$/u);
      const speaker = prefix?.[1]?.trim();
      const matches = speaker ? cast.filter((role) => matchesSpeaker(role, speaker)) : [];
      const role =
        speaker === '旁白'
          ? narrator
          : speaker
            ? matches.length === 1
              ? matches[0]
              : undefined
            : /[“「"]/.test(text)
              ? undefined
              : narrator;
      const { tags, body } = readSoundTags(prefix?.[3] ?? text);
      pending.push(...tags);
      if (!body) continue;
      lines.push({
        roleId: role?.id ?? '',
        speaker,
        text: body,
        scene,
        sound: pending.splice(0).join('、'),
        delivery: prefix?.[2]?.trim() ?? '',
      });
    }
    const last = lines.at(-1);
    if (last?.scene === scene && pending.length) last.sound = [last.sound, ...pending].filter(Boolean).join('、');
    scene++;
  }
  return lines;
};

export type IssueKind = 'speaker' | 'unbound' | 'unavailable' | 'delivery';
export interface StudioIssue {
  index: number;
  kind: IssueKind;
}

/** 每句独立检查，声音问题在汇总中按角色计一次。同句可以同时缺音色和演播指导。 */
export const reviewEpisode = (lines: StudioLine[], cast: DramaCharacter[], voices: Pick<VoiceActorOption, 'id'>[]) => {
  const roles = new Map(cast.map((role) => [role.id, role]));
  const available = new Set(voices.map((voice) => voice.id));
  const seen = new Set<string>();
  const report: StudioIssue[] = [];
  const pending: number[] = [];
  const byLine = lines.map((line, index) => {
    const role = roles.get(line.roleId);
    const flags: IssueKind[] = [];
    if (!role) flags.push('speaker');
    else if (!role.voiceId?.trim()) flags.push('unbound');
    else if (!available.has(role.voiceId)) flags.push('unavailable');
    if (!line.delivery?.trim()) flags.push('delivery');
    if (flags.length) pending.push(index);
    for (const kind of flags) {
      if (kind === 'unbound' || kind === 'unavailable') {
        if (seen.has(line.roleId)) continue;
        seen.add(line.roleId);
      }
      report.push({ index, kind });
    }
    return flags;
  });
  return { byLine, report, pending };
};

export const inspectEpisode = (...args: Parameters<typeof reviewEpisode>) => reviewEpisode(...args).report;

export const listIssues = (...args: Parameters<typeof reviewEpisode>) => [
  ...new Set(inspectEpisode(...args).map((issue) => issue.index)),
];

/**
 * 录制按场景估算。纯音效变更与默认换声不使已采用的人声失效。
 */
export const recordingScope = (lines: StudioLine[], take?: StudioTake): number[] => {
  const scenes = new Set<number>();
  lines.forEach((line, i) => {
    const before = take?.lines[i];
    if (
      !before ||
      before.text !== line.text ||
      before.roleId !== line.roleId ||
      before.delivery !== line.delivery ||
      before.scene !== line.scene
    )
      scenes.add(line.scene);
  });
  if (take && lines.length !== take.lines.length) lines.forEach((line) => scenes.add(line.scene));
  return lines.flatMap((line, i) => (scenes.has(line.scene) ? [i] : []));
};

/**
 * 离线样例用同一段故事演示叙述、对白、转场与配乐留白。
 */
export const sampleScript = `旁白（像在耳边讲一件亲历的怪事，声音放低，在“忽然”前停一拍）：【音效：雨声 · 小雨循环｜开场】夜里十一点，停了七年的钟，忽然走了。
林夏（屏住呼吸，轻声叫住周远，问到“楼上”时声音发紧）：你听……是不是楼上的钟？
周远（紧接林夏的问话，压着嗓子急促打断，重音落在“别”）：别上去。
林夏（没等他解释就追问，尾音扬起，带一点不服气）：为什么？

周远（犹豫片刻再开口，说到“亲手”时咬字变重，句尾收紧）：【BGM：雾巷残灯（低弦悬疑）｜淡入】那天，我亲手拆了它的发条。
旁白（放慢语速，压低声音，说完“楼上”留一拍，让人跟着听门外的动静）：【音效：木门轻敲两下｜句尾】【配乐淡出】楼上，有人敲了两下门。
林夏（像怕惊动门外的人，气声很轻，尾音微颤着上扬）：爸？`;

const sampleChapter =
  '第一章 午夜来客\n雨落在旧宅的瓦上。夜里十一点，楼上传来了钟声。\n林夏想上楼，周远却拦住了她。那座钟早在七年前就停了，发条是他亲手拆掉的。\n楼上传来两声熟悉的敲门声。林夏几乎不敢相信，是父亲回来了。';
export const sampleBook =
  sampleChapter + '\n\n第二章 留言\n旁白：门外空无一人。\n周远：这里有一封信。\n\n第三章 回声\n林夏：哥，你听见了吗？';

/**
 * 演示剧自带一段有明确场次和说话人的可核对配戏。
 */
export const sampleRain = `旁白（克制，稍慢）：【音效：屋内 · 窗外密雨｜开场】破庙檐角的雨水顺着残瓦砸落青石。
沈青梧（冷笑，咬重“三年”）：这把刀上一次见血，还是三年前的洛阳雪夜。
沈青梧（试探，放轻尾音）：陆大人，你来得比我想的晚了半柱香。
陆昭（沉声打断）：【音效：石板路 · 布鞋行走｜句前】门外不是官差。

陆昭（低声逼近）：【BGM：箭在弦上（低鼓推进）｜淡入】是当年从火场逃出去的那个活口。
老板娘（故作轻松）：【音效：酒壶落桌｜句中】【配乐停止】二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。`;
