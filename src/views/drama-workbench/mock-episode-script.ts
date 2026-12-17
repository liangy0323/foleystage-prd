import type {
  DirectorDraftDiff,
  DirectorTraceStep,
  DramaCharacter,
  DramaEpisode,
  EpisodeBgmSegment,
  EpisodeWorkbenchState,
  LucideIconName,
  ScriptLine,
  ScriptSfxPin,
} from '@/types';

export const EMOTION_PRESETS: readonly string[] = [
  '平静',
  '低沉',
  '冷淡',
  '冷笑',
  '慵懒',
  '试探',
  '紧张',
  '警惕',
  '挑衅',
  '爽利',
  '轻笑',
  '惊讶',
  '凝重',
  '冷冽',
  '高潮',
  '哽咽',
];

export interface SfxPresetItem {
  name: string;
  icon: LucideIconName;
  durationSec: number;
  category: string;
}

export const SFX_LIBRARY_PRESETS: readonly SfxPresetItem[] = [
  { name: '推门', icon: 'DoorOpen', durationSec: 1.4, category: '动作' },
  { name: '雷声', icon: 'CloudLightning', durationSec: 2.8, category: '天气' },
  { name: '脚步', icon: 'Footprints', durationSec: 1.6, category: '动作' },
  { name: '刀剑出鞘', icon: 'Swords', durationSec: 1.2, category: '兵器' },
  { name: '刀剑相击', icon: 'Zap', durationSec: 1.5, category: '兵器' },
  { name: '衣料摩擦', icon: 'AudioWaveform', durationSec: 1.1, category: '动作' },
  { name: '火堆爆裂', icon: 'Flame', durationSec: 1.3, category: '环境' },
  { name: '雨声骤大', icon: 'CloudRain', durationSec: 2.4, category: '天气' },
];

export const DIRECTOR_QUICK_PROMPTS: readonly string[] = [
  '把当前选中句改成冷笑，句尾加一声雷',
  '把第 15 句语气调得更爽利，气口收紧',
  '全集对话气口收紧 20%，节奏更紧凑',
  '高潮句末尾补一声刀剑出鞘',
];

export const recalculateTimeline = (lines: ScriptLine[]): number => {
  let cursor = 0;
  lines.forEach((line, index) => {
    line.order = index + 1;
    const safeSpeed = Math.min(1.5, Math.max(0.65, line.speed || 1));
    line.durationSec = Number((line.baseDurationSec / safeSpeed).toFixed(2));
    line.startSec = Number(cursor.toFixed(2));
    cursor += line.durationSec + Math.max(0, line.gapSec);
  });
  return Number(cursor.toFixed(2));
};

export const formatClock = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

export const formatClockPrecise = (seconds: number): string => {
  const safe = Math.max(0, seconds);
  const min = Math.floor(safe / 60);
  const sec = Math.floor(safe % 60);
  const tenth = Math.floor((safe % 1) * 10);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenth}`;
};

interface RawSeedLine {
  speakerKey: 'narrator' | 'shen' | 'lu' | 'boss';
  emotion: string;
  text: string;
  dur: number;
  gap: number;
  confidence?: number;
  takes?: { label: string; durationSec: number }[];
  activeTake?: number;
  sfx?: { name: string; icon: LucideIconName; offsetSec: number; durationSec: number }[];
}

const RAINY_BLADE_EP1_SEED: readonly RawSeedLine[] = [
  { speakerKey: 'narrator', emotion: '低沉', text: '雨下到第三更，破庙的瓦缝里漏下细线似的水。', dur: 6.4, gap: 0.5 },
  {
    speakerKey: 'narrator',
    emotion: '平静',
    text: '沈青梧推门进来时，火堆旁已经坐了一个人。',
    dur: 5.8,
    gap: 0.6,
    sfx: [{ name: '推门', icon: 'DoorOpen', offsetSec: 0.3, durationSec: 1.4 }],
  },
  { speakerKey: 'lu', emotion: '慵懒', text: '阁下的刀，湿了。', dur: 3.2, gap: 0.4 },
  { speakerKey: 'shen', emotion: '冷淡', text: '你的剑，也没干。', dur: 3.0, gap: 1.1 },
  { speakerKey: 'narrator', emotion: '平静', text: '两人隔着火堆对坐，谁也没有再开口。', dur: 5.2, gap: 0.5 },
  { speakerKey: 'lu', emotion: '试探', text: '听说城西三十里，昨夜死了个镖师。', dur: 5.5, gap: 0.4 },
  { speakerKey: 'shen', emotion: '平静', text: '镖师死不死，与我无关。', dur: 4.0, gap: 0.4 },
  { speakerKey: 'lu', emotion: '轻笑', text: '可他的镖银，此刻就在阁下怀里。', dur: 5.3, gap: 0.6 },
  {
    speakerKey: 'narrator',
    emotion: '紧张',
    text: '火堆爆了个灯花，陆昭的手按上了剑柄。',
    dur: 5.6,
    gap: 0.5,
    sfx: [{ name: '火堆爆裂', icon: 'Flame', offsetSec: 0.5, durationSec: 1.3 }],
  },
  { speakerKey: 'shen', emotion: '平静', text: '我劝你想清楚。', dur: 2.6, gap: 0.4 },
  { speakerKey: 'lu', emotion: '挑衅', text: '想清楚了，才来的。', dur: 3.2, gap: 0.8 },
  {
    speakerKey: 'shen',
    emotion: '平静',
    text: '那你该带口棺材来。',
    dur: 3.4,
    gap: 0.6,
    takes: [
      { label: '原声初版', durationSec: 3.5 },
      { label: '重抽 · 压低声线', durationSec: 3.4 },
    ],
    activeTake: 2,
  },
  { speakerKey: 'narrator', emotion: '紧张', text: '话音落下，庙外恰好滚过一声闷雷。', dur: 5.0, gap: 0.5 },
  { speakerKey: 'lu', emotion: '凝重', text: '好胆色。', dur: 2.2, gap: 1.0 },
  {
    speakerKey: 'boss',
    emotion: '爽利',
    text: '两位！打尖还是住店？',
    dur: 3.6,
    gap: 0.5,
    confidence: 0.62,
    sfx: [{ name: '脚步', icon: 'Footprints', offsetSec: 0.0, durationSec: 1.6 }],
  },
  { speakerKey: 'narrator', emotion: '惊讶', text: '门口不知何时立了个提灯的老板娘。', dur: 5.2, gap: 0.5 },
  { speakerKey: 'shen', emotion: '警惕', text: '这庙，是你开的？', dur: 3.0, gap: 0.4 },
  { speakerKey: 'boss', emotion: '轻笑', text: '荒山野岭的，总得有人收灯油钱。', dur: 5.0, gap: 0.6 },
  { speakerKey: 'lu', emotion: '低沉', text: '装神弄鬼。', dur: 2.4, gap: 0.5, confidence: 0.71 },
  { speakerKey: 'boss', emotion: '冷淡', text: '客官的剑穗，倒是真货。', dur: 4.2, gap: 0.6 },
  {
    speakerKey: 'narrator',
    emotion: '紧张',
    text: '灯影一晃，三人的影子在墙上叠成一团。',
    dur: 5.8,
    gap: 0.5,
    sfx: [{ name: '衣料摩擦', icon: 'AudioWaveform', offsetSec: 0.3, durationSec: 1.1 }],
  },
  {
    speakerKey: 'shen',
    emotion: '冷冽',
    text: '出鞘吧。',
    dur: 2.0,
    gap: 0.4,
    sfx: [{ name: '刀剑出鞘', icon: 'Swords', offsetSec: 0.4, durationSec: 1.2 }],
  },
  {
    speakerKey: 'narrator',
    emotion: '高潮',
    text: '刀光与剑光同时亮起，火堆被气劲压得一暗。',
    dur: 6.4,
    gap: 0.8,
    sfx: [{ name: '刀剑相击', icon: 'Zap', offsetSec: 0.2, durationSec: 1.5 }],
  },
  { speakerKey: 'narrator', emotion: '低沉', text: '雨声，忽然就大了。', dur: 4.6, gap: 0.2 },
];

const resolveCharacterMap = (characters: readonly DramaCharacter[]) => {
  const narrator = characters.find((c) => c.roleType === 'narrator') ?? characters[0];
  const leads = characters.filter((c) => c.roleType === 'lead');
  const supporting = characters.filter((c) => c.roleType === 'supporting');
  return {
    narrator: narrator?.id ?? 'dc-1',
    shen: leads[0]?.id ?? narrator?.id ?? 'dc-2',
    lu: leads[1]?.id ?? leads[0]?.id ?? narrator?.id ?? 'dc-3',
    boss: supporting[0]?.id ?? leads[1]?.id ?? narrator?.id ?? 'dc-4',
  };
};

export const createPresetWorkbenchState = (
  episode: DramaEpisode,
  characters: readonly DramaCharacter[]
): EpisodeWorkbenchState => {
  const charMap = resolveCharacterMap(characters);
  const lines: ScriptLine[] = RAINY_BLADE_EP1_SEED.map((seed, index) => {
    const order = index + 1;
    const takes = seed.takes?.map((item, takeIdx) => ({
      version: takeIdx + 1,
      label: item.label,
      durationSec: item.durationSec,
      createdAt: takeIdx === 0 ? '14:06' : '14:12',
    })) ?? [{ version: 1, label: '原声初版', durationSec: seed.dur, createdAt: '14:06' }];

    return {
      id: `${episode.id}-line-${order}`,
      order,
      speakerId: charMap[seed.speakerKey],
      emotion: seed.emotion,
      text: seed.text,
      speed: 1,
      baseDurationSec: seed.dur,
      durationSec: seed.dur,
      gapSec: seed.gap,
      startSec: 0,
      confidence: seed.confidence,
      takes,
      activeTakeVersion: seed.activeTake ?? 1,
      audioState: 'ready',
      sfxPins:
        seed.sfx?.map((item, sfxIdx) => ({
          id: `${episode.id}-sfx-${order}-${sfxIdx}`,
          name: item.name,
          icon: item.icon,
          offsetSec: item.offsetSec,
          durationSec: item.durationSec,
          volume: 0.85,
        })) ?? [],
    };
  });

  recalculateTimeline(lines);

  const bgmSegments: EpisodeBgmSegment[] = [
    {
      id: 'bgm-1',
      name: '悬疑 · 低弦铺底',
      mood: '悬疑',
      fromLineOrder: 1,
      toLineOrder: 12,
      color: '#60a5fa',
      volume: 0.45,
    },
    {
      id: 'bgm-2',
      name: '紧张 · 鼓点推进',
      mood: '紧张',
      fromLineOrder: 13,
      toLineOrder: null,
      color: '#fbbf24',
      volume: 0.52,
    },
  ];

  const v1Lines = structuredClone(lines);
  if (v1Lines[11]) {
    v1Lines[11].activeTakeVersion = 1;
  }

  return {
    isParsed: true,
    lines,
    ambient: {
      id: 'amb-rain',
      name: '破庙夜雨 · 全集环境底噪',
      icon: 'CloudRain',
      volume: 0.36,
      enabled: true,
    },
    bgmSegments,
    messages: [
      {
        id: 'msg-seed-1',
        role: 'user',
        content: '把第 12 句改成冷笑，后面加一声雷。',
        createdAt: '14:15',
      },
      {
        id: 'msg-seed-2',
        role: 'assistant',
        content:
          '已结合本集画本与角色档案分析上下文：第 12 句是沈青梧对陆昭挑衅的冷峻反击，情绪调整为「冷笑」更有张力；在句尾 +0.6s 锚定一声闷雷，恰好衔接到第 13 句旁白的雷声描写。变更以草稿呈现，不会覆盖你已手调的 Take 与气口参数。',
        traces: [
          { tool: '上下文读取', summary: '读取第 9–14 句台词与作品档案（雨夜刀声.md）' },
          { tool: '情绪标注', summary: '定位第 12 句 · 沈青梧 → 调整情绪为「冷笑」' },
          { tool: '音效编排', summary: '锚定「雷声」至第 12 句尾 +0.6s，避让人声主频' },
        ],
        diff: {
          id: 'diff-seed-12',
          title: '导演改稿草稿 · 待确认',
          status: 'pending',
          changes: [
            {
              kind: 'emotion',
              lineOrder: 12,
              label: '第 12 句情绪',
              before: '平静',
              after: '冷笑',
              payload: { lineOrder: 12, emotion: '冷笑' },
            },
            {
              kind: 'sfx_add',
              lineOrder: 12,
              label: '新增音效锚点',
              after: '雷声 · 第 12 句尾 +0.6s',
              payload: {
                lineOrder: 12,
                sfx: {
                  name: '雷声',
                  icon: 'CloudLightning',
                  offsetSec: 4.0,
                  durationSec: 2.8,
                  volume: 0.88,
                },
              },
            },
          ],
        },
        createdAt: '14:15',
      },
    ],
    versions: [
      { id: 'v1', label: 'v1', note: 'AI 首次拆本', createdAt: '14:06', lines: v1Lines },
      { id: 'v2', label: 'v2', note: '第 12 句重抽压低声线', createdAt: '14:12', lines: structuredClone(lines) },
    ],
    activeVersionId: 'v2',
  };
};

const guessEmotionFromText = (text: string): string => {
  if (/冷笑|讽|嗤/.test(text)) return '冷笑';
  if (/怒|喝|滚|出鞘|杀/.test(text)) return '冷冽';
  if (/惊|竟然|怎么可能|！/.test(text)) return '惊讶';
  if (/低声|轻叹|喃喃|雨|夜/.test(text)) return '低沉';
  if (/笑|哈哈|客官/.test(text)) return '轻笑';
  if (/紧张|汗|剑柄|骤/.test(text)) return '紧张';
  if (/[？?]/.test(text)) return '警惕';
  return '平静';
};

const guessSfxFromText = (text: string, lineId: string): ScriptSfxPin[] => {
  const pins: ScriptSfxPin[] = [];
  if (/推门|门被|木门/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-door`,
      name: '推门',
      icon: 'DoorOpen',
      offsetSec: 0.2,
      durationSec: 1.4,
      volume: 0.84,
    });
  }
  if (/雷|闷雷|电闪/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-thunder`,
      name: '雷声',
      icon: 'CloudLightning',
      offsetSec: 0.4,
      durationSec: 2.8,
      volume: 0.88,
    });
  }
  if (/出鞘|拔刀|剑锋/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-blade`,
      name: '刀剑出鞘',
      icon: 'Swords',
      offsetSec: 0.3,
      durationSec: 1.2,
      volume: 0.86,
    });
  }
  if (/脚步|走近|石阶|木杖/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-step`,
      name: '脚步',
      icon: 'Footprints',
      offsetSec: 0.1,
      durationSec: 1.5,
      volume: 0.8,
    });
  }
  return pins;
};

/**
 * 将用户新建章节的原始文本智能拆解为可执行画本与三轨时间轴
 */
export const parseSourceTextToWorkbenchState = (
  episode: DramaEpisode,
  characters: readonly DramaCharacter[]
): EpisodeWorkbenchState => {
  const narrator = characters.find((c) => c.roleType === 'narrator') ?? characters[0];
  const nonNarrators = characters.filter((c) => c.id !== narrator?.id);

  const rawParagraphs = episode.sourceText
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const fallbackParagraphs =
    rawParagraphs.length > 0
      ? rawParagraphs
      : ['夜色渐深，空旷的石阶上只余细雨敲打青瓦的声音。', '“既然已经到了这里，就别再回头。”'];

  const lines: ScriptLine[] = [];
  let dialogCounter = 0;

  fallbackParagraphs.forEach((paragraph) => {
    const tokens = paragraph.match(/“[^”]+”|"[^"]+"|[^“”"]+/g) ?? [paragraph];
    let paragraphCharacter: DramaCharacter | undefined;

    for (const char of nonNarrators) {
      if (paragraph.includes(char.name)) {
        paragraphCharacter = char;
        break;
      }
    }

    tokens.forEach((rawToken) => {
      const cleaned = rawToken.trim();
      if (!cleaned) return;
      const isDialogue = /^[“"].+[”"]$/.test(cleaned);
      const text = cleaned.replace(/^[“"]|[”"]$/g, '').trim();
      if (!text) return;

      let speakerId = narrator?.id ?? characters[0]?.id ?? 'narrator';
      let confidence: number | undefined;

      if (isDialogue) {
        if (paragraphCharacter) {
          speakerId = paragraphCharacter.id;
        } else if (nonNarrators.length > 0) {
          const fallbackChar = nonNarrators[dialogCounter % nonNarrators.length];
          speakerId = fallbackChar?.id ?? speakerId;
          confidence = 0.68;
        }
        dialogCounter += 1;
      }

      const order = lines.length + 1;
      const lineId = `${episode.id}-line-${order}`;
      const baseDurationSec = Number(Math.max(1.8, Math.min(9.5, text.length * 0.24)).toFixed(1));

      lines.push({
        id: lineId,
        order,
        speakerId,
        emotion: guessEmotionFromText(text),
        text,
        speed: 1,
        baseDurationSec,
        durationSec: baseDurationSec,
        gapSec: isDialogue ? 0.5 : 0.6,
        startSec: 0,
        confidence,
        takes: [{ version: 1, label: '原声初版', durationSec: baseDurationSec, createdAt: '刚刚' }],
        activeTakeVersion: 1,
        audioState: 'pending',
        sfxPins: guessSfxFromText(text, lineId),
      });
    });
  });

  recalculateTimeline(lines);

  const midOrder = Math.max(1, Math.ceil(lines.length / 2));
  const bgmSegments: EpisodeBgmSegment[] =
    lines.length > 3
      ? [
          {
            id: 'bgm-auto-1',
            name: '氛围 · 叙事铺底',
            mood: '铺垫',
            fromLineOrder: 1,
            toLineOrder: midOrder,
            color: '#60a5fa',
            volume: 0.44,
          },
          {
            id: 'bgm-auto-2',
            name: '情绪 · 张力推进',
            mood: '推进',
            fromLineOrder: midOrder + 1,
            toLineOrder: null,
            color: '#fbbf24',
            volume: 0.5,
          },
        ]
      : [
          {
            id: 'bgm-auto-1',
            name: '氛围 · 叙事铺底',
            mood: '铺垫',
            fromLineOrder: 1,
            toLineOrder: null,
            color: '#60a5fa',
            volume: 0.44,
          },
        ];

  const flaggedCount = lines.filter((item) => item.confidence !== undefined).length;
  const sfxCount = lines.reduce((sum, item) => sum + item.sfxPins.length, 0);

  return {
    isParsed: true,
    lines,
    ambient: {
      id: 'amb-auto',
      name: /雨/.test(episode.sourceText) ? '细雨环境 · 全集底噪' : '室内环境声 · 全集底噪',
      icon: 'CloudRain',
      volume: 0.34,
      enabled: true,
    },
    bgmSegments,
    messages: [
      {
        id: `msg-init-${Date.now()}`,
        role: 'assistant',
        content: `已完成本集原文拆解：共生成 ${lines.length} 句画本台词、自动编排 ${sfxCount} 处音效锚点与 ${bgmSegments.length} 段背景乐。${flaggedCount > 0 ? `其中有 ${flaggedCount} 处对话归属置信度偏低，已标黄等待你点击顶部「快速核对」确认。` : '所有角色归属均已高置信度匹配。'}`,
        traces: [
          { tool: '文本分句', summary: `切分正文快照为 ${lines.length} 句对白与旁白` },
          { tool: '角色对齐', summary: `关联本剧 ${characters.length} 位角色声线档案` },
          { tool: '音效与配乐', summary: `自动编排 ${sfxCount} 处音效图钉与 BGM 闪避包络` },
        ],
        createdAt: '刚刚',
      },
    ],
    versions: [{ id: 'v1', label: 'v1', note: 'AI 首次拆本', createdAt: '刚刚', lines: structuredClone(lines) }],
    activeVersionId: 'v1',
  };
};

export const createUnparsedWorkbenchState = (): EpisodeWorkbenchState => ({
  isParsed: false,
  lines: [],
  ambient: {
    id: 'amb-empty',
    name: '环境底噪待生成',
    icon: 'CloudRain',
    volume: 0.35,
    enabled: true,
  },
  bgmSegments: [],
  messages: [],
  versions: [],
  activeVersionId: '',
});

/**
 * 根据自然语言导戏指令生成可落地的结构化 Diff 草稿
 */
export const buildDirectorDraftFromPrompt = (
  prompt: string,
  lines: readonly ScriptLine[],
  characters: readonly DramaCharacter[],
  selectedLineId: string
): { reply: string; traces: DirectorTraceStep[]; diff: DirectorDraftDiff } => {
  const numMatch = prompt.match(/第\s*(\d+)\s*句/);
  const targetByNum = numMatch ? lines.find((item) => item.order === Number(numMatch[1])) : undefined;
  const targetLine = targetByNum ?? lines.find((item) => item.id === selectedLineId) ?? lines[0];
  const targetOrder = targetLine?.order ?? 1;
  const targetChar = characters.find((c) => c.id === targetLine?.speakerId);

  const changes: DirectorDraftDiff['changes'] = [];
  const traces: DirectorTraceStep[] = [
    { tool: '上下文检索', summary: `定位第 ${targetOrder} 句（${targetChar?.name ?? '角色'}）及前后 3 句语境` },
  ];

  // 1. 全集气口收紧
  if (/气口.*(收紧|紧凑|短)|节奏.*紧凑/.test(prompt)) {
    changes.push({
      kind: 'gap',
      label: '全集对话气口',
      before: '当前平均停顿',
      after: '整体收紧 20%（保留高潮留白）',
      payload: { gapDeltaRatio: 0.8 },
    });
    traces.push({ tool: '节奏规划', summary: '压缩全集非高潮句后停顿 20%，同步重算 BGM 闪避' });
  }

  // 2. 情绪识别
  const matchedEmotion = EMOTION_PRESETS.find((emo) => prompt.includes(emo));
  if (matchedEmotion && targetLine) {
    changes.push({
      kind: 'emotion',
      lineOrder: targetOrder,
      label: `第 ${targetOrder} 句情绪`,
      before: targetLine.emotion,
      after: matchedEmotion,
      payload: { lineOrder: targetOrder, emotion: matchedEmotion },
    });
    traces.push({
      tool: '表演指导',
      summary: `第 ${targetOrder} 句情绪标签 ${targetLine.emotion} → ${matchedEmotion}`,
    });
  }

  // 3. 音效识别
  const matchedSfx =
    SFX_LIBRARY_PRESETS.find((preset) => prompt.includes(preset.name)) ??
    (/雷/.test(prompt)
      ? SFX_LIBRARY_PRESETS.find((p) => p.name === '雷声')
      : /剑|刀|出鞘/.test(prompt)
        ? SFX_LIBRARY_PRESETS.find((p) => p.name === '刀剑出鞘')
        : /门/.test(prompt)
          ? SFX_LIBRARY_PRESETS.find((p) => p.name === '推门')
          : /脚步/.test(prompt)
            ? SFX_LIBRARY_PRESETS.find((p) => p.name === '脚步')
            : undefined);

  if (matchedSfx && targetLine) {
    const offsetSec = Number((targetLine.durationSec + 0.4).toFixed(1));
    changes.push({
      kind: 'sfx_add',
      lineOrder: targetOrder,
      label: '新增音效锚点',
      after: `${matchedSfx.name} · 第 ${targetOrder} 句尾 +0.4s`,
      payload: {
        lineOrder: targetOrder,
        sfx: {
          name: matchedSfx.name,
          icon: matchedSfx.icon,
          offsetSec,
          durationSec: matchedSfx.durationSec,
          volume: 0.86,
        },
      },
    });
    traces.push({ tool: '音效编排', summary: `锚定「${matchedSfx.name}」至第 ${targetOrder} 句尾 +0.4s` });
  }

  // 4. 若用户没命中具体关键词，默认给当前句一个“强化戏剧张力”的可采纳草稿
  if (changes.length === 0 && targetLine) {
    const nextEmotion = targetLine.emotion === '冷冽' ? '凝重' : '冷冽';
    const nextGap = Number(Math.max(0.3, targetLine.gapSec - 0.15).toFixed(2));
    changes.push({
      kind: 'emotion',
      lineOrder: targetOrder,
      label: `第 ${targetOrder} 句语气微调`,
      before: targetLine.emotion,
      after: nextEmotion,
      payload: { lineOrder: targetOrder, emotion: nextEmotion },
    });
    changes.push({
      kind: 'gap',
      lineOrder: targetOrder,
      label: `第 ${targetOrder} 句后气口`,
      before: `${targetLine.gapSec.toFixed(1)}s`,
      after: `${nextGap.toFixed(1)}s`,
      payload: { lineOrder: targetOrder, gapSec: nextGap },
    });
    traces.push({ tool: '导演润色', summary: `优化第 ${targetOrder} 句表演语气与句尾气口衔接` });
  }

  return {
    reply: `已按你的导戏要求生成可执行草稿（共 ${changes.length} 项改动）。确认采纳后，画本、音效轨与版本快照将原子同步，不会破坏你手调过的其他参数。`,
    traces,
    diff: {
      id: `diff-${Date.now()}`,
      title: '导演改稿草稿 · 待确认',
      status: 'pending',
      changes,
    },
  };
};
