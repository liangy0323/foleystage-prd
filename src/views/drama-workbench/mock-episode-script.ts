import type {
  BgmAssetItem,
  SfxAssetItem,
  SfxPresetItem,
  RawSeedLine,
  DirectorDraftDiff,
  DirectorTraceStep,
  DramaCharacter,
  DramaEpisode,
  EpisodeBgmSegment,
  EpisodeWorkbenchState,
  MiniMaxScriptEmotion,
  NovelChapterScript,
  ScriptLine,
  ScriptSfxPin,
} from '@/types';

/**
 * 精修面板可选的表演情绪，保持显示顺序稳定
 */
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

/**
 * 用于生成音效锚点的预设参数，添加到台词时另行分配标识
 */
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

/**
 * 供原型验证导演草稿流程的本地示例指令
 */
export const DIRECTOR_QUICK_PROMPTS: readonly string[] = [
  '把当前选中句改成冷笑，句尾加一声雷',
  '把第 15 句语气调得更爽利，气口收紧',
  '全集对话气口收紧 20%，节奏更紧凑',
  '高潮句末尾补一声刀剑出鞘',
];

/**
 * 按画本顺序就地更新句序、起点与时长，返回含停顿的总秒数。
 */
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

/**
 * 将播放秒数格式化为分秒读数，用于时间轴标尺。
 */
export const formatClock = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(seconds));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

/**
 * 将播放秒数显示到十分之一秒，便于核对剪辑起点。
 */
export const formatClockPrecise = (seconds: number): string => {
  const tenths = Math.floor(Math.max(0, seconds) * 10 + 1e-7);
  return formatClock(tenths / 10) + '.' + (tenths % 10);
};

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

/**
 * 根据示例单集及其角色创建独立画本，供首次进入导演台时使用。
 */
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
  if (/推门|门被|木门|吱呀/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-door`,
      name: '推门',
      icon: 'DoorOpen',
      offsetSec: 0.2,
      durationSec: 1.4,
      volume: 0.84,
      assetId: 'sfx-067-01',
    });
  }
  if (/敲门|叩门|咚咚/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-knock`,
      name: '木门 · 敲门三声',
      icon: 'DoorOpen',
      offsetSec: 0.1,
      durationSec: 1.2,
      volume: 0.84,
      assetId: 'sfx-016-01',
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
      assetId: 'sfx-068-01',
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
      assetId: 'sfx-005-01',
    });
  }
  if (/脚步|走近|石阶|木杖|石板/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-step`,
      name: '脚步',
      icon: 'Footprints',
      offsetSec: 0.1,
      durationSec: 1.5,
      volume: 0.8,
      assetId: 'sfx-066-01',
    });
  }
  if (/倒茶|斟酒|茶壶/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-tea`,
      name: '茶水 · 倾倒入杯',
      icon: 'Bell',
      offsetSec: 0.2,
      durationSec: 2.1,
      volume: 0.82,
      assetId: 'sfx-007-01',
    });
  }
  if (/瓷碗|摔碗|碗碎|茶盏碎/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-bowl`,
      name: '瓷碗摔碎',
      icon: 'AlertTriangle',
      offsetSec: 0.3,
      durationSec: 1.8,
      volume: 0.86,
      enKeyword: 'ceramic bowl shatter smash',
    });
  }
  if (/火车|汽笛|鸣笛/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-train`,
      name: '火车鸣笛',
      icon: 'Compass',
      offsetSec: 0.4,
      durationSec: 3.4,
      volume: 0.85,
      enKeyword: 'train horn whistle distant',
    });
  }
  if (/警笛|警车/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-siren`,
      name: '远处警笛',
      icon: 'Bell',
      offsetSec: 0.3,
      durationSec: 3.0,
      volume: 0.82,
      enKeyword: 'police siren distant',
    });
  }
  if (/算盘|拨珠/.test(text)) {
    pins.push({
      id: `${lineId}-sfx-abacus`,
      name: '拨动算盘',
      icon: 'AudioWaveform',
      offsetSec: 0.2,
      durationSec: 1.6,
      volume: 0.8,
      enKeyword: 'abacus wooden beads click',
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

const MINIMAX_EMOTION_LABEL_MAP: Readonly<Record<MiniMaxScriptEmotion, string>> = {
  calm: '平静',
  fluent: '自然',
  happy: '轻笑',
  sad: '低沉',
  angry: '冷冽',
  fearful: '紧张',
  disgusted: '冷笑',
  surprised: '惊讶',
  neutral: '平静',
};

/**
 * 将原创小说定稿时已生成的表演剧本直接转为导演台可执行画本，无需重复拆本。
 */
export const buildWorkbenchStateFromChapterScript = (
  episode: DramaEpisode,
  chapterScript: NovelChapterScript,
  characters: readonly DramaCharacter[]
): EpisodeWorkbenchState => {
  const narrator = characters.find((c) => c.roleType === 'narrator') ?? characters[0];
  const nonNarrators = characters.filter((c) => c.id !== narrator?.id);

  const lines: ScriptLine[] = chapterScript.cues.map((cue, idx) => {
    const order = idx + 1;
    const lineId = `${episode.id}-line-${order}`;
    const matchedChar =
      characters.find((c) => c.name === cue.speakerName) ??
      (cue.speakerName.includes('旁白')
        ? narrator
        : (nonNarrators[idx % Math.max(1, nonNarrators.length)] ?? narrator));
    const speakerId = matchedChar?.id ?? narrator?.id ?? 'narrator';
    const baseDurationSec = Number(Math.max(1.8, Math.min(9.5, cue.text.length * 0.24)).toFixed(1));
    const sfxPins: ScriptSfxPin[] = cue.sfxCue?.trim()
      ? [
          {
            id: `${lineId}-sfx-inherited`,
            name: cue.sfxCue.trim().slice(0, 12),
            icon: 'AudioWaveform',
            offsetSec: 0.2,
            durationSec: 1.6,
            volume: 0.84,
          },
        ]
      : guessSfxFromText(cue.text, lineId);

    return {
      id: lineId,
      order,
      speakerId,
      emotion: MINIMAX_EMOTION_LABEL_MAP[cue.emotion] ?? '平静',
      text: cue.text,
      speed: 1,
      baseDurationSec,
      durationSec: baseDurationSec,
      gapSec: cue.speakerName.includes('旁白') ? 0.55 : 0.45,
      startSec: 0,
      takes: [{ version: 1, label: '继承剧本初版', durationSec: baseDurationSec, createdAt: '刚刚' }],
      activeTakeVersion: 1,
      audioState: 'pending',
      sfxPins,
    };
  });

  recalculateTimeline(lines);

  const bgmSegments: EpisodeBgmSegment[] = [
    {
      id: 'bgm-inherited-1',
      name: chapterScript.overallBgm?.trim().slice(0, 18) || '氛围 · 叙事铺底',
      mood: '铺垫',
      fromLineOrder: 1,
      toLineOrder: null,
      color: '#60a5fa',
      volume: 0.44,
    },
  ];

  const sfxCount = lines.reduce((sum, item) => sum + item.sfxPins.length, 0);

  return {
    isParsed: true,
    lines,
    ambient: {
      id: 'amb-inherited',
      name: /雨/.test(episode.sourceText) ? '细雨环境 · 全集底噪' : '室内环境声 · 全集底噪',
      icon: 'CloudRain',
      volume: 0.34,
      enabled: true,
    },
    bgmSegments,
    messages: [
      {
        id: `msg-inherit-${Date.now()}`,
        role: 'assistant',
        content: `已直接继承原创小说定稿剧本（共 ${lines.length} 句表演台词、${sfxCount} 处音效锚点，符合 MiniMax Speech 2.8 规范），无需重复拆本；你可以直接试听、微调戏感或开始合成。`,
        traces: [
          { tool: '剧本继承', summary: `同步原小说定稿剧本 ${lines.length} 条台词与情绪标记` },
          { tool: '角色对齐', summary: `绑定本剧 ${characters.length} 位角色与对应音色` },
          { tool: '声场预置', summary: `载入 ${sfxCount} 处音效落点与 BGM 闪避包络` },
        ],
        createdAt: '刚刚',
      },
    ],
    versions: [
      { id: 'v1', label: 'v1', note: '继承原创小说定稿剧本', createdAt: '刚刚', lines: structuredClone(lines) },
    ],
    activeVersionId: 'v1',
  };
};

/**
 * 为尚未拆解的章节创建空画本，各单集不共享数组。
 */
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
): {
  /**
   * 展示在导演聊天区的回复正文
   */
  reply: string;
  /**
   * 向用户说明修改依据的步骤
   */
  traces: DirectorTraceStep[];
  /**
   * 供用户逐项确认的画本变更草案
   */
  diff: DirectorDraftDiff;
} => {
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

/**
 * 外部剧本模式一键填入的体验范例（同时包含已匹配内置音效与待补音效，便于完整体验预览闭环）
 */
export const EXTERNAL_SCRIPT_SAMPLE_TEXT = `雨下到三更，木门被缓缓推开，一阵湿冷的穿堂风卷进客栈大堂。
掌柜手里的瓷碗啪地一声摔碎在青石板上，碎片滚到台阶边。
“客官这么晚敲门，是打尖，还是来讨旧账的？”
门外的人迈步踏上石阶，鞋底沾着泥水，只冷笑了一声。
“账簿都在你柜台底下压着，不如翻出来咱们当面对清楚。”
话音未落，远天恰巧滚过一声闷雷，屋里烛火猛地晃了一晃。`;

/**
 * 在外部剧本预览页中按自然语言指令就地微调剧本草案（不触发合成扣费），返回实际变更说明。
 */
export const applyScriptPreviewAiInstruction = (
  state: EpisodeWorkbenchState,
  characters: readonly DramaCharacter[],
  instruction: string,
  sfxCatalog: readonly SfxAssetItem[],
  bgmCatalog: readonly BgmAssetItem[]
): { reply: string; changedCount: number } => {
  const prompt = instruction.trim();
  const summaries: string[] = [];
  if (!prompt || state.lines.length === 0) {
    return { reply: '请告诉我具体想调整哪一句的说话人、情绪、气口停顿、音效或背景音乐。', changedCount: 0 };
  }

  const numMatch = prompt.match(/第\s*(\d+)\s*句/);
  const targetLine = numMatch
    ? state.lines.find((line) => line.order === Number(numMatch[1]))
    : /最后一句|结尾|高潮/.test(prompt)
      ? state.lines.at(-1)
      : state.lines[0];

  // 1. 全集气口收紧 / 放缓
  if (/气口.*(收紧|紧凑|短)|节奏.*紧凑/.test(prompt)) {
    state.lines.forEach((line) => {
      line.gapSec = Number(Math.max(0.2, line.gapSec * 0.8).toFixed(2));
    });
    summaries.push('已将全集对话气口整体收紧 20%');
  } else if (/气口.*(放慢|拉长|留白)|节奏.*慢/.test(prompt)) {
    state.lines.forEach((line) => {
      line.gapSec = Number(Math.min(1.8, line.gapSec * 1.25).toFixed(2));
    });
    summaries.push('已为全集台词增加 25% 留白停顿');
  }

  // 2. 语速整体或单句调节
  if (/语速.*(快|加快|提速)/.test(prompt)) {
    const scope = numMatch && targetLine ? [targetLine] : state.lines;
    scope.forEach((line) => {
      line.speed = Number(Math.min(1.25, (line.speed || 1) + 0.08).toFixed(2));
    });
    summaries.push(numMatch && targetLine ? `第 ${targetLine.order} 句语速加快` : '全集语速微调加快');
  } else if (/语速.*(慢|放缓)/.test(prompt)) {
    const scope = numMatch && targetLine ? [targetLine] : state.lines;
    scope.forEach((line) => {
      line.speed = Number(Math.max(0.8, (line.speed || 1) - 0.08).toFixed(2));
    });
    summaries.push(numMatch && targetLine ? `第 ${targetLine.order} 句语速放缓` : '全集语速放缓');
  }

  // 3. 切换某句角色归属
  if (targetLine && /改给|换成|改成.*说|说话人/.test(prompt)) {
    const matchedChar = characters.find((c) => c.name && prompt.includes(c.name));
    if (matchedChar && matchedChar.id !== targetLine.speakerId) {
      targetLine.speakerId = matchedChar.id;
      targetLine.confidence = undefined;
      summaries.push(`第 ${targetLine.order} 句说话人已改为「${matchedChar.name}」`);
    }
  }

  // 4. 情绪调整（支持针对旁白批量或单句）
  const matchedEmotion = EMOTION_PRESETS.find((emo) => prompt.includes(emo));
  if (matchedEmotion) {
    if (/旁白/.test(prompt) && !numMatch) {
      const narrator = characters.find((c) => c.roleType === 'narrator');
      if (narrator) {
        let count = 0;
        state.lines.forEach((line) => {
          if (line.speakerId === narrator.id) {
            line.emotion = matchedEmotion;
            count += 1;
          }
        });
        if (count > 0) summaries.push(`全部 ${count} 句旁白情绪已调为「${matchedEmotion}」`);
      }
    } else if (targetLine) {
      targetLine.emotion = matchedEmotion;
      summaries.push(`第 ${targetLine.order} 句情绪已调为「${matchedEmotion}」`);
    }
  }

  // 5. 背景音乐切换
  if (/bgm|背景音乐|配乐/i.test(prompt)) {
    const matchedBgm = bgmCatalog.find((b) => prompt.includes(b.mood) || prompt.includes(b.name));
    if (matchedBgm && state.bgmSegments.length > 0) {
      const segIdx = /第\s*2\s*段|后半/.test(prompt) && state.bgmSegments.length > 1 ? 1 : 0;
      const seg = state.bgmSegments[segIdx];
      if (seg) {
        seg.name = matchedBgm.name;
        seg.mood = matchedBgm.mood;
        seg.assetId = matchedBgm.id;
        summaries.push(`第 ${segIdx + 1} 段背景音乐已切换为「${matchedBgm.name}（${matchedBgm.mood}）」`);
      }
    }
  }

  // 6. 增删音效
  if (targetLine && /去掉.*音效|删除.*音效|移除.*音效/.test(prompt)) {
    if (targetLine.sfxPins.length > 0) {
      const count = targetLine.sfxPins.length;
      targetLine.sfxPins = [];
      summaries.push(`已移除第 ${targetLine.order} 句的 ${count} 处音效`);
    }
  } else if (
    targetLine &&
    /加|补|插入|加上/.test(prompt) &&
    /音效|雷|门|脚步|心跳|刀|剑|雨|火|瓷碗|警笛|火车/.test(prompt)
  ) {
    const matchedAsset = sfxCatalog.find(
      (asset) =>
        prompt.includes(asset.name) ||
        prompt.includes(asset.object) ||
        asset.keywords.some((kw) => kw.length >= 2 && prompt.includes(kw))
    );
    if (matchedAsset) {
      targetLine.sfxPins.push({
        id: `sfx-prev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: matchedAsset.name,
        icon: matchedAsset.icon,
        offsetSec: Number((targetLine.durationSec * 0.6).toFixed(1)),
        durationSec: matchedAsset.durationSec,
        volume: 0.85,
        assetId: matchedAsset.id,
      });
      summaries.push(`已在第 ${targetLine.order} 句挂载本地库音效「${matchedAsset.name}」`);
    } else {
      const customName = /瓷碗/.test(prompt)
        ? '瓷碗摔碎'
        : /火车|汽笛/.test(prompt)
          ? '火车鸣笛'
          : /警笛/.test(prompt)
            ? '远处警笛'
            : '定制环境音效';
      targetLine.sfxPins.push({
        id: `sfx-prev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: customName,
        icon: 'AlertTriangle',
        offsetSec: Number((targetLine.durationSec * 0.6).toFixed(1)),
        durationSec: 2.0,
        volume: 0.85,
      });
      summaries.push(`已在第 ${targetLine.order} 句加入「${customName}」（当前未命中本地库，已标黄「待补素材」）`);
    }
  }

  // 兜底：若指令偏泛化，默认强化戏剧节奏
  if (summaries.length === 0 && targetLine) {
    targetLine.emotion = targetLine.emotion === '紧张' ? '凝重' : '紧张';
    targetLine.gapSec = Number(Math.max(0.3, targetLine.gapSec - 0.1).toFixed(2));
    summaries.push(
      `已润色第 ${targetLine.order} 句表演张力（情绪 →「${targetLine.emotion}」，气口收紧至 ${targetLine.gapSec}s）`
    );
  }

  recalculateTimeline(state.lines);
  return {
    reply: `${summaries.join('；')}。你可以继续输入微调，满意后点击右下角「确认剧本，进入合成」。`,
    changedCount: summaries.length,
  };
};
