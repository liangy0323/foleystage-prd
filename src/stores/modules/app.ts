import type {
  DramaCharacterDraft,
  DramaEpisode,
  DramaProject,
  EpisodeWorkbenchState,
  NovelChapter,
  CreateDramaInput,
  NovelProject,
  VoiceActorOption,
} from '@/types';
import { localDateKey } from '@/utils';

const DEFAULT_WORKSPACE_ROOT = 'D:\\FoleyStage';

const sanitizeDirSegment = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '_');
  return cleaned || '未命名有声剧';
};

const initialVoiceActors: VoiceActorOption[] = [
  {
    id: 'voice-narrator-deep',
    label: '演播男声 · 低沉稳重',
    provider: 'MiniMax 2.8-hd',
    gender: 'male',
    ageGroup: 'middle',
    style: '长篇叙事、沉稳克制、停顿考究',
    source: 'preset',
  },
  {
    id: 'voice-narrator-warm',
    label: '温润叙事女声 · 书卷气',
    provider: 'MiniMax 2.8-hd',
    gender: 'female',
    ageGroup: 'young',
    style: '娓娓道来、细腻克制、适合志怪与情感线',
    source: 'preset',
  },
  {
    id: 'voice-male-lead-cold',
    label: '清冷青年音 · 微哑（克隆）',
    provider: 'CosyVoice 本地',
    gender: 'male',
    ageGroup: 'young',
    style: '冷峻少言、带三分讽意与气息感',
    source: 'clone',
  },
  {
    id: 'voice-male-lead-firm',
    label: '干练捕快男声 · 爽朗果断',
    provider: 'Qwen 3.1-plus',
    gender: 'male',
    ageGroup: 'middle',
    style: '语速利落、警觉坚定',
    source: 'preset',
  },
  {
    id: 'voice-female-lead-clear',
    label: '清越飒爽女声 · 侠气',
    provider: 'Qwen 3.1-plus',
    gender: 'female',
    ageGroup: 'young',
    style: '清亮干脆、情绪张力强，适合女一重场戏',
    source: 'preset',
  },
  {
    id: 'voice-female-soft',
    label: '慵懒温润女声 · 掌柜',
    provider: 'Qwen 音色设计',
    gender: 'female',
    ageGroup: 'middle',
    style: '带笑意与试探尾音、层次细腻',
    source: 'preset',
  },
  {
    id: 'voice-youth-bright',
    label: '清朗少年音 · 机敏',
    provider: 'Qwen 音色设计',
    gender: 'male',
    ageGroup: 'youth',
    style: '轻快灵动、适合少年配角或灵宠',
    source: 'preset',
  },
  {
    id: 'voice-elder-gravel',
    label: '沧桑老者音 · 沙哑厚重',
    provider: 'MiniMax 2.8-hd',
    gender: 'male',
    ageGroup: 'elder',
    style: '历经世事、适合幕后老江湖与高人',
    source: 'preset',
  },
];

const initialNovels: NovelProject[] = [
  {
    id: 'novel-rainy-blade',
    title: '雨夜刀声',
    genre: '武侠悬疑',
    mode: 'original',
    worldBible: '明末暗夜江湖，官道孤庙。人物克制寡言，避免现代口语；偏重风雨、兵器与沉默留白。',
    characters: [
      { id: 'nc-1', name: '旁白', color: '#64748b', persona: '克制沉稳、镜头感强', relations: '全知视角' },
      {
        id: 'nc-2',
        name: '沈青梧',
        color: '#2563eb',
        persona: '冷峻少言、带三分讽意',
        relations: '旧案幸存者，与陆昭亦敌亦友',
      },
      { id: 'nc-3', name: '陆昭', color: '#7c3aed', persona: '警觉干练、说话干脆', relations: '追查旧刀下落的捕头' },
      {
        id: 'nc-4',
        name: '老板娘',
        color: '#0d9488',
        persona: '圆滑试探、话里有话',
        relations: '荒庙客栈掌柜，暗藏线索',
      },
    ],
    chapters: [
      {
        id: 'ch-rb-1',
        index: 1,
        title: '第 1 章 · 破庙夜雨',
        content:
          '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。\n“这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。”沈青梧低声冷笑。\n陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”\n老板娘端着酒壶走近，轻叹一声：“二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。”',
        updatedAt: '10 分钟前',
      },
      {
        id: 'ch-rb-2',
        index: 2,
        title: '第 2 章 · 荒驿残灯',
        content:
          '雷声滚过山脊，庙门被人从外猛地推开半尺，冷风裹着湿泥灌了进来。\n沈青梧指节微动，刀锋出鞘三寸：“既然来了，何必躲在檐下淋雨？”\n门外沉默片刻，只传来木杖敲击石阶的笃笃声。',
        updatedAt: '昨天',
      },
      {
        id: 'ch-rb-3',
        index: 3,
        title: '第 3 章 · 洛阳旧账',
        content:
          '油灯渐弱，桌上的半张焦黄名册终于摊开在三人眼前。\n陆昭盯着末尾那个被墨迹划去的名字，喉结滚动了一下：“这笔账，根本不是冲着你来的。”',
        updatedAt: '昨天',
      },
    ],
    updatedAt: '10 分钟前',
  },
];

const initialDramas: DramaProject[] = [
  {
    id: 'drama-rainy-blade',
    title: '雨夜刀声',
    author: '本地原创',
    description: '关联本地原创小说《雨夜刀声》，单集精修多人悬疑有声剧。',
    sourceType: 'novel',
    linkedNovelId: 'novel-rainy-blade',
    enableWebResearch: false,
    workspaceDir: 'D:\\FoleyStage\\projects\\雨夜刀声_rb01',
    bibleMdPath: 'D:\\FoleyStage\\projects\\雨夜刀声_rb01\\雨夜刀声.md',
    worldBible: '明末暗夜江湖，官道孤庙。人物克制寡言，避免现代口语；偏重风雨、兵器与沉默留白。',
    characters: [
      {
        id: 'dc-1',
        name: '旁白',
        roleType: 'narrator',
        gender: 'male',
        ageGroup: 'middle',
        color: '#64748b',
        persona: '克制沉稳、镜头感强',
        relations: '全知视角',
        voiceId: 'voice-narrator-deep',
        ttsEngine: 'MiniMax 2.8-hd',
        voiceLabel: '演播男声 · 低沉稳重',
      },
      {
        id: 'dc-2',
        name: '沈青梧',
        roleType: 'lead',
        gender: 'male',
        ageGroup: 'young',
        color: '#2dd4bf',
        persona: '冷峻少言、带三分讽意',
        relations: '旧案幸存者，与陆昭亦敌亦友',
        voiceId: 'voice-male-lead-cold',
        ttsEngine: 'CosyVoice 本地',
        voiceLabel: '清冷青年音 · 微哑（克隆）',
      },
      {
        id: 'dc-3',
        name: '陆昭',
        roleType: 'lead',
        gender: 'male',
        ageGroup: 'middle',
        color: '#60a5fa',
        persona: '警觉干练、说话干脆',
        relations: '追查旧刀下落的捕头',
        voiceId: 'voice-male-lead-firm',
        ttsEngine: 'Qwen 3.1-plus',
        voiceLabel: '干练捕快男声 · 爽朗果断',
      },
      {
        id: 'dc-4',
        name: '老板娘',
        roleType: 'supporting',
        gender: 'female',
        ageGroup: 'middle',
        color: '#f59e0b',
        persona: '圆滑试探、话里有话',
        relations: '荒庙客栈掌柜',
        voiceId: 'voice-female-soft',
        ttsEngine: 'Qwen 音色设计',
        voiceLabel: '慵懒温润女声 · 掌柜',
      },
    ],
    episodes: [
      {
        id: 'ep-rb-1',
        dramaId: 'drama-rainy-blade',
        index: 1,
        title: '第 1 集 · 破庙夜雨',
        sourceChapterId: 'ch-rb-1',
        sourceChapterTitle: '第 1 章 · 破庙夜雨',
        sourceText:
          '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。\n“这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。”沈青梧低声冷笑。\n陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”\n老板娘端着酒壶走近，轻叹一声：“二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。”',
        durationText: '01:55',
        lineCount: 24,
        flaggedCount: 2,
        estimatedCost: '¥0.67',
        status: 'reviewing',
        updatedAt: '刚刚更新',
      },
    ],
    updatedAt: '刚刚更新',
  },
  {
    id: 'drama-manual-sample',
    title: '深空回响',
    author: '',
    description: '外部自带文案创建的独立有声剧项目（当前 0 集，等待粘贴第 1 集文案）。',
    sourceType: 'manual',
    enableWebResearch: true,
    workspaceDir: 'D:\\FoleyStage\\projects\\深空回响_sk02',
    bibleMdPath: 'D:\\FoleyStage\\projects\\深空回响_sk02\\深空回响.md',
    worldBible: '',
    characters: [],
    episodes: [],
    updatedAt: '1 小时前',
  },
];

const estimateLines = (text: string): number => {
  const parts = text
    .split(/[\n。！？!?]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  return Math.max(parts.length, 1);
};

/**
 * 维护当前会话的作品、编辑索引与单集快照。操作按标识定位，目标不存在时返回空值或跳过。播放时钟与频谱不进入此仓库。
 */
export const useAppStore = defineStore('app', () => {
  const isSidebarCollapsed = ref(false);
  const isSettingsOpen = ref(false);
  const workspaceRoot = ref(DEFAULT_WORKSPACE_ROOT);
  const voiceActors = ref<VoiceActorOption[]>(structuredClone(initialVoiceActors));
  const novels = ref<NovelProject[]>(structuredClone(initialNovels));
  const dramas = ref<DramaProject[]>(structuredClone(initialDramas));
  const workbenchCache = reactive<Record<string, EpisodeWorkbenchState>>({});

  const createdNovels = ref(initialNovels.length);
  const createdDramas = ref(initialDramas.length);

  // 演示工程按其初始活跃顺序排列，之后按会话中的实际编辑时间排序。
  const lastEdit = reactive<Record<string, number>>({});
  const lastEditedUnit = reactive<Record<string, string>>({});
  const activity = reactive<Record<string, Record<'chapters' | 'episodes', Set<string>>>>({});
  const markEdit = (projectId: string, kind?: 'chapters' | 'episodes', itemId?: string) => {
    const now = new Date();
    lastEdit[projectId] = now.getTime();
    if (!itemId) return;
    lastEditedUnit[projectId] = itemId;
    if (!kind) return;
    const key = localDateKey(now);
    activity[key] ??= { chapters: new Set(), episodes: new Set() };
    activity[key][kind].add(`${projectId}/${itemId}`);
  };

  const buildDramaPaths = (title: string, shortId: string): Pick<DramaProject, 'workspaceDir' | 'bibleMdPath'> => {
    const safeTitle = sanitizeDirSegment(title);
    const root = workspaceRoot.value.replace(/[\\/]+$/, '') || DEFAULT_WORKSPACE_ROOT;
    const workspaceDir = `${root}\\projects\\${safeTitle}_${shortId}`;
    return {
      workspaceDir,
      bibleMdPath: `${workspaceDir}\\${safeTitle}.md`,
    };
  };

  const getVoiceActorById = (voiceId: string): VoiceActorOption | undefined =>
    voiceActors.value.find((item) => item.id === voiceId);

  const toggleSidebar = (): void => {
    isSidebarCollapsed.value = !isSidebarCollapsed.value;
  };

  const openSettings = (): void => {
    isSettingsOpen.value = true;
  };

  const closeSettings = (): void => {
    isSettingsOpen.value = false;
  };

  const getNovelById = (id: string): NovelProject | undefined => novels.value.find((item) => item.id === id);

  const getDramaById = (id: string): DramaProject | undefined => dramas.value.find((item) => item.id === id);

  const getEpisodeById = (dramaId: string, episodeId: string): DramaEpisode | undefined => {
    return getDramaById(dramaId)?.episodes.find((item) => item.id === episodeId);
  };

  const recentEpisodes = computed(() => {
    return dramas.value
      .flatMap((drama) =>
        drama.episodes.map((ep) => ({
          dramaId: drama.id,
          dramaTitle: drama.title,
          coverUrl: drama.coverUrl,
          episodeId: ep.id,
          episodeIndex: ep.index,
          episodeTitle: ep.title,
          durationText: ep.durationText,
        }))
      )
      .slice(0, 5);
  });

  /**
   * 新建本地小说（上游供稿）
   */
  const createNovel = (input: Pick<NovelProject, 'title' | 'genre' | 'mode' | 'worldBible'>): NovelProject => {
    const novel: NovelProject = {
      id: `novel-${Date.now()}`,
      title: input.title.trim() || '未命名小说',
      genre: input.genre.trim() || '悬疑故事',
      mode: input.mode,
      worldBible: input.worldBible.trim(),
      characters: [
        { id: `nc-${Date.now()}`, name: '旁白', color: '#64748b', persona: '沉稳克制', relations: '全知视角' },
      ],
      chapters: [
        {
          id: `ch-${Date.now()}`,
          index: 1,
          title: '第 1 章 · 开篇',
          content: '',
          updatedAt: '刚刚创建',
        },
      ],
      updatedAt: '刚刚创建',
    };
    novels.value.unshift(novel);
    createdNovels.value++;
    markEdit(novel.id);
    return novel;
  };

  const addNovelChapter = (novelId: string, title?: string): NovelChapter | undefined => {
    const novel = getNovelById(novelId);
    if (!novel) return undefined;
    const nextIndex = novel.chapters.length + 1;
    const chapter: NovelChapter = {
      id: `ch-${Date.now()}`,
      index: nextIndex,
      title: title?.trim() || `第 ${nextIndex} 章 · 未命名`,
      content: '',
      updatedAt: '刚刚创建',
    };
    novel.chapters.push(chapter);
    // 空白新章只更新续写位置，输入内容后再计入热力图。
    markEdit(novel.id, undefined, chapter.id);
    novel.updatedAt = '刚刚更新';
    return chapter;
  };

  const updateNovelChapter = (
    novelId: string,
    chapterId: string,
    patch: Partial<Pick<NovelChapter, 'title' | 'content'>>
  ): void => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter) return;
    markEdit(novelId, 'chapters', chapterId);
    if (patch.title !== undefined) chapter.title = patch.title;
    if (patch.content !== undefined) chapter.content = patch.content;
    chapter.updatedAt = '刚刚保存';
    novel.updatedAt = '刚刚保存';
  };

  /**
   * 新建有声剧（两步向导落库：支持自带文案/Agent 联网立意、或关联本地小说，初始 0 集）
   */
  const createDramaWithCast = (input: CreateDramaInput): DramaProject => {
    const cleanTitle = input.title.trim() || '未命名有声剧';
    const shortId = Date.now().toString(36).slice(-5);
    const dramaId = `drama-${shortId}`;
    const paths = buildDramaPaths(cleanTitle, shortId);
    const linkedNovel = input.linkedNovelId ? getNovelById(input.linkedNovelId) : undefined;

    const drama: DramaProject = {
      id: dramaId,
      title: cleanTitle,
      author: input.author.trim(),
      coverUrl: input.coverUrl || linkedNovel?.coverUrl,
      description:
        input.description?.trim() ||
        (linkedNovel
          ? `关联本地小说《${linkedNovel.title}》（${linkedNovel.genre}）· 按需挑选章节逐集制作。`
          : input.worldBible
              .trim()
              .split('\n')[0]
              ?.replace(/^#+\s*/, '') || '本地有声剧工程。'),
      sourceType: linkedNovel ? 'novel' : 'manual',
      linkedNovelId: linkedNovel?.id,
      enableWebResearch: linkedNovel ? false : input.enableWebResearch,
      workspaceDir: paths.workspaceDir,
      bibleMdPath: paths.bibleMdPath,
      worldBible: input.worldBible.trim(),
      characters: input.characters
        .filter((item) => item.name.trim().length > 0)
        .map((item, index) => {
          const voice = getVoiceActorById(item.voiceId);
          return {
            id: item.id || `dc-${shortId}-${index}`,
            name: item.name.trim(),
            roleType: item.roleType,
            gender: item.gender,
            ageGroup: item.ageGroup,
            color: item.color,
            persona: item.persona.trim(),
            relations: '',
            voiceId: voice?.id ?? '',
            ttsEngine: voice?.provider ?? '',
            voiceLabel: voice?.label ?? '暂未绑定音色',
          };
        }),
      episodes: [],
      updatedAt: '刚刚创建',
    };

    dramas.value.unshift(drama);
    createdDramas.value++;
    markEdit(drama.id);
    return drama;
  };

  /**
   * 在某部有声剧下新建单集（单向快照：创建后与原小说章节解耦）
   */
  const createEpisode = (
    dramaId: string,
    input: Pick<DramaEpisode, 'title' | 'sourceText' | 'sourceChapterId' | 'sourceChapterTitle'>
  ): DramaEpisode | undefined => {
    const drama = getDramaById(dramaId);
    if (!drama) return undefined;
    const nextIndex = drama.episodes.length + 1;
    const lineCount = estimateLines(input.sourceText);
    const episode: DramaEpisode = {
      id: `ep-${Date.now()}`,
      dramaId,
      index: nextIndex,
      title: input.title.trim() || `第 ${nextIndex} 集`,
      sourceChapterId: input.sourceChapterId,
      sourceChapterTitle: input.sourceChapterTitle,
      sourceText: input.sourceText,
      durationText: '00:00',
      lineCount,
      flaggedCount: lineCount > 3 ? 2 : 0,
      estimatedCost: `¥${Math.max(0.25, lineCount * 0.03).toFixed(2)}`,
      status: 'draft',
      updatedAt: '刚刚创建',
    };
    drama.episodes.push(episode);
    markEdit(dramaId, 'episodes', episode.id);
    drama.updatedAt = '刚刚更新';
    return episode;
  };

  /**
   * 重选最新章节重做单集（显式覆盖本集文案快照，重新拆画本）
   */
  const rebuildEpisodeFromChapter = (dramaId: string, episodeId: string, chapterId: string): void => {
    const drama = getDramaById(dramaId);
    if (!drama?.linkedNovelId) return;
    const novel = getNovelById(drama.linkedNovelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    const episode = drama.episodes.find((item) => item.id === episodeId);
    if (!chapter || !episode) return;
    episode.sourceChapterId = chapter.id;
    episode.sourceChapterTitle = chapter.title;
    episode.sourceText = chapter.content;
    episode.lineCount = estimateLines(chapter.content);
    // 重拉后原文已被替换，旧画本和试听长度不再对应当前章节。
    delete workbenchCache[episodeId];
    episode.durationText = '00:00';
    episode.flaggedCount = 0;
    episode.status = 'draft';
    episode.updatedAt = '已重拉最新章节';
    markEdit(dramaId, 'episodes', episodeId);
    drama.updatedAt = '刚刚更新';
  };

  const updateDramaBible = (dramaId: string, worldBible: string): void => {
    const drama = getDramaById(dramaId);
    if (!drama) return;
    drama.worldBible = worldBible;
    markEdit(dramaId);
    drama.updatedAt = '刚刚更新';
  };

  const updateDramaCharacters = (dramaId: string, drafts: readonly DramaCharacterDraft[]): void => {
    const drama = getDramaById(dramaId);
    if (!drama) return;
    drama.characters = drafts
      .filter((item) => item.name.trim().length > 0)
      .map((item, idx) => {
        const voice = getVoiceActorById(item.voiceId);
        return {
          id: item.id || `dc-${Date.now()}-${idx}`,
          name: item.name.trim(),
          roleType: item.roleType,
          gender: item.gender,
          ageGroup: item.ageGroup,
          color: item.color,
          persona: item.persona.trim(),
          relations: '',
          voiceId: voice?.id ?? '',
          ttsEngine: voice?.provider ?? '',
          voiceLabel: voice?.label ?? '暂未绑定音色',
        };
      });
    markEdit(dramaId);
    drama.updatedAt = '刚刚更新';
  };

  const deleteEpisode = (dramaId: string, episodeId: string): void => {
    const drama = getDramaById(dramaId);
    if (!drama?.episodes.some((item) => item.id === episodeId)) return;
    if (lastEditedUnit[dramaId] === episodeId) delete lastEditedUnit[dramaId];
    drama.episodes = drama.episodes.filter((item) => item.id !== episodeId);
    drama.episodes.forEach((ep, idx) => {
      ep.index = idx + 1;
    });
    delete workbenchCache[episodeId];
    markEdit(dramaId);
    drama.updatedAt = '刚刚更新';
  };

  const updateCharacterVoice = (dramaId: string, characterId: string, voiceId: string): void => {
    const drama = getDramaById(dramaId);
    const char = drama?.characters.find((item) => item.id === characterId);
    const voice = getVoiceActorById(voiceId);
    if (!drama || !char || !voice) return;
    char.voiceId = voice.id;
    char.voiceLabel = voice.label;
    char.ttsEngine = voice.provider;
    markEdit(dramaId);
    drama.updatedAt = '刚刚更新';
  };

  const updateEpisodeWorkbenchMeta = (
    dramaId: string,
    episodeId: string,
    patch: Partial<
      Pick<DramaEpisode, 'sourceText' | 'lineCount' | 'flaggedCount' | 'durationText' | 'estimatedCost' | 'status'>
    >
  ): void => {
    const drama = getDramaById(dramaId);
    const episode = drama?.episodes.find((item) => item.id === episodeId);
    if (!drama || !episode) return;
    if (patch.sourceText !== undefined) episode.sourceText = patch.sourceText;
    if (patch.lineCount !== undefined) episode.lineCount = patch.lineCount;
    if (patch.flaggedCount !== undefined) episode.flaggedCount = patch.flaggedCount;
    if (patch.durationText !== undefined) episode.durationText = patch.durationText;
    if (patch.estimatedCost !== undefined) episode.estimatedCost = patch.estimatedCost;
    if (patch.status !== undefined) episode.status = patch.status;
    episode.updatedAt = '刚刚更新';
    markEdit(dramaId, 'episodes', episodeId);
    drama.updatedAt = '刚刚更新';
  };

  const getWorkbenchState = (episodeId: string): EpisodeWorkbenchState | undefined => workbenchCache[episodeId];

  const setWorkbenchState = (episodeId: string, state: EpisodeWorkbenchState): void => {
    workbenchCache[episodeId] = state;
  };

  const releaseDramaCover = (url?: string) => {
    if (!url?.startsWith('blob:')) return;
    if (novels.value.some((item) => item.coverUrl === url) || dramas.value.some((item) => item.coverUrl === url))
      return;
    URL.revokeObjectURL(url);
  };

  const updateDramaInfo = (id: string, patch: Partial<Pick<DramaProject, 'title' | 'coverUrl'>>): void => {
    const drama = getDramaById(id);
    if (!drama) return;
    const previous = drama.coverUrl;
    Object.assign(drama, patch);
    if (previous !== drama.coverUrl) releaseDramaCover(previous);
    drama.updatedAt = '刚刚更新';
    markEdit(id);
  };

  const deleteDrama = (dramaId: string): void => {
    const drama = getDramaById(dramaId);
    if (!drama) return;
    const coverUrl = drama.coverUrl;
    drama.episodes.forEach(({ id }) => {
      delete workbenchCache[id];
    });
    delete lastEdit[dramaId];
    delete lastEditedUnit[dramaId];
    dramas.value = dramas.value.filter((item) => item.id !== dramaId);
    releaseDramaCover(coverUrl);
  };

  const restoreSampleProjects = (): void => {
    if (dramas.value.length === 0) {
      dramas.value = structuredClone(initialDramas);
    }
    if (novels.value.length === 0) {
      novels.value = structuredClone(initialNovels);
    }
  };

  return {
    isSidebarCollapsed,
    isSettingsOpen,
    workspaceRoot,
    voiceActors,
    novels,
    dramas,
    recentEpisodes,
    createdNovels,
    createdDramas,
    lastEdit,
    lastEditedUnit,
    activity,
    toggleSidebar,
    openSettings,
    closeSettings,
    buildDramaPaths,
    getVoiceActorById,
    getNovelById,
    getDramaById,
    getEpisodeById,
    createNovel,
    addNovelChapter,
    updateNovelChapter,
    createDramaWithCast,
    updateDramaInfo,
    updateDramaBible,
    updateDramaCharacters,
    updateCharacterVoice,
    updateEpisodeWorkbenchMeta,
    getWorkbenchState,
    setWorkbenchState,
    createEpisode,
    rebuildEpisodeFromChapter,
    deleteEpisode,
    deleteDrama,
    restoreSampleProjects,
  };
});
