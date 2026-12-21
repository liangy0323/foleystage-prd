import type {
  MiniMaxScriptEmotion,
  NovelChapter,
  NovelChapterScript,
  NovelChapterScriptCue,
  NovelCharacter,
  NovelDimensionCheckItem,
  NovelPov,
  NovelProject,
  NovelThreadLink,
} from '@/types';

/**
 * 内置精简版 MiniMax Speech 2.8 剧本规范（本地权威真源摘要，仅在生成/聊剧本时注入 Agent）
 */
export const MINIMAX_SCRIPT_SPEC_RULES: ReadonlyArray<{ title: string; detail: string }> = [
  {
    title: '9 个合法情绪枚举（不含 whisper）',
    detail:
      '仅允许 calm / happy / sad / angry / fearful / disgusted / surprised / fluent / neutral；压低气声改用语气词与发声力度。',
  },
  {
    title: '19 个行内语气词 · 句中拐点法则',
    detail: '将 (sighs)、(chuckle)、(breath)、(pant) 等语气词放在句中停顿拐点而非句首，避免“先播音效再念词”的割裂感。',
  },
  {
    title: '<#x#> 停顿防切碎约束',
    detail: '仅在情绪停顿或戏剧留白处使用 <#0.3#>～<#0.8#> 气口停顿；同一角色连续动作与对白优先合并为单条 Cue。',
  },
  {
    title: '默认 pitch = 0 · 固定中文增强',
    detail:
      '严禁随意拉高/拉低 pitch 变调伤自然度；统一指定 language_boost: "Chinese"，按场景选用 4 种空间特效与多音字读音表。',
  },
];

const MINI_MAX_EMOTION_LABELS: Readonly<Record<MiniMaxScriptEmotion, string>> = {
  calm: '克制沉稳',
  happy: '轻快愉悦',
  sad: '低落哀婉',
  angry: '冷怒压迫',
  fearful: '紧绷惊惧',
  disgusted: '讥讽嫌恶',
  surprised: '愕然惊疑',
  fluent: '流利自然',
  neutral: '平实叙述',
};

/**
 * 返回 MiniMax 情绪枚举的中文短标签
 */
export const formatScriptEmotionLabel = (emotion: MiniMaxScriptEmotion): string => MINI_MAX_EMOTION_LABELS[emotion];

const inferEmotionFromText = (text: string, isNarration: boolean): MiniMaxScriptEmotion => {
  if (isNarration) return 'calm';
  if (/冷笑|嗤笑|讽|荒唐|笑死|好大的胆/.test(text)) return 'disgusted';
  if (/滚|闭嘴|怒|喝道|砸|拔刀|疯了|找死/.test(text)) return 'angry';
  if (/叹|哭|泪|死|亡|埋|凉透|孤/.test(text)) return 'sad';
  if (/急|慌|抖|躲|活口|救命|发烧|咳嗽/.test(text)) return 'fearful';
  if (/什么|竟然|怎么可能|？！|\?！/.test(text)) return 'surprised';
  if (/笑|喜|太好了|总算|顺手温/.test(text)) return 'happy';
  return 'calm';
};

const inferSfxCue = (text: string): string | undefined => {
  if (/雨|檐角|残瓦|青石/.test(text)) return '深夜细雨落青石檐瓦（持续底噪）';
  if (/雷声|闷雷|闪电/.test(text)) return '远处低沉滚雷声';
  if (/推开|庙门|门轴|门缝/.test(text)) return '旧木门推开吱呀声 + 冷风灌入';
  if (/刀|出鞘|刀柄|鞘/.test(text)) return '钢刀出鞘三寸金属清响';
  if (/木杖|笃笃|石阶/.test(text)) return '木杖叩击湿石阶笃笃三声';
  if (/铜钱|抽屉|铁尺|薄棺/.test(text)) return '铜钱落木案轻响 / 铁尺轻叩薄棺空响';
  if (/酒壶|茶杯|瓷底|锡壶/.test(text)) return '陶壶倒酒声 / 瓷杯轻磕木案';
  if (/脚步|鞋/.test(text)) return '近场沉稳脚步声';
  return undefined;
};

const inferOverallBgm = (genre: string, content: string): string => {
  if (/雨|庙|刀|江湖|武侠/.test(`${genre}${content}`)) {
    return '暗夜孤庙 · 极轻古琴低音与细雨空气底噪（-24dB，人声开口自动闪避）';
  }
  if (/渡口|江|棺|古风/.test(`${genre}${content}`)) {
    return '寒江夜雾 · 低频箫声与缓流江水底噪（-24dB，对白段自动闪避）';
  }
  if (/科幻|地铁|磁带|太空/.test(`${genre}${content}`)) {
    return '低频脉冲氛围垫底 + 轻微空间电流底噪（-22dB）';
  }
  return '低存在感悬疑弦乐铺底 + 真实房间空气底噪（-24dB）';
};

const injectMidSentenceDelivery = (quote: string, emotion: MiniMaxScriptEmotion): string => {
  const clean = quote.replace(/^[“「]|[”」]$/g, '').trim();
  if (!clean) return clean;
  if (/\([a-z-]+\)|<#[\d.]+#>/.test(clean)) return clean;

  if (emotion === 'disgusted' && clean.includes('，')) {
    return clean.replace('，', '，(chuckle)');
  }
  if (emotion === 'sad' && clean.includes('，')) {
    return clean.replace('，', '，<#0.35#>(sighs)');
  }
  if (emotion === 'fearful' && clean.includes('，')) {
    return clean.replace('，', '，<#0.3#>(breath)');
  }
  if (clean.includes('。') && clean.indexOf('。') < clean.length - 2) {
    return clean.replace('。', '。<#0.35#>');
  }
  return clean;
};

const matchCharacterForParagraph = (
  paragraph: string,
  characters: readonly NovelCharacter[],
  fallbackIndex: number
): NovelCharacter | undefined => {
  const nonNarrators = characters.filter((item) => item.name.trim() && item.name.trim() !== '旁白');
  for (const ch of nonNarrators) {
    const baseName = ch.name.replace(/（[^）]*）|\([^)]*\)/g, '').trim();
    if (paragraph.includes(ch.name) || (baseName.length >= 1 && paragraph.includes(baseName))) {
      return ch;
    }
  }
  if (/^“我|我盯着|我把|我说/.test(paragraph)) {
    const firstPerson = nonNarrators.find((ch) => ch.name.includes('我') || ch.name.includes('姐'));
    if (firstPerson) return firstPerson;
  }
  return nonNarrators[fallbackIndex % Math.max(1, nonNarrators.length)];
};

/**
 * 基于已定稿小说正文与人物卡，按内置 MiniMax Speech 2.8 剧本规范生成结构化有声剧剧本
 */
export const buildChapterScriptFromProse = (
  chapter: Pick<NovelChapter, 'id' | 'index' | 'title' | 'content'>,
  novel: Pick<NovelProject, 'genre' | 'characters'>
): NovelChapterScript => {
  const paragraphs = chapter.content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const narratorChar = novel.characters.find((item) => item.name.trim() === '旁白');
  const overallBgm = inferOverallBgm(novel.genre, chapter.content);
  const cues: NovelChapterScriptCue[] = [];
  let dialogueTurn = 0;

  paragraphs.forEach((paragraph, pIdx) => {
    const quoteMatches = [...paragraph.matchAll(/[“「]([^”」]+)[”」]/g)];
    const sfxCue = inferSfxCue(paragraph);
    const bgmMood =
      pIdx === 0 ? overallBgm : pIdx === paragraphs.length - 1 ? '尾声留白 · BGM 渐强半拍收尾' : undefined;

    if (quoteMatches.length === 0) {
      cues.push({
        id: `cue-${chapter.id}-${cues.length + 1}`,
        speakerName: '旁白',
        characterId: narratorChar?.id,
        text: paragraph,
        emotion: 'calm',
        deliveryNote: 'pitch=0 · 贴近麦克风克制叙事，留出环境声空隙',
        bgmMood,
        sfxCue,
      });
      return;
    }

    const beforeQuote = paragraph.slice(0, quoteMatches[0]?.index ?? 0).trim();
    const afterLastMatch = quoteMatches.at(-1);
    const afterQuote = afterLastMatch
      ? paragraph.slice((afterLastMatch.index ?? 0) + afterLastMatch[0].length).trim()
      : '';
    const speaker = matchCharacterForParagraph(paragraph, novel.characters, dialogueTurn);
    dialogueTurn += 1;

    if (beforeQuote && beforeQuote.length >= 6 && !/^(?:说道|问道|冷笑道|叹道|答道)?[：:]$/.test(beforeQuote)) {
      const cleanLead = beforeQuote.replace(/[：:]+$/, '').trim();
      if (cleanLead) {
        cues.push({
          id: `cue-${chapter.id}-${cues.length + 1}`,
          speakerName: '旁白',
          characterId: narratorChar?.id,
          text: cleanLead.endsWith('。') ? cleanLead : `${cleanLead}。`,
          emotion: 'calm',
          deliveryNote: 'pitch=0 · 引出角色动作，语气收住不抢戏',
          bgmMood,
          sfxCue,
        });
      }
    }

    // 同角色在同段内的连续台词合并为一条 Cue，符合 MiniMax 防切碎原则。
    const mergedQuote = quoteMatches
      .map((m) => m[1]?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    const emotion = inferEmotionFromText(`${paragraph}${afterQuote}`, false);
    const performanceText = injectMidSentenceDelivery(mergedQuote, emotion);

    cues.push({
      id: `cue-${chapter.id}-${cues.length + 1}`,
      speakerName: speaker?.name ?? '角色',
      characterId: speaker?.id,
      text: performanceText,
      emotion,
      deliveryNote: speaker?.voiceHabits
        ? `pitch=0 · ${speaker.voiceHabits}`
        : 'pitch=0 · 自然对白气口，句中停顿自然衔接',
      bgmMood: beforeQuote.length >= 6 ? undefined : bgmMood,
      sfxCue: beforeQuote.length >= 6 ? undefined : sfxCue,
    });
  });

  if (cues.length === 0) {
    cues.push({
      id: `cue-${chapter.id}-1`,
      speakerName: '旁白',
      characterId: narratorChar?.id,
      text: '（本章暂未输入正文，补充正文定稿后可自动生成分角色剧本）',
      emotion: 'calm',
      bgmMood: overallBgm,
    });
  }

  return {
    updatedAt: '刚刚生成',
    overallBgm,
    specVersion: 'MiniMax Speech 2.8 · 本地剧本规范 v2.0',
    cues,
  };
};

/**
 * 第一层：本地确定性 0ms 检查底层 book.md 10 个核心维度完整度（绝不卡死用户）
 */
export const evaluateBookDimensions = (draft: {
  theme?: string;
  premise?: string;
  subplot?: string;
  pov?: NovelPov;
  endingAnchor?: string;
  characters?: readonly NovelCharacter[];
  chapters?: ReadonlyArray<{ title: string; sceneCard?: { turn?: string } }>;
  threads?: readonly NovelThreadLink[];
  styleGuide?: string;
  uniqueDetails?: readonly string[];
}): NovelDimensionCheckItem[] => {
  const themeText = draft.theme?.trim() ?? '';
  const premiseText = draft.premise?.trim() ?? '';
  const subplotText = draft.subplot?.trim() ?? '';
  const endingText = draft.endingAnchor?.trim() ?? '';
  const styleText = draft.styleGuide?.trim() ?? '';
  const details = (draft.uniqueDetails ?? []).map((item) => item.trim()).filter(Boolean);
  const chars = draft.characters ?? [];
  const namedNonNarrators = chars.filter(
    (ch) => ch.name.trim() && ch.name.trim() !== '旁白' && !/^(主角|配角|角色\d*)$/.test(ch.name.trim())
  );
  const voicedChars = namedNonNarrators.filter((ch) => Boolean(ch.persona.trim() && ch.voiceHabits?.trim()));
  const chapters = draft.chapters ?? [];
  const outlinedChapters = chapters.filter((ch) => Boolean(ch.title.trim() && ch.sceneCard?.turn?.trim()));
  const threads = (draft.threads ?? []).filter((th) => Boolean(th.label.trim()));

  return [
    {
      key: 'theme',
      label: '1. 立意',
      group: '核心骨架',
      status: themeText.length >= 8 ? 'ready' : themeText.length > 0 ? 'thin' : 'missing',
      impact: '立意未定清楚，中后段容易写散成流水账。',
    },
    {
      key: 'premise',
      label: '2. 主线',
      group: '核心骨架',
      status: premiseText.length >= 12 ? 'ready' : premiseText.length > 0 ? 'thin' : 'missing',
      impact: '主线目标与阻力不够具体，章节推进容易缺乏牵引力。',
    },
    {
      key: 'subplot',
      label: '3. 暗线',
      group: '核心骨架',
      status: subplotText.length >= 8 ? 'ready' : subplotText.length > 0 ? 'thin' : 'missing',
      impact: '缺少暗线反转支点，6–8 章短篇后半段难以制造意外感。',
    },
    {
      key: 'povEnding',
      label: '4. 叙事视角与结局方向',
      group: '核心骨架',
      status: draft.pov && endingText.length >= 6 ? 'ready' : endingText.length > 0 ? 'thin' : 'missing',
      impact: '暂定结局留白过多，中段推进时容易偏离收束方向。',
    },
    {
      key: 'characters',
      label: '5. 角色清单',
      group: '人物与声线',
      status: namedNonNarrators.length >= 2 ? 'ready' : chars.length > 0 ? 'thin' : 'missing',
      impact: '建议至少明确 2 位带真实姓名的核心角色，方便下一阶段直接选声或设计音色。',
    },
    {
      key: 'characterVoice',
      label: '6. 角色性格与口癖',
      group: '人物与声线',
      status: voicedChars.length >= 2 ? 'ready' : namedNonNarrators.some((c) => c.persona.trim()) ? 'thin' : 'missing',
      impact: '补齐角色说话习惯与口癖，对白不千人一面，也能自动生成更贴脸的音色设计 Prompt。',
    },
    {
      key: 'chapters',
      label: '7. 章节大纲（脉络）',
      group: '节奏与质感',
      status: outlinedChapters.length >= 3 ? 'ready' : chapters.length > 0 ? 'thin' : 'missing',
      impact: '缺少逐章脉络与章末钩子，进入单章起草时需要临时补思路。',
    },
    {
      key: 'threads',
      label: '8. 伏笔设计',
      group: '节奏与质感',
      status: threads.length >= 1 ? 'ready' : 'missing',
      impact: '提前登记 1–2 条伏笔与回收章，后续写作时 Agent 会自动提醒前后呼应。',
    },
    {
      key: 'styleGuide',
      label: '9. 文风设计',
      group: '节奏与质感',
      status: styleText.length >= 8 ? 'ready' : styleText.length > 0 ? 'thin' : 'missing',
      impact: '明确句式节奏、基调与禁忌词（也可让 Agent 联网参考某作品技法），可显著降低 AI 味。',
    },
    {
      key: 'audioAnchors',
      label: '10. 声音 / 场景锚点',
      group: '有声剧衔接',
      status: details.length >= 2 ? 'ready' : details.length === 1 ? 'thin' : 'missing',
      impact: '预留 2–4 个标志性听觉意象，写小说与下游拆本拟音能天然同源。',
    },
  ];
};
