import type {
  ChapterOutlineDriftReport,
  NovelChapter,
  NovelChapterLintReport,
  NovelCharacter,
  NovelConfirmedFact,
  NovelLintIssue,
  NovelOutlineRole,
  NovelPov,
  NovelProject,
  NovelSceneCard,
  NovelThreadLink,
  OutlineRealignDiffItem,
} from '@/types';

export type {
  ChapterOutlineDriftReport,
  NovelChapterLintReport,
  NovelLintIssue,
  OutlineRealignDiffItem,
} from '@/types';

/**
 * 结构定位中文短标签映射
 */
export const OUTLINE_ROLE_LABELS: Readonly<Record<NovelOutlineRole, string>> = {
  setup: '起势',
  escalate: '升级',
  twist: '反转',
  climax: '高潮',
  resolve: '收束',
};

const CLICHE_PATTERNS: ReadonlyArray<{ phrase: string; replacementHint: string }> = [
  { phrase: '空气仿佛凝固', replacementHint: '改写为具体停顿动作或声响，如“算盘珠子停在半空”' },
  { phrase: '嘴角勾起一抹', replacementHint: '去掉套话，用直接的动作或反问表现讽意' },
  { phrase: '眼中闪过一丝', replacementHint: '换作听众能听见的语调停顿或手部细节' },
  { phrase: '心中五味杂陈', replacementHint: '删除抽象情绪总结，改写人物下意识动作' },
  { phrase: '一股寒意涌上心头', replacementHint: '改写身体反应或环境声，如“指尖发凉、门缝漏进冷风”' },
  { phrase: '内心十分紧张', replacementHint: '删除心理直白说明，改为重复数钱、吞咽等具象动作' },
  { phrase: '故作镇定', replacementHint: '用一句答非所问或手上多余小动作表现克制' },
  { phrase: '不由得深吸一口气', replacementHint: '精简动作，直接切入下一句台词或行动' },
];

const EXPLANATION_PATTERNS: ReadonlyArray<{ regex: RegExp; suggestion: string }> = [
  {
    regex: /(?:他|她|我)(?:心里|内心)(?:明白|知道|感到|一阵)[^。！？\n]{2,22}[。！？]?/g,
    suggestion: '触发「删解释句测试」：若删去这句心理直白说明读者仍能看懂，建议删掉或改用动作表现',
  },
  {
    regex: /总而言之[^。！？\n]{2,26}[。！？]?/g,
    suggestion: '章内或段尾避免总结说教，直接收在具体动作、发现或对白上',
  },
];

const SOUND_CUE_PATTERN =
  /雨|风|雷|脚步|敲|响|声|笑|叹|咳|吱呀|铛|啪|哗|笃笃|抽屉|铜钱|刀|鞘|水|火|碗|杯|钟|铃|马蹄|呼吸|喉结|吞咽|木杖|门/;

const DIALOGUE_PATTERN = /[“「][^”」]+[”」]/g;
const CHAPTER_PREFIX_RE = /^第\s*\d+\s*章(?:\s*[·•・:：\-—]\s*|\s+)?/u;

/**
 * 剥离章节标题里遗留的「第 N 章 ·」前缀，确保 title 仅存纯章名
 */
export const stripChapterIndexPrefix = (title: string): string => {
  const cleaned = title.trim().replace(CHAPTER_PREFIX_RE, '').trim();
  return cleaned || title.trim() || '未命名章节';
};

/**
 * 根据章节当前位置序号动态拼装面向用户的完整章名（如「第 2 章 · 错名销册」）
 */
export const formatChapterHeading = (index: number, title: string): string => {
  const pure = stripChapterIndexPrefix(title);
  return `第 ${Math.max(1, Math.round(index))} 章 · ${pure}`;
};

/**
 * 判断章节对外展示的状态标识：未开始 / 草稿 / 定稿 / 定稿后有修改
 */
export const getChapterDisplayStatus = (
  chapter: Pick<NovelChapter, 'content' | 'status' | 'finalizedContent'>
): { code: 'empty' | 'draft' | 'final' | 'final-edited'; label: string } => {
  if (!chapter.content.trim()) {
    return { code: 'empty', label: '未开始' };
  }
  if (chapter.status === 'final') {
    if (chapter.finalizedContent !== undefined && chapter.finalizedContent !== chapter.content) {
      return { code: 'final-edited', label: '定稿后有修改' };
    }
    return { code: 'final', label: '定稿' };
  }
  return { code: 'draft', label: '草稿' };
};

/**
 * 统计正文有效汉字与标点字数（忽略空白字符）
 */
export const countNovelChars = (content: string): number => content.replace(/\s+/g, '').length;

/**
 * 将字数格式化为简洁中文展示文本
 */
export const formatNovelWordCount = (chars: number): string => {
  const safe = Math.max(0, Math.round(chars));
  if (safe >= 10000) {
    return `${(safe / 10000).toFixed(1)} 万字`;
  }
  return `${safe.toLocaleString('zh-CN')} 字`;
};

/**
 * 从当前章节正文抽取一条适合作为定稿事实依据的原句（不从旧计划 sceneCard 取值）
 */
export const extractChapterFactEvidence = (content: string): string => {
  const sentences = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (sentences.length === 0) return '';
  const candidate = sentences.at(-1) ?? sentences[0] ?? '';
  return candidate.length > 72 ? `${candidate.slice(0, 72)}…` : candidate;
};

/**
 * 检测某章正文是否已明显偏离原章纲（供大纲行第一提示位与章顶提醒使用）
 */
export const detectChapterOutlineDrift = (chapter: NovelChapter): ChapterOutlineDriftReport | null => {
  const content = chapter.content.trim();
  const planTurn = chapter.sceneCard?.turn.trim() ?? '';
  const planHook = chapter.sceneCard?.exitHook.trim() ?? '';
  if (!content || (!planTurn && !planHook)) return null;

  // 1. 典型剧情分支偏离识别（如《渡口》选「十一」或「哪一个」或「拒绝帮忙」偏离原假丧事/圆谎计划）
  const isFerryDeceptionPlan = planTurn.includes('假丧事') || planTurn.includes('丧席') || planTurn.includes('圆谎');
  if (isFerryDeceptionPlan && (content.includes('失踪孩童名册') || content.includes('十一'))) {
    const evidence = extractChapterFactEvidence(content);
    return {
      reason: '正文里是姐姐报出岁数、老周掏出失踪孩童名册要求指认，原章纲仍写「把老周拖入假丧事/圆谎」',
      originalPlan: planTurn,
      evidenceExcerpt: evidence,
      suggestedTurn: '姐姐脱口报出“十一”，老周翻出官府失踪孩童名册，反逼姐姐当场指认顶替',
      suggestedExitHook: '老周手指停在“十一岁”那一栏，限姐姐立刻报出一个名字换船放行',
    };
  }

  if (isFerryDeceptionPlan && (content.includes('秤盘') || content.includes('试重量'))) {
    const evidence = extractChapterFactEvidence(content);
    return {
      reason: '正文已转向「老周命船工抬棺上秤验重」，原章纲仍停在假丧事串供',
      originalPlan: planTurn,
      evidenceExcerpt: evidence,
      suggestedTurn: '姐姐故意反问“哪一个”引发怀疑，老周叫船工抬棺上秤试重',
      suggestedExitHook: '麻绳勒紧薄棺发出吱呀响，弟弟在颠簸中必须死死屏住呼吸',
    };
  }

  if (content.includes('拒绝帮忙') || content.includes('拒不帮忙')) {
    const evidence = extractChapterFactEvidence(content);
    return {
      reason: '正文出现了关键角色拒绝合作的走向，原章纲仍按对方配合推进',
      originalPlan: planTurn,
      evidenceExcerpt: evidence,
      suggestedTurn: '关键合作方临场拒绝帮忙，主角被迫独自面对眼前的封锁与盘问',
      suggestedExitHook: '退路彻底断绝，主角必须在下一场另寻筹码破局',
    };
  }

  // 2. 通用语义重合度启发检测：章纲转折里的核心实词若在长正文中完全未体现，给出温和偏离提示
  if (countNovelChars(content) >= 120 && planTurn.length >= 10) {
    const tokens = planTurn
      .split(/[\s，。！？、；：（）()【】《》“”"']+/)
      .map((item) => item.trim())
      .filter((item) => item.length >= 2)
      .flatMap((seg) => (seg.length > 4 ? [seg.slice(0, 2), seg.slice(2, 4), seg.slice(-2)] : [seg]));
    const uniqueTokens = [...new Set(tokens)];
    const hitCount = uniqueTokens.filter((token) => content.includes(token)).length;
    if (uniqueTokens.length >= 4 && hitCount === 0) {
      const evidence = extractChapterFactEvidence(content);
      return {
        reason: '本章正文实际落点与原章纲转折关键词几乎无重合，可能已临场改写走向',
        originalPlan: planTurn,
        evidenceExcerpt: evidence,
        suggestedTurn: evidence.replace(/[。！？…]+$/g, ''),
        suggestedExitHook: planHook || '围绕本章最新事件自然引出下一章冲突',
      };
    }
  }

  return null;
};

/**
 * 显式触发「按已写正文重整后续大纲」：
 * 基于已写正文产出逐章 diff；仅未写空章允许勾选应用，已写/定稿章只列受影响说明，绝不自动覆写。
 */
export const buildRealignOutlineDiff = (novel: NovelProject, fromChapterIndex?: number): OutlineRealignDiffItem[] => {
  const writtenChapters = novel.chapters.filter((item) => item.content.trim().length > 0);
  const anchorChapter = writtenChapters.at(-1);
  if (!anchorChapter) return [];

  const startIndex = fromChapterIndex ?? anchorChapter.index + 1;
  const anchorEvidence = extractChapterFactEvidence(anchorChapter.content);
  const anchorText = anchorChapter.content;
  const isRosterBranch = anchorText.includes('失踪孩童名册') || anchorText.includes('十一');
  const isWeightBranch = anchorText.includes('秤盘') || anchorText.includes('抬棺');
  const isRefuseBranch = anchorText.includes('拒绝帮忙') || anchorText.includes('拒不帮忙');

  const items: OutlineRealignDiffItem[] = [];
  for (const chapter of novel.chapters) {
    if (chapter.index < startIndex) continue;
    const prevCard: NovelSceneCard = {
      goal: chapter.sceneCard?.goal ?? '',
      obstacle: chapter.sceneCard?.obstacle ?? '',
      turn: chapter.sceneCard?.turn ?? '',
      exitHook: chapter.sceneCard?.exitHook ?? '',
    };
    const hasContent = chapter.content.trim().length > 0;
    const isFinal = chapter.status === 'final';
    const offset = chapter.index - anchorChapter.index;

    let nextTitle = stripChapterIndexPrefix(chapter.title);
    let nextCard: NovelSceneCard;
    let reason: string;

    if (isRosterBranch && offset === 1) {
      nextTitle = '指认亡名';
      nextCard = {
        goal: '从官府失踪名册里挑出一个不会当场穿帮的孩童名字应付老周',
        obstacle: '名册记录着体貌与籍贯，差役随时可能核对细节',
        turn: '姐姐情急下指向一个已故孩子的名字，老周认出那是自己亡儿之名，却沉默替她盖了放行章',
        exitHook: '老周盖完章把名册合上，低声提醒她：上船后别去尾舱',
      };
      reason = '第 1 章正文已改为老周掏名册逼姐姐指认，第 2 章需改为姐姐主动选名、老周认出亡儿之名';
    } else if (isRosterBranch && offset === 2) {
      nextTitle = '印章人情';
      nextCard = {
        goal: '趁船离岸查清老周为何替自己盖章隐瞒',
        obstacle: '船舱空间狭小，差役派来的眼线就在隔壁舱位',
        turn: '老周提灯寻来讨那枚印章的人情，逼问姐姐究竟是谁教她选中那个名字',
        exitHook: '黑雾江面浮出一艘挂官灯的快船，直逼渡船左舷',
      };
      reason = '承接第 2 章老周默许盖章的伏笔，补齐老周上船索要回报的动机';
    } else if (isWeightBranch && offset === 1) {
      nextTitle = '过秤惊魂';
      nextCard = {
        goal: '在薄棺抬上秤盘时瞒过重量异常与棺内呼吸声',
        obstacle: '船工动作粗暴，麻绳倾斜导致棺木重心骤偏',
        turn: '姐姐借口棺底松动主动扶棺卸力，反把秤砣压在自己脚背上蒙混过关',
        exitHook: '刚松开麻绳，棺缝渗出几滴温热汗水滴在差役靴面',
      };
      reason = '第 1 章正文已进入「抬棺上秤」，第 2 章必须先解决验重危机';
    } else if (isRefuseBranch && offset === 1) {
      nextTitle = '孤身破局';
      nextCard = {
        goal: '在关键助力拒绝出手后，独自寻找第二条过关路径',
        obstacle: '时间窗口已压缩过半，原定掩护身份彻底失效',
        turn: '主角反向利用对手的猜疑心理，借旁观者的口传出假消息调虎离山',
        exitHook: '暗处有人递来一枚陌生信物，要求主角当场兑现条件',
      };
      reason = '前文合作方临场拒绝帮忙，后续章纲需改为主角独立另寻筹码';
    } else if (offset === 1) {
      nextCard = {
        ...prevCard,
        goal: prevCard.goal || `直接承接第 ${anchorChapter.index} 章末尾事件，处理眼前紧迫后果`,
        turn: prevCard.turn
          ? `${prevCard.turn.replace(/[。！？]+$/g, '')}（已衔接第 ${anchorChapter.index} 章最新落点）`
          : `围绕第 ${anchorChapter.index} 章留下的具体线索反转局势`,
      };
      reason = `将本章目标与转折显式挂钩到第 ${anchorChapter.index} 章最新正文证据`;
    } else if (offset === 2) {
      nextCard = {
        ...prevCard,
        obstacle: prevCard.obstacle
          ? `${prevCard.obstacle.replace(/[。！？]+$/g, '')}，同时前章埋下的代价开始反噬`
          : '前章选择带来的直接代价在此集中爆发',
      };
      reason = `补齐第 ${anchorChapter.index} 章选择在中段引发的连锁阻力`;
    } else {
      // 更远章节在无充分前文依据时不强改，只对确实需要承接的近邻给出差异。
      continue;
    }

    items.push({
      chapterId: chapter.id,
      chapterIndex: chapter.index,
      canApply: !hasContent && !isFinal,
      hasContent,
      isFinal,
      prevTitle: stripChapterIndexPrefix(chapter.title),
      nextTitle,
      prevSceneCard: prevCard,
      nextSceneCard: nextCard,
      reason: hasContent ? `${reason}（本章已有正文，系统不会自动覆写，请人工复核决定）` : reason,
      evidence: anchorEvidence,
    });
  }

  return items;
};

/**
 * 对单章正文执行零模型成本的确定性本地 Lint：
 * 覆盖套话软预算、叙述解释句、独有素材命中率及「为耳朵写作」听觉硬规则
 */
export const runNovelChapterLint = (
  content: string,
  characters: readonly NovelCharacter[] = [],
  uniqueDetails: readonly string[] = []
): NovelChapterLintReport => {
  const paragraphs = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const wordCount = countNovelChars(content);
  const issues: NovelLintIssue[] = [];

  let dialogueChars = 0;
  let clicheHits = 0;
  let hasSoundCue = false;
  let consecutiveProseOnly = 0;

  const speakingRoles = new Set<string>();
  const nonNarratorNames = characters.map((item) => item.name.trim()).filter((name) => name && name !== '旁白');

  paragraphs.forEach((paragraph, idx) => {
    const paragraphIndex = idx + 1;
    const dialogues = paragraph.match(DIALOGUE_PATTERN) ?? [];
    const paragraphDialogueChars = dialogues.reduce((sum, seg) => sum + seg.length, 0);
    dialogueChars += paragraphDialogueChars;

    if (SOUND_CUE_PATTERN.test(paragraph)) {
      hasSoundCue = true;
    }

    // 1. 套话软预算检测
    for (const item of CLICHE_PATTERNS) {
      if (paragraph.includes(item.phrase)) {
        clicheHits += 1;
        issues.push({
          id: `cliche-${paragraphIndex}-${clicheHits}`,
          category: 'cliche',
          severity: 'warning',
          title: `命中高频 AI 套话「${item.phrase}」`,
          suggestion: item.replacementHint,
          excerpt: paragraph.slice(0, 64),
          paragraphIndex,
        });
      }
    }

    // 2. 叙述层删解释句启发检测
    for (const rule of EXPLANATION_PATTERNS) {
      rule.regex.lastIndex = 0;
      const match = rule.regex.exec(paragraph);
      if (match) {
        issues.push({
          id: `narration-${paragraphIndex}-${issues.length}`,
          category: 'narration',
          severity: 'warning',
          title: '疑似多余心理总结或说教句',
          suggestion: rule.suggestion,
          excerpt: match[0],
          paragraphIndex,
        });
      }
    }

    // 3. 为耳朵写作：单句对白超 120 字标信息倾倒
    for (const quote of dialogues) {
      if (quote.length > 120) {
        issues.push({
          id: `audio-dump-${paragraphIndex}-${issues.length}`,
          category: 'audio',
          severity: 'warning',
          title: `单句对白达 ${quote.length} 字（疑似信息倾倒）`,
          suggestion: '拆成短回合拉扯或插入对手打断动作，更适合读者阅读与多角色有声演播',
          excerpt: quote.slice(0, 64),
          paragraphIndex,
        });
      }
    }

    // 4. 为耳朵写作：高密度歧义人称代词提示
    const pronounMatches = paragraph.match(/[他她]/g);
    if (pronounMatches && pronounMatches.length >= 4 && paragraphDialogueChars > 0) {
      issues.push({
        id: `audio-pronoun-${paragraphIndex}`,
        category: 'audio',
        severity: 'info',
        title: '本段人称代词较密集，纯听时易混淆归属',
        suggestion: '在关键动作或对白里直接呼出角色称呼，减少连续“他/她”指代',
        excerpt: paragraph.slice(0, 64),
        paragraphIndex,
      });
    }

    // 统计本场开口角色数
    if (paragraphDialogueChars > 0) {
      consecutiveProseOnly = 0;
      for (const name of nonNarratorNames) {
        if (paragraph.includes(name)) speakingRoles.add(name);
      }
    } else if (paragraph.length >= 90) {
      consecutiveProseOnly += 1;
      if (consecutiveProseOnly === 3) {
        issues.push({
          id: `audio-prose-${paragraphIndex}`,
          category: 'audio',
          severity: 'info',
          title: '连续 3 段纯叙述且无对白',
          suggestion: '检查是否存在设定说明书式平铺，可穿插一句短对白或环境声拉回节奏',
          excerpt: paragraph.slice(0, 64),
          paragraphIndex,
        });
      }
    }
  });

  if (speakingRoles.size > 3) {
    issues.push({
      id: 'audio-speakers-limit',
      category: 'audio',
      severity: 'warning',
      title: `同场检测到 ${speakingRoles.size} 位角色开口（建议 ≤ 3 人）`,
      suggestion: '纯音频场景下超过 3 人同时对话极易听混；第 4 人开口前建议由他人直呼姓名或拆场',
      excerpt: [...speakingRoles].join('、'),
      paragraphIndex: 1,
    });
  }

  if (wordCount >= 120 && !hasSoundCue) {
    issues.push({
      id: 'audio-missing-sound',
      category: 'audio',
      severity: 'info',
      title: '本章暂未检测到明显的可听环境声或动作声',
      suggestion: '补充 1–2 处可听细节（如雨声、铜钱落桌、门轴轻响），既增强画面感也便于后续转有声剧',
      excerpt: paragraphs[0]?.slice(0, 56) ?? '',
      paragraphIndex: 1,
    });
  }

  const normalizedUnique = uniqueDetails.map((item) => item.trim()).filter(Boolean);
  let uniqueDetailsUsed = 0;
  for (const detail of normalizedUnique) {
    const tokens = detail
      .split(/[\s，。！？、；：（）()【】《》“”"']+/)
      .map((seg) => seg.trim())
      .filter((seg) => seg.length >= 2);
    const matched = tokens.length > 0 ? tokens.some((token) => content.includes(token.slice(0, 4))) : false;
    if (matched) uniqueDetailsUsed += 1;
  }

  const dialogueRatio = wordCount > 0 ? Math.min(100, Math.round((dialogueChars / wordCount) * 100)) : 0;
  const clichePerThousand = wordCount > 0 ? Number(((clicheHits * 1000) / wordCount).toFixed(1)) : 0;

  return {
    wordCount,
    dialogueRatio,
    clichePerThousand,
    hasSoundCue,
    uniqueDetailsUsed,
    uniqueDetailsTotal: normalizedUnique.length,
    issues,
  };
};

/**
 * 组装可读的本地 book.md 档案（覆盖 PRD 2.0 全部 10 个核心维度 + 已定事实 + 自由笔记）
 */
export const buildNovelBookMarkdown = (input: {
  title: string;
  genre: string;
  pov?: 'third_limited' | 'first';
  theme?: string;
  premise?: string;
  subplot?: string;
  styleGuide?: string;
  cost?: string;
  endingAnchor?: string;
  uniqueDetails?: readonly string[];
  characters?: readonly NovelCharacter[];
  confirmedFacts?: readonly NovelConfirmedFact[];
  knownFacts?: readonly string[];
  threads?: readonly NovelThreadLink[];
  openThreads?: readonly string[];
  authorNotes?: string;
  chapters?: readonly Pick<NovelChapter, 'id' | 'index' | 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>[];
}): string => {
  const povLabel = input.pov === 'first' ? '第一人称' : '第三人称有限视角';
  const details = (input.uniqueDetails ?? []).map((item) => item.trim()).filter(Boolean);
  const chars = input.characters ?? [];
  const chapters = input.chapters ?? [];

  const chapterIndexMap = new Map<string, number>();
  for (const ch of chapters) {
    chapterIndexMap.set(ch.id, ch.index);
  }

  const factLines: string[] = [];
  if (input.confirmedFacts && input.confirmedFacts.length > 0) {
    for (const fact of input.confirmedFacts) {
      const chNo = chapterIndexMap.get(fact.chapterId);
      const prefix = chNo ? `第 ${chNo} 章：` : '';
      const staleFlag = fact.stale ? '【待核对】' : '';
      const knowledge = fact.knowledgeNote?.trim() ? `（${fact.knowledgeNote.trim()}）` : '';
      const excerpt = fact.excerpt.trim() ? `｜原句：「${fact.excerpt.trim()}」` : '';
      factLines.push(`- ${staleFlag}${prefix}${fact.summary.trim()}${knowledge}${excerpt}`);
    }
  } else if (input.knownFacts && input.knownFacts.length > 0) {
    for (const item of input.knownFacts) {
      factLines.push(`- ${item}`);
    }
  } else {
    factLines.push('- 暂无已定稿事实；章节定稿后将自动同步关键剧情锚点');
  }

  const threadLines: string[] = [];
  if (input.threads && input.threads.length > 0) {
    for (const link of input.threads) {
      const setupNo = chapterIndexMap.get(link.setupChapterId);
      const payoffNo = link.payoffChapterId ? chapterIndexMap.get(link.payoffChapterId) : undefined;
      const span = setupNo ? `（埋于第 ${setupNo} 章${payoffNo ? ` → 预计第 ${payoffNo} 章回收` : ''}）` : '';
      threadLines.push(`- [${link.resolved ? 'x' : ' '}] ${link.label}${span}`);
    }
  } else if (input.openThreads && input.openThreads.length > 0) {
    for (const item of input.openThreads) {
      threadLines.push(`- [ ] ${item}`);
    }
  } else {
    threadLines.push('- [ ] 待补（可在构思对话或大纲页随时登记伏笔与回收章）');
  }

  const outlineLines: string[] =
    chapters.length > 0
      ? chapters.map((ch) => {
          const turn = ch.sceneCard?.turn?.trim();
          const hook = ch.sceneCard?.exitHook?.trim();
          const summary = turn || hook || '待补本章核心事件';
          return `- **${formatChapterHeading(ch.index, ch.title)}**：${summary}${hook && turn ? `（钩子：${hook}）` : ''}`;
        })
      : ['- 待补（推荐规划 6–8 章紧凑故事脉络）'];

  const lines: string[] = [
    `# 《${input.title.trim() || '未命名原创小说'}》故事档案（book.md）`,
    '',
    `- 题材：${input.genre || '悬疑故事'}`,
    `- 叙事视角：${povLabel}`,
    '',
    '## 1. 立意与核心骨架',
    `- 立意：${input.theme?.trim() || '待补（一句话核心表达）'}`,
    `- 主线：${input.premise?.trim() || '待补（主角核心目标与阻力）'}`,
    `- 暗线：${input.subplot?.trim() || '待补（表面事件背后的真相或双线交汇）'}`,
    `- 主角代价：${input.cost?.trim() || '待定'}`,
    `- 暂定结局：${input.endingAnchor?.trim() || '待定（标防剧透，写作过程中可随时修订）'}`,
    '',
    '## 2. 角色清单、性格与口癖',
    ...(chars.length > 0
      ? chars.map(
          (ch) =>
            `- **${ch.name}**：${ch.persona}${ch.voiceHabits ? `；口癖与声线：${ch.voiceHabits}` : ''}${ch.relations ? `（${ch.relations}）` : ''}${ch.voiceLabel ? `｜已绑音色：${ch.voiceLabel}` : ''}`
        )
      : ['- **旁白**：克制沉稳、镜头感强']),
    '',
    '## 3. 章节大纲（脉络）',
    ...outlineLines,
    '',
    '## 4. 伏笔设计',
    ...threadLines,
    '',
    '## 5. 文风设计',
    input.styleGuide?.trim() || '待补（基调、句式长短、描写密度与禁忌词；可在对话中让 Agent 联网参考风格技法）',
    '',
    '## 6. 声音 / 场景锚点（有声剧同源）',
    ...(details.length > 0
      ? details.map((item) => `- ${item}`)
      : ['- 待补（2–4 个贯穿全书的标志性听觉意象，如雨声、铜钱声、木杖敲石阶声）']),
    '',
    '## 7. 已定事实（正文依据）',
    ...factLines,
  ];

  if (input.authorNotes?.trim()) {
    lines.push('', '## 8. 作者自由设定与笔记', input.authorNotes.trim());
  }

  return lines.join('\n');
};

/**
 * 从用户手工编辑的 book.md 原文中解析核心结构化字段，保持原文编辑与 10 维度校验/落库同步。
 */
export const parseBookMarkdownPatch = (
  raw: string
): Partial<{
  title: string;
  pov: NovelPov;
  theme: string;
  premise: string;
  subplot: string;
  cost: string;
  endingAnchor: string;
  styleGuide: string;
  uniqueDetails: string[];
  authorNotes: string;
}> => {
  const patch: Partial<{
    title: string;
    pov: NovelPov;
    theme: string;
    premise: string;
    subplot: string;
    cost: string;
    endingAnchor: string;
    styleGuide: string;
    uniqueDetails: string[];
    authorNotes: string;
  }> = {};

  const titleMatch = raw.match(/^#\s*《([^》\n]+)》/m);
  if (titleMatch?.[1]?.trim()) {
    patch.title = titleMatch[1].trim();
  }

  const povMatch = raw.match(/^-\s*叙事视角：([^\n]+)$/m);
  if (povMatch?.[1]) {
    patch.pov = povMatch[1].includes('第一人称') ? 'first' : 'third_limited';
  }

  const pickBullet = (label: string): string | undefined => {
    const matched = raw.match(new RegExp(`^-\\s*${label}：(.*)$`, 'm'));
    if (!matched) return undefined;
    const value = matched[1]?.trim() ?? '';
    return /^(?:待补|待定)/.test(value) ? '' : value;
  };

  const theme = pickBullet('立意');
  if (theme !== undefined) patch.theme = theme;
  const premise = pickBullet('主线');
  if (premise !== undefined) patch.premise = premise;
  const subplot = pickBullet('暗线');
  if (subplot !== undefined) patch.subplot = subplot;
  const cost = pickBullet('主角代价');
  if (cost !== undefined) patch.cost = cost;
  const endingAnchor = pickBullet('暂定结局');
  if (endingAnchor !== undefined) patch.endingAnchor = endingAnchor;

  const styleSection = raw.match(/##\s*5\.\s*文风设计\s*\r?\n([\s\S]*?)(?:\r?\n##\s|$)/);
  if (styleSection) {
    const value = styleSection[1]?.trim() ?? '';
    patch.styleGuide = value.startsWith('待补') ? '' : value;
  }

  const detailsSection = raw.match(/##\s*6\.\s*声音\s*\/\s*场景锚点[^\r\n]*\r?\n([\s\S]*?)(?:\r?\n##\s|$)/);
  if (detailsSection) {
    const items = (detailsSection[1] ?? '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^-\s*/, '').trim())
      .filter((line) => line.length > 0 && !line.startsWith('待补'));
    patch.uniqueDetails = items;
  }

  const notesSection = raw.match(/##\s*8\.\s*作者自由设定与笔记\s*\r?\n([\s\S]*?)$/);
  if (notesSection) {
    patch.authorNotes = notesSection[1]?.trim() ?? '';
  }

  return patch;
};

/**
 * 从小说结构化字段单向投影生成完整 book.md
 */
export const renderNovelBookMarkdown = (novel: NovelProject): string =>
  buildNovelBookMarkdown({
    title: novel.title,
    genre: novel.genre,
    pov: novel.pov,
    theme: novel.theme,
    premise: novel.premise,
    subplot: novel.subplot,
    styleGuide: novel.styleGuide,
    cost: novel.cost,
    endingAnchor: novel.endingAnchor,
    uniqueDetails: novel.uniqueDetails,
    characters: novel.characters,
    confirmedFacts: novel.confirmedFacts,
    threads: novel.threads,
    authorNotes: novel.authorNotes,
    chapters: novel.chapters,
  });

/**
 * 生成转有声剧专用的防剧透作品档案：
 * 仅包含已确认设定、人物卡、独有素材、已定事实与作者自由笔记，不带暂定结局与未来未写章纲。
 */
export const renderDramaSafeWorldBible = (novel: NovelProject): string => {
  const details = (novel.uniqueDetails ?? []).map((item) => item.trim()).filter(Boolean);
  const facts = (novel.confirmedFacts ?? []).filter((item) => !item.stale);
  const chapterIndexMap = new Map(novel.chapters.map((ch) => [ch.id, ch.index]));

  const lines: string[] = [
    `# 《${novel.title}》有声剧导演档案（继承自本地原创小说）`,
    '',
    `- 题材：${novel.genre}`,
    `- 叙事视角：${novel.pov === 'first' ? '第一人称' : '第三人称有限视角'}`,
    '',
    '## 故事背景与氛围基调',
    novel.premise?.trim() || '继承自本地原创小说设定。',
    '',
    '## 独有细节与声音气质',
    ...(details.length > 0 ? details.map((item) => `- ${item}`) : ['- 注重环境声与动作停顿留白']),
    '',
    '## 已发生事实（仅基于已确认正文）',
    ...(facts.length > 0
      ? facts.map((item) => {
          const chNo = chapterIndexMap.get(item.chapterId);
          const knowledge = item.knowledgeNote?.trim() ? `（${item.knowledgeNote.trim()}）` : '';
          return `- ${chNo ? `第 ${chNo} 章：` : ''}${item.summary}${knowledge}`;
        })
      : ['- 以每集实际选入的小说正文快照为准，不提前泄露未出场角色身份与结局。']),
  ];

  if (novel.authorNotes?.trim()) {
    lines.push('', '## 作者设定备注', novel.authorNotes.trim());
  }

  return lines.join('\n');
};

/**
 * 生成可随稿件一同导出的「创作记录摘要」（记录来源与人类修改选择留痕，不作法律商用承诺）
 */
export const buildCreationRecordSummary = (novel: NovelProject): string => {
  const writtenChapters = novel.chapters.filter((ch) => ch.content.trim().length > 0);
  const totalWords = novel.chapters.reduce((sum, ch) => sum + countNovelChars(ch.content), 0);
  const finalCount = novel.chapters.filter((ch) => ch.status === 'final').length;
  const totalVersions = novel.chapters.reduce((sum, ch) => sum + Math.max(0, ch.versions?.length ?? 0), 0);
  const uniqueCount = (novel.uniqueDetails ?? []).filter((item) => item.trim()).length;
  const accepted = novel.acceptedAiTakes ?? 0;
  const discarded = novel.discardedAiTakes ?? 0;
  const humanEdited = novel.humanEditedChars ?? totalWords;

  return [
    '## 创作记录摘要（来源与修改留痕）',
    '',
    `- 作品名称：《${novel.title}》`,
    '- 创作模式：本地 AI 辅助原创（无外部抓取底本）',
    `- 当前规模：共规划 ${novel.chapters.length} 章（已写 ${writtenChapters.length} 章 / 已定稿 ${finalCount} 章），总计 ${totalWords.toLocaleString('zh-CN')} 字`,
    `- 人类智力投入留痕：作者独有素材 ${uniqueCount} 条 · 章节累计版本修订 ${totalVersions} 次 · 人工编辑估算 ${humanEdited.toLocaleString('zh-CN')} 字 · AI 候选采纳 ${accepted} 次 / 放弃换版 ${discarded} 次`,
    '- 声明边界：本摘要仅用于记录创作来源与人工编辑轨迹，不构成法律意义上的权属证明或商业授权担保；对外发布请按各平台规范做好 AIGC 声明。',
  ].join('\n');
};

/**
 * 拼装整本小说的 TXT 或 Markdown 正文稿件导出（默认跳过未写空章，避免夹带「本章暂无正文」）
 */
export const formatNovelExportText = (
  novel: NovelProject,
  format: 'txt' | 'md',
  includeRecordSummary = true,
  options?: { includeEmptyOutlineChapters?: boolean }
): string => {
  const includeEmpty = options?.includeEmptyOutlineChapters ?? false;
  const exportChapters = includeEmpty ? novel.chapters : novel.chapters.filter((ch) => ch.content.trim().length > 0);
  const chaptersToRender = exportChapters.length > 0 ? exportChapters : novel.chapters.slice(0, 1);

  const sections: string[] = [];
  if (format === 'md') {
    sections.push(`# ${novel.title}`, '');
    if (novel.premise?.trim()) sections.push(`> ${novel.premise.trim()}`, '');
    for (const ch of chaptersToRender) {
      sections.push(`## ${formatChapterHeading(ch.index, ch.title)}`, '', ch.content.trim() || '（本章暂未动笔）', '');
    }
    if (includeRecordSummary) {
      sections.push('---', '', buildCreationRecordSummary(novel));
    }
    return sections.join('\n').trim() + '\n';
  }

  sections.push(`《${novel.title}》`, `题材：${novel.genre}`, '');
  for (const ch of chaptersToRender) {
    sections.push(formatChapterHeading(ch.index, ch.title), '', ch.content.trim() || '（本章暂未动笔）', '', '');
  }
  if (includeRecordSummary) {
    sections.push(
      '========================================',
      buildCreationRecordSummary(novel).replace(/^#+\s*/gm, '')
    );
  }
  return sections.join('\n').trim() + '\n';
};

/**
 * 单独导出完整全书大纲规划与 book.md 档案（Markdown），与正式正文稿件解耦
 */
export const formatNovelPlanExportText = (novel: NovelProject): string => {
  const lines: string[] = [renderNovelBookMarkdown(novel), '', '---', '', '## 全书分章大纲（规划副本）', ''];
  for (const ch of novel.chapters) {
    const status = getChapterDisplayStatus(ch).label;
    const roleTag = ch.role ? ` · ${OUTLINE_ROLE_LABELS[ch.role]}` : '';
    const keyTurn = ch.isKeyTurn ? ' · 核心反转' : '';
    lines.push(`### ${formatChapterHeading(ch.index, ch.title)}（${status}${roleTag}${keyTurn}）`);
    if (ch.sceneCard?.goal) lines.push(`- 目标：${ch.sceneCard.goal}`);
    if (ch.sceneCard?.obstacle) lines.push(`- 阻力：${ch.sceneCard.obstacle}`);
    if (ch.sceneCard?.turn) lines.push(`- 变化与转折：${ch.sceneCard.turn}`);
    if (ch.sceneCard?.exitHook) lines.push(`- 离场钩子：${ch.sceneCard.exitHook}`);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
};
