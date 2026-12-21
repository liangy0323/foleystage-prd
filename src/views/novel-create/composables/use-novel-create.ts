import { ROLE_COLORS } from '@/constants';
import { toast, useAudioPlayer } from '@/composables';
import {
  buildNovelBookMarkdown,
  evaluateBookDimensions,
  parseBookMarkdownPatch,
  stripChapterIndexPrefix,
} from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type {
  CharacterAgeGroup,
  CharacterGender,
  CreateNovelChapterInput,
  DraftOutlineChapter,
  IdeaSample,
  NovelCharacter,
  NovelDimensionCheckItem,
  NovelIdeationMessage,
  NovelOutlineRole,
  NovelPov,
  NovelSceneCard,
  NovelThreadLink,
  SegmentedOption,
  SelectOption,
  VoiceActorOption,
} from '@/types';

const IDEA_SAMPLES: readonly IdeaSample[] = [
  {
    label: '渡口两文钱',
    genre: '古风悬疑',
    pov: 'first',
    idea: '渡口收钱，活人两文，死人免钱。姐姐把活着的弟弟藏进薄棺，想在雨夜混过官差盘查，却被收钱老周问了一句“里头那个多大了”。',
    detailOne: '渡口规矩：活人两文，死人免钱',
    detailTwo: '收钱老周心虚时会把抽屉里的铜钱反复数两遍',
  },
  {
    label: '夜班药房处方',
    genre: '都市奇谈',
    pov: 'third_limited',
    idea: '凌晨两点值班的药师收到一张十年前死去师父笔迹的处方单，抓药的人却问他“你明天是不是要辞职”。',
    detailOne: '凌晨两点半的窗口只递出没有患者姓名的手写黄纸处方',
    detailTwo: '老药师抓完安神药习惯用秤杆敲两下柜沿',
  },
  {
    label: '失物招领处回声',
    genre: '科幻短篇',
    pov: 'third_limited',
    idea: '地铁末班失物招领处收到一只一直在录音的旧磁带机，倒带听见的竟是明天早高峰才会发生的求救。',
    detailOne: '失物登记簿的红印泥总沾在翻页右下角',
    detailTwo: '末班车停运前站台广播会有一秒电流杂音',
  },
];

const makeChapter = (
  id: string,
  index: number,
  title: string,
  sceneCard: NovelSceneCard,
  role?: NovelOutlineRole,
  isKeyTurn?: boolean
): DraftOutlineChapter => ({
  id,
  index,
  title: stripChapterIndexPrefix(title),
  content: '',
  role,
  isKeyTurn,
  sceneCard,
});

const inferCharacterGender = (ch: NovelCharacter): CharacterGender => {
  if (/女|娘|姐|妹|公主|夫人|姑娘|她/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'female';
  return 'male';
};

const inferCharacterAge = (ch: NovelCharacter): CharacterAgeGroup => {
  if (/老|爷|翁|长老|师父|五十|六十/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'elder';
  if (/少|童|弟|妹|学徒/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'youth';
  if (/掌柜|捕头|管事|中年|三十|四十/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'middle';
  return 'young';
};

/**
 * 基于角色人设与口癖，自动拼出遵循正向描写原则的 MiniMax voice_design 草稿 Prompt
 */
export const buildSuggestedVoicePrompt = (ch: NovelCharacter, genre: string): string => {
  const gender = inferCharacterGender(ch);
  const age = inferCharacterAge(ch);
  const ageDesc =
    age === 'elder' ? '50多岁' : age === 'middle' ? '35岁左右' : age === 'youth' ? '17岁左右' : '24岁左右';
  const genderDesc = gender === 'female' ? '中国女性' : '中国男性';
  const habits = ch.voiceHabits?.trim() || '吐字清晰松弛，贴近麦克风自然对白质感';
  return `${ageDesc}${genderDesc}，${genre || '悬疑'}故事中的「${ch.name}」，性格${ch.persona || '克制立体'}；声线自然有生活呼吸感，${habits}。`;
};

const inferSeedDraftFromIdea = (
  rawIdea: string,
  genre: string,
  pov: NovelPov
): {
  title: string;
  theme: string;
  premise: string;
  subplot: string;
  cost: string;
  endingAnchor: string;
  styleGuide: string;
  uniqueDetails: string[];
  characters: NovelCharacter[];
  chapters: DraftOutlineChapter[];
  threads: NovelThreadLink[];
} => {
  const idea = rawIdea.trim();
  const isFerry = /渡口|两文|薄棺|老周/.test(idea);
  if (isFerry) {
    return {
      title: '渡口两文钱',
      theme: '规矩从不庇护弱者，绝境里敢把旁观者拖进局中，才能替亲人换一夜生路。',
      premise: '姐姐把活着的弟弟藏进薄棺想在雨夜混过渡口，被收钱老周一句反问逼入绝境，只能反客为主把老周拖进假丧事。',
      subplot: '老周抽屉里私藏三张倒卖的假死籍，官差追查的逃童旧案正牵连他自己。',
      cost: '为替老周保命销册，姐姐必须顶替死籍离乡，从此隐姓埋名。',
      endingAnchor: '弟弟随船平安离岸，渡口天亮后账簿上只多出一笔无名两文钱。（标防剧透）',
      styleGuide: '第一人称冷峻志怪悬疑；短句推进、用铜钱与铁尺敲棺的声响衬托紧绷感，少心理总结、忌现代口语。',
      uniqueDetails: [
        '渡口旧规：活人两文，死人免钱',
        '老周心虚时会把抽屉里的铜钱反复数两遍',
        '差役铁尺轻叩薄棺木板的空响',
      ],
      characters: [
        {
          id: 'nc-c-1',
          name: '旁白',
          color: ROLE_COLORS[0],
          persona: '克制沉稳、镜头感强',
          voiceHabits: '短句留白，托住江风与雨夜氛围',
          relations: '全书叙事视角',
        },
        {
          id: 'nc-c-2',
          name: '沈阿姐',
          color: ROLE_COLORS[1],
          persona: '外柔内狠，绝境里敢反客为主拖旁观者下水',
          voiceHabits: '短句冷静，绝不主动解释多余细节',
          relations: '冒死带弟弟过江的孤女',
        },
        {
          id: 'nc-c-3',
          name: '老周',
          color: ROLE_COLORS[2],
          persona: '守渡二十年的油滑老手，贪小利却最怕背人命官司',
          voiceHabits: '话锋慢半拍，爱敲抽屉数铜钱掩饰心虚',
          relations: '渡口收钱摆渡人，掌握放行竹牌',
        },
        {
          id: 'nc-c-4',
          name: '赵差役',
          color: ROLE_COLORS[3],
          persona: '奉命核查逃童名册，听声辨疑极敏锐',
          voiceHabits: '问话短硬，习惯贴近棺板敲铁尺试探',
          relations: '夜渡盘查官差',
        },
      ],
      chapters: [
        makeChapter(
          'ch-c-1',
          1,
          '两枚铜钱',
          {
            goal: '交完两文渡钱，把藏着活弟弟的薄棺抬上渡船',
            obstacle: '老周发问试探，身后差役盯紧薄棺',
            turn: '沈阿姐当众反称老周上个月吃过丧席，把老周拽进假丧事',
            exitHook: '差役铁尺磕在棺板上，逼老周当场报出死者名姓',
          },
          'setup'
        ),
        makeChapter(
          'ch-c-2',
          2,
          '错名销册',
          {
            goal: '借暗语让老周报出不会当场穿帮的假名',
            obstacle: '失踪孩童名册就在差役手里',
            turn: '老周故意报出早夭儿子的旧名，差役却猛然核对年份',
            exitHook: '差役合上名册冷笑：那孩子不是去年就烧成灰了吗',
          },
          'escalate'
        ),
        makeChapter(
          'ch-c-3',
          3,
          '棺底回响',
          {
            goal: '撑过抬棺登船前的第二次敲板查验',
            obstacle: '江浪晃动船板，棺内弟弟发烧咳嗽随时露馅',
            turn: '老周打翻油灯借火势遮掩咳嗽声，却反扣放行竹牌追问真相',
            exitHook: '黑雾江面浮出一艘挂官灯的快船直奔渡口',
          },
          'escalate'
        ),
        makeChapter(
          'ch-c-4',
          4,
          '江心对质',
          {
            goal: '稳住动摇的老周不在官船靠帮前倒戈交人',
            obstacle: '官船贴出双倍赏银',
            turn: '沈阿姐点破老周抽屉里三张假死籍才是县衙通缉案根源',
            exitHook: '铁钩砸上船舷，提灯官差亲自跨进船舱',
          },
          'twist',
          true
        ),
        makeChapter(
          'ch-c-5',
          5,
          '借死换生',
          {
            goal: '保住弟弟性命并让渡船按规放行',
            obstacle: '官差认出老周笔迹，必须交出一名活口画押',
            turn: '沈阿姐拍出路引顶下死籍，反逼官差按渡口旧规放船',
            exitHook: '薄棺落地瞬间，里头传出弟弟急促撞板声',
          },
          'climax'
        ),
        makeChapter(
          'ch-c-6',
          6,
          '寒江无名',
          {
            goal: '送弟弟随船离岸并彻底斩断追踪',
            obstacle: '码头已被官兵合围',
            turn: '老周甩出两枚旧铜钱替阿姐顶了一刻钟，姐弟从此易名',
            exitHook: '渡口天亮，账簿上只多出一笔无名两文钱',
          },
          'resolve'
        ),
      ],
      threads: [
        { id: 'th-c-1', label: '老周抽屉里私藏的三张假死籍', setupChapterId: 'ch-c-1', payoffChapterId: 'ch-c-4' },
        { id: 'th-c-2', label: '老周亡儿旧名与销册年份冲突', setupChapterId: 'ch-c-2', payoffChapterId: 'ch-c-5' },
      ],
    };
  }

  const shortTitle = idea.slice(0, 10).replace(/[，。！？、\s“”"']/g, '') || '未命名原创故事';
  return {
    title: shortTitle,
    theme: `围绕「${shortTitle}」撕开体面表象：在信息不对等的孤境里，每一次隐瞒都要付出现实代价。`,
    premise: idea,
    subplot: '表面看似偶然的异常事件背后，其实藏着三年前一桩被刻意抹去署名的旧账。',
    cost: '若要查清真相，主角必须亲手拆穿最信任之人的体面谎言。',
    endingAnchor: '真相在天亮前公之于众，主角保住了无辜者，却永远失去了原本安稳的身份。（标防剧透）',
    styleGuide: `${pov === 'first' ? '第一人称' : '第三人称有限视角'}${genre}短篇；克制精准，重视对白交锋与环境声景留白，杜绝空泛心理总结。`,
    uniqueDetails: ['深夜独有的环境底噪与细微金属/纸张声响', '关键人物紧张时的下意识手部小动作'],
    characters: [
      {
        id: 'nc-g-0',
        name: '旁白',
        color: ROLE_COLORS[0],
        persona: '克制沉稳、镜头感强',
        voiceHabits: '短句留白，交代空间与氛围',
        relations: '叙事视角',
      },
      {
        id: 'nc-g-1',
        name: '林砚',
        color: ROLE_COLORS[1],
        persona: '敏锐克制、重细节不轻信空话的主角',
        voiceHabits: '短句直问，擅长抓对方逻辑破绽',
        relations: '卷入核心异常的当事者',
      },
      {
        id: 'nc-g-2',
        name: '陈掌柜',
        color: ROLE_COLORS[2],
        persona: '表面圆滑周到，实则握有旧案关键底牌',
        voiceHabits: '语速偏缓，习惯反问试探、留三分余地',
        relations: '知情却隐瞒真相的熟人对手',
      },
    ],
    chapters: [
      makeChapter(
        'ch-g-1',
        1,
        '不速物证',
        {
          goal: '核验那件不该出现在眼前的异常物证',
          obstacle: '送物人话锋滴水不漏且暗藏试探',
          turn: '主角从细微声响与笔迹破绽反将一军，逼出后巷线索',
          exitHook: '门外传来第三串不合拍的脚步声',
        },
        'setup'
      ),
      makeChapter(
        'ch-g-2',
        2,
        '旧账浮面',
        {
          goal: '赶在盘查封锁前查清旧账牵连之人',
          obstacle: '目击者突然翻供，原始记录缺了一页',
          turn: '发现缺页末尾竟留着主角熟悉之人的签名印记',
          exitHook: '签字落款日期指向明天清晨',
        },
        'escalate'
      ),
      makeChapter(
        'ch-g-3',
        3,
        '体面谎言',
        {
          goal: '与陈掌柜当面对质三年前旧案',
          obstacle: '对方以无辜者安危相挟',
          turn: '陈掌柜实则在替另一人顶罪，真正设局者近在咫尺',
          exitHook: '窗外响起约定好的三声轻叩',
        },
        'twist',
        true
      ),
      makeChapter(
        'ch-g-4',
        4,
        '天明对质',
        {
          goal: '在封口前当众拼齐物证链',
          obstacle: '关键证物必须销毁或公开二选一',
          turn: '主角舍弃自身安稳身份公开真账，局势彻底翻盘',
          exitHook: '第一班早车驶过，雨声骤停',
        },
        'climax'
      ),
      makeChapter(
        'ch-g-5',
        5,
        '余音未散',
        {
          goal: '收束旧账并安顿无辜者',
          obstacle: '真相落地后旧日关系再难复原',
          turn: '主角平静承担代价离开旧地，桌上留下一张新纸条',
          exitHook: '熟悉的敲桌声在空屋里余韵未绝',
        },
        'resolve'
      ),
    ],
    threads: [{ id: 'th-g-1', label: '被刻意撕去的原始登记缺页', setupChapterId: 'ch-g-1', payoffChapterId: 'ch-g-3' }],
  };
};

/**
 * PRD 2.0 §5.2 三阶段原创小说创建流状态引擎：
 * 阶段 1：起始大输入框（灵感/详细规划）
 * 阶段 2：左聊右 book.md 实时预览（固定 10 维度 + AI 单轮确认推进 + 原生联网文风检索 + 两层软校验）
 * 阶段 3：针对性角色声音设计（完全可选、可一键跳过、明示费用与好处、设计落全局库且绑小说）→ 直进小说详情页
 */
export const useNovelCreate = () => {
  const router = useRouter();
  const route = useRoute();
  const appStore = useAppStore();
  const { createNovel, getNovelById, updateNovelInfo, getVoiceActorById } = appStore;
  const { playTrack, isTrackPlaying } = useAudioPlayer();

  const genreOptions: readonly SelectOption[] = [
    { value: '古风悬疑', label: '古风悬疑' },
    { value: '武侠悬疑', label: '武侠悬疑' },
    { value: '都市奇谈', label: '都市奇谈' },
    { value: '科幻短篇', label: '科幻短篇' },
    { value: '现实人性', label: '现实人性' },
  ];

  const povOptions: readonly SegmentedOption<NovelPov>[] = [
    { value: 'third_limited', label: '第三人称有限' },
    { value: 'first', label: '第一人称' },
  ];

  const previewTabOptions: readonly SegmentedOption<'preview' | 'source'>[] = [
    { value: 'preview', label: '预览', icon: 'Eye' },
    { value: 'source', label: '原文', icon: 'FileText' },
  ];

  const step = ref<1 | 2 | 3>(1);
  const startMode = ref<'idea' | 'paste'>('idea');
  const previewTab = ref<'preview' | 'source'>('preview');

  // 阶段 1 状态
  const idea = ref('');
  const genre = ref('古风悬疑');
  const pov = ref<NovelPov>('third_limited');
  const hasIdeaError = ref(false);
  const pasteTitle = ref('');
  const pasteContent = ref('');
  const hasPasteError = ref(false);

  // 关联的构思中草稿 ID（离开再回来可从列表「构思中的灵感」恢复）
  const ideatingNovelId = ref('');

  // 阶段 2：10 维度大纲真源状态
  const draftTitle = ref('');
  const draftTheme = ref('');
  const draftPremise = ref('');
  const draftSubplot = ref('');
  const draftCost = ref('');
  const draftEnding = ref('');
  const draftStyleGuide = ref('');
  const draftAuthorNotes = ref('');
  const draftUniqueDetails = ref<string[]>([]);
  const draftCharacters = ref<NovelCharacter[]>([]);
  const draftChapters = ref<DraftOutlineChapter[]>([]);
  const draftThreads = ref<NovelThreadLink[]>([]);
  const manualBookMarkdown = ref<string | null>(null);

  // 阶段 2：左侧 Agent 对话与单轮确认状态（1 = 立意/主线/视角，2 = 暗线/结局/人物口癖，3 = 章纲/伏笔/文风/听觉锚点，4 = 全部聊透）
  const ideationRound = ref<1 | 2 | 3 | 4>(1);
  const messages = ref<NovelIdeationMessage[]>([]);
  const chatInput = ref('');
  const isAgentThinking = ref(false);
  const thinkingLabel = ref('Agent 正在整理故事骨架并更新 book.md…');

  // 下一步两层完整度校验弹框
  const isCheckDialogOpen = ref(false);
  const checkItems = ref<NovelDimensionCheckItem[]>([]);

  // 阶段 3：针对性角色声音设计弹框 & 选角弹框
  const isVoiceDesignOpen = ref(false);
  const isVoicePickerOpen = ref(false);
  const activeVoiceCharId = ref('');
  const isSubmitting = ref(false);

  let thinkTimer: ReturnType<typeof setTimeout> | undefined;

  const activeVoiceChar = computed(() => draftCharacters.value.find((item) => item.id === activeVoiceCharId.value));

  const dimensionChecks = computed<NovelDimensionCheckItem[]>(() =>
    evaluateBookDimensions({
      theme: draftTheme.value,
      premise: draftPremise.value,
      subplot: draftSubplot.value,
      pov: pov.value,
      endingAnchor: draftEnding.value,
      characters: draftCharacters.value,
      chapters: draftChapters.value,
      threads: draftThreads.value,
      styleGuide: draftStyleGuide.value,
      uniqueDetails: draftUniqueDetails.value,
    })
  );

  const readyDimensionCount = computed(() => dimensionChecks.value.filter((item) => item.status === 'ready').length);

  const missingOrThinItems = computed(() => dimensionChecks.value.filter((item) => item.status !== 'ready'));

  const bookMarkdownPreview = computed(() =>
    buildNovelBookMarkdown({
      title: draftTitle.value || '暂定未命名故事',
      genre: genre.value,
      pov: pov.value,
      theme: draftTheme.value,
      premise: draftPremise.value,
      subplot: draftSubplot.value,
      styleGuide: draftStyleGuide.value,
      cost: draftCost.value,
      endingAnchor: draftEnding.value,
      uniqueDetails: draftUniqueDetails.value,
      authorNotes: draftAuthorNotes.value,
      characters: draftCharacters.value,
      threads: draftThreads.value,
      chapters: draftChapters.value,
    })
  );

  const bookMarkdown = computed({
    get: () => manualBookMarkdown.value ?? bookMarkdownPreview.value,
    set: (nextRaw: string) => {
      manualBookMarkdown.value = nextRaw;
      const patch = parseBookMarkdownPatch(nextRaw);
      if (patch.title !== undefined) draftTitle.value = patch.title;
      if (patch.pov !== undefined) pov.value = patch.pov;
      if (patch.theme !== undefined) draftTheme.value = patch.theme;
      if (patch.premise !== undefined) draftPremise.value = patch.premise;
      if (patch.subplot !== undefined) draftSubplot.value = patch.subplot;
      if (patch.cost !== undefined) draftCost.value = patch.cost;
      if (patch.endingAnchor !== undefined) draftEnding.value = patch.endingAnchor;
      if (patch.styleGuide !== undefined) draftStyleGuide.value = patch.styleGuide;
      if (patch.uniqueDetails !== undefined) draftUniqueDetails.value = patch.uniqueDetails;
      if (patch.authorNotes !== undefined) draftAuthorNotes.value = patch.authorNotes;
    },
  });

  const designTargetCharacters = computed(() => draftCharacters.value.filter((ch) => ch.name.trim().length > 0));

  const boundVoiceCount = computed(() => designTargetCharacters.value.filter((ch) => Boolean(ch.voiceId)).length);

  const persistIdeatingDraft = (): void => {
    const chaptersInput: CreateNovelChapterInput[] = draftChapters.value.map((ch) => ({
      id: ch.id,
      title: ch.title,
      content: ch.content,
      role: ch.role,
      isKeyTurn: ch.isKeyTurn,
      sceneCard: { ...ch.sceneCard },
    }));

    if (ideatingNovelId.value && getNovelById(ideatingNovelId.value)) {
      updateNovelInfo(ideatingNovelId.value, {
        title: draftTitle.value.trim() || '构思中的原创故事',
        genre: genre.value,
        stage: 'ideating',
        pov: pov.value,
        theme: draftTheme.value,
        premise: draftPremise.value,
        subplot: draftSubplot.value,
        styleGuide: draftStyleGuide.value,
        cost: draftCost.value,
        endingAnchor: draftEnding.value,
        uniqueDetails: [...draftUniqueDetails.value],
        authorNotes: draftAuthorNotes.value || undefined,
        characters: draftCharacters.value.map((ch) => ({ ...ch })),
        threads: draftThreads.value.map((th) => ({ ...th })),
      });
      return;
    }

    const created = createNovel({
      title: draftTitle.value.trim() || '构思中的原创故事',
      genre: genre.value,
      stage: 'ideating',
      pov: pov.value,
      theme: draftTheme.value,
      premise: draftPremise.value,
      subplot: draftSubplot.value,
      styleGuide: draftStyleGuide.value,
      cost: draftCost.value,
      endingAnchor: draftEnding.value,
      uniqueDetails: [...draftUniqueDetails.value],
      authorNotes: draftAuthorNotes.value || undefined,
      threads: draftThreads.value.map((th) => ({ ...th })),
      worldBible: '',
      characters: draftCharacters.value.map((ch) => ({ ...ch })),
      chapters: chaptersInput,
    });
    ideatingNovelId.value = created.id;
  };

  const buildRoundPromptMessage = (round: 1 | 2 | 3 | 4): NovelIdeationMessage => {
    const id = `msg-ai-${Date.now()}-${round}`;
    if (round === 1) {
      return {
        id,
        role: 'assistant',
        toolBadges: ['update_book_md · 已初拟立意与主线骨架'],
        content: `我已把你的灵感整理成右侧《${draftTitle.value}》的初始 book.md 骨架。\n\n为了避免写到中段跑偏，我们先确认第一组核心骨架（1–4 维度中的立意、主线与叙事视角）：\n- **立意**：${draftTheme.value}\n- **主线**：${draftPremise.value}\n- **叙事视角**：${pov.value === 'first' ? '第一人称' : '第三人称有限视角'}\n\n这一组方向你看没问题吗？如果觉得立意太轻或想换角度，直接告诉我；确认没问题后我们再往下聊**暗线、结局方向与核心人物**。`,
        quickReplies: [
          {
            id: 'qr-r1-ok',
            label: '没问题，继续聊暗线和人物',
            replyText: '立意和主线没问题，确认继续下一组（暗线、结局和角色）',
          },
          {
            id: 'qr-r1-darker',
            label: '冲突再狠一点，把代价压重',
            replyText: '把核心冲突和主角代价再压重一点，让开局更窒息',
          },
        ],
      };
    }

    if (round === 2) {
      const charList = draftCharacters.value
        .filter((c) => c.name !== '旁白')
        .map((c) => `**${c.name}**（${c.persona}｜口癖：${c.voiceHabits || '待补'}）`)
        .join('；');
      return {
        id,
        role: 'assistant',
        toolBadges: ['update_book_md · 已补齐暗线、结局与人物卡'],
        content: `好，立意与主线已锁定！接下来我们聊第二组（暗线、结局方向与角色性格口癖）：\n- **暗线**：${draftSubplot.value}\n- **暂定结局（防剧透）**：${draftEnding.value}\n- **核心角色**：${charList}\n\n这几位角色的性格反差和说话口癖贴合你心里的画面吗？确认没问题后，我们进入最后一组：**6–8 章大纲脉络、伏笔、文风与听觉锚点**。`,
        quickReplies: [
          {
            id: 'qr-r2-ok',
            label: '没问题，继续排章纲和文风',
            replyText: '暗线和角色没问题，确认继续聊章节大纲、伏笔和文风设计',
          },
          {
            id: 'qr-r2-web',
            label: '文风参考马伯庸《长安十二时辰》',
            replyText: '文风设计请帮我参考马伯庸《长安十二时辰》的紧迫倒计时节奏和器物细节写法',
          },
        ],
      };
    }

    if (round === 3) {
      return {
        id,
        role: 'assistant',
        toolBadges: ['update_book_md · 已生成 6 章脉络与伏笔'],
        content: `暗线与人物已同步写入右侧 book.md！最后我们来敲定第三组（章节大纲、伏笔、文风设计与声音/场景锚点）：\n- **章节脉络**：已排好 ${draftChapters.value.length} 章，第 ${draftChapters.value.find((c) => c.isKeyTurn)?.index ?? 4} 章设为全书核心反转；\n- **伏笔**：${draftThreads.value.map((t) => t.label).join('、') || '待补'}\n- **文风设计**：${draftStyleGuide.value}\n- **听觉锚点**：${draftUniqueDetails.value.join(' / ')}\n\n你可以随时让我联网参考某位作者的叙事技法，或者确认无误后点击右下角「下一步」进入可选的角色声音设计。`,
        quickReplies: [
          { id: 'qr-r3-ok', label: '10 个维度都没问题，准备下一步', replyText: '全部没问题，大纲确认定稿' },
          {
            id: 'qr-r3-web',
            label: '联网参考紫金陈悬疑冷峻文风',
            replyText: '请帮我参考紫金陈悬疑小说的冷峻克制文风，优化右侧的文风设计',
          },
        ],
      };
    }

    return {
      id,
      role: 'assistant',
      toolBadges: ['check_book_md · 10 / 10 维度已齐备'],
      content:
        '全部 10 个核心维度已聊透并同步到右侧 `book.md`！你现在可以直接点击右下角 **「下一步：角色声音设计」**（也可在下一步一键跳过直接建书），或继续跟我微调任意细节。',
    };
  };

  const handleApplySample = (sample: IdeaSample): void => {
    idea.value = sample.idea;
    genre.value = sample.genre;
    pov.value = sample.pov;
    hasIdeaError.value = false;
  };

  const handleStartIdeation = (): void => {
    if (!idea.value.trim()) {
      hasIdeaError.value = true;
      return;
    }
    const seeded = inferSeedDraftFromIdea(idea.value, genre.value, pov.value);
    draftTitle.value = seeded.title;
    draftTheme.value = seeded.theme;
    draftPremise.value = seeded.premise;
    draftSubplot.value = seeded.subplot;
    draftCost.value = seeded.cost;
    draftEnding.value = seeded.endingAnchor;
    draftStyleGuide.value = seeded.styleGuide;
    draftAuthorNotes.value = '';
    draftUniqueDetails.value = [...seeded.uniqueDetails];
    draftCharacters.value = seeded.characters.map((c) => ({ ...c }));
    draftChapters.value = seeded.chapters.map((ch) => ({ ...ch, sceneCard: { ...ch.sceneCard } }));
    draftThreads.value = seeded.threads.map((th) => ({ ...th }));
    manualBookMarkdown.value = null;
    previewTab.value = 'preview';

    ideationRound.value = 1;
    messages.value = [
      { id: `msg-user-${Date.now()}`, role: 'user', content: idea.value.trim() },
      buildRoundPromptMessage(1),
    ];
    persistIdeatingDraft();
    step.value = 2;
  };

  const handleSendChat = (overrideText?: string): void => {
    const content = (overrideText ?? chatInput.value).trim();
    if (!content || isAgentThinking.value) return;
    if (!overrideText) chatInput.value = '';

    messages.value.push({
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content,
    });

    const isStyleWebLookup = /参考|模仿|文风|风格|作者|书/.test(content) && !/没问题|确认/.test(content);
    const isExplicitConfirm = /没问题|确认|可以|好的|通过|继续下一组|继续聊|定稿|下一步/.test(content);

    isAgentThinking.value = true;
    thinkingLabel.value = isStyleWebLookup
      ? 'Agent 正在自主调用原生 web_search 检索作品叙事技法…'
      : 'Agent 正在理解你的想法并同步更新 book.md…';

    clearTimeout(thinkTimer);
    thinkTimer = setTimeout(() => {
      isAgentThinking.value = false;

      if (isStyleWebLookup) {
        const refMatch = content.match(/参考([^，。！？\n]{2,18})/);
        const refTarget = refMatch?.[1]?.trim() || '经典悬疑佳作';
        draftStyleGuide.value = `借鉴「${refTarget}」的抽象叙事技法：紧迫时间压力驱动短句节奏、以器物与环境声景代替心理独白、人物对白带潜台词与信息差；严守原创边界，绝不模仿原句或搬运情节设定。`;
        manualBookMarkdown.value = null;
        messages.value.push({
          id: `msg-ai-${Date.now()}`,
          role: 'assistant',
          toolBadges: [`web_search · 检索「${refTarget}」叙事特征`, 'update_book_md · 已更新「9. 文风设计」'],
          content: `我刚自主联网查证了「${refTarget}」公认的叙事与文风特征，已只提炼抽象技法并写入右侧 **book.md → 9. 文风设计**（绝不抄袭原句或搬运受版权保护的设定）：\n\n> ${draftStyleGuide.value}\n\n你看这版文风定位贴合预期吗？确认没问题我就继续推进下一组维度。`,
          quickReplies:
            ideationRound.value < 4
              ? [
                  {
                    id: `qr-after-web-${Date.now()}`,
                    label: '文风没问题，继续下一组',
                    replyText: '文风没问题，确认继续下一组',
                  },
                ]
              : undefined,
        });
        persistIdeatingDraft();
        return;
      }

      if (isExplicitConfirm && ideationRound.value < 4) {
        ideationRound.value = (ideationRound.value + 1) as 2 | 3 | 4;
        messages.value.push(buildRoundPromptMessage(ideationRound.value));
        persistIdeatingDraft();
        return;
      }

      if (/压重|更狠|窒息|代价/.test(content)) {
        draftCost.value = `${draftCost.value.replace(/[。！]+$/, '')}，且一旦露馅将连累唯一知情者一同入狱。`;
        draftTheme.value = `${draftTheme.value.replace(/[。！]+$/, '')}，没有全身而退的侥幸。`;
        manualBookMarkdown.value = null;
        messages.value.push({
          id: `msg-ai-${Date.now()}`,
          role: 'assistant',
          toolBadges: ['update_book_md · 已加重冲突与主角代价'],
          content: `已按你的方向加重了故事压迫感，并同步更新了右侧 **立意** 与 **主角代价**。现在这一组没问题了吗？你确认后我再切到下一组维度。`,
          quickReplies: [
            { id: `qr-confirm-${Date.now()}`, label: '这样够狠了，没问题继续', replyText: '没问题，确认继续下一组' },
          ],
        });
        persistIdeatingDraft();
        return;
      }

      if (/补齐|缺项|补全/.test(content)) {
        const seeded = inferSeedDraftFromIdea(idea.value || draftPremise.value, genre.value, pov.value);
        if (!draftTheme.value.trim()) draftTheme.value = seeded.theme;
        if (!draftSubplot.value.trim()) draftSubplot.value = seeded.subplot;
        if (!draftStyleGuide.value.trim()) draftStyleGuide.value = seeded.styleGuide;
        if (draftUniqueDetails.value.length < 2) draftUniqueDetails.value = seeded.uniqueDetails;
        if (draftThreads.value.length === 0) draftThreads.value = seeded.threads;
        manualBookMarkdown.value = null;
        messages.value.push({
          id: `msg-ai-${Date.now()}`,
          role: 'assistant',
          toolBadges: ['update_book_md · 已补齐薄弱维度'],
          content:
            '我已按当前故事脉络把缺失和偏单薄的维度补齐到右侧 `book.md` 中，你可以直接点选修改，确认没问题就能进入下一步了。',
        });
        persistIdeatingDraft();
        return;
      }

      // 通用自然语言修正：吸收到自由补充/主线并等待用户确认，不擅自跳题
      draftPremise.value = `${draftPremise.value.replace(/[。]+$/, '')}（补充：${content.slice(0, 36)}）。`;
      manualBookMarkdown.value = null;
      messages.value.push({
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        toolBadges: ['update_book_md · 已吸收最新修改意见'],
        content: `明白，我已把「${content.slice(0, 42)}」融合进右侧大纲设定中。你核对一下右侧预览，确认当前部分没问题后告诉我一声，我再继续往下引导。`,
        quickReplies:
          ideationRound.value < 4
            ? [{ id: `qr-next-${Date.now()}`, label: '没问题，继续下一组', replyText: '没问题，确认继续下一组' }]
            : undefined,
      });
      persistIdeatingDraft();
    }, 360);
  };

  const handleProceedFromOutline = (): void => {
    // 若连书名都没有，由 AI 按对话自动起一个可改名暂定书名，绝不卡死用户。
    if (!draftTitle.value.trim()) {
      const seedTitle = (draftPremise.value || idea.value).slice(0, 8).replace(/[，。！？、\s“”"']/g, '') || '暗夜回响';
      draftTitle.value = `${seedTitle}（暂定）`;
      manualBookMarkdown.value = null;
      toast.info(`已为你生成可随时修改的暂定书名《${draftTitle.value}》`);
    }
    persistIdeatingDraft();

    const checks = dimensionChecks.value;
    const gaps = checks.filter((item) => item.status !== 'ready');
    if (gaps.length === 0) {
      step.value = 3;
      return;
    }
    checkItems.value = gaps;
    isCheckDialogOpen.value = true;
  };

  const handleReturnChatToFillGaps = (): void => {
    const labels = checkItems.value.map((item) => item.label).join('、');
    isCheckDialogOpen.value = false;
    handleSendChat(`请帮我补齐以下还不够扎实的维度：${labels}`);
  };

  const handleSkipChecksAndContinue = (): void => {
    isCheckDialogOpen.value = false;
    step.value = 3;
  };

  // 阶段 3：针对性角色声音设计交互
  const handleOpenDesignForChar = (ch: NovelCharacter): void => {
    activeVoiceCharId.value = ch.id;
    isVoiceDesignOpen.value = true;
  };

  const handleOpenPickerForChar = (ch: NovelCharacter): void => {
    activeVoiceCharId.value = ch.id;
    isVoicePickerOpen.value = true;
  };

  const handleDesignedVoiceCreated = (voice: VoiceActorOption): void => {
    const target = activeVoiceChar.value;
    if (!target) return;
    target.voiceId = voice.id;
    target.voiceLabel = voice.label;
    persistIdeatingDraft();
  };

  const handlePickerVoiceSelected = (voice: VoiceActorOption): void => {
    const target = activeVoiceChar.value;
    if (!target) return;
    target.voiceId = voice.id;
    target.voiceLabel = voice.label;
    persistIdeatingDraft();
  };

  const handleClearCharVoice = (ch: NovelCharacter): void => {
    ch.voiceId = undefined;
    ch.voiceLabel = undefined;
    persistIdeatingDraft();
  };

  const handlePreviewCharVoice = (ch: NovelCharacter): void => {
    if (!ch.voiceId) return;
    const voice = getVoiceActorById(ch.voiceId);
    if (!voice) return;
    playTrack({
      id: voice.id,
      title: voice.label,
      subtitle: `${voice.provider} · ${voice.style}`,
      badge: voice.source === 'design' ? '我的音色' : voice.source === 'clone' ? '音色克隆' : '内置声音',
      duration: voice.designMeta?.previewDurationSec ?? voice.cloneMeta?.previewDurationSec ?? 10,
    });
  };

  const isCharVoicePlaying = (ch: NovelCharacter): boolean => Boolean(ch.voiceId && isTrackPlaying(ch.voiceId));

  const finalizeNovelAndEnterDetail = async (skippedVoiceStep: boolean): Promise<void> => {
    if (isSubmitting.value) return;
    isSubmitting.value = true;
    try {
      const cleanTitle = draftTitle.value.trim() || '未命名原创故事';
      const chaptersInput: CreateNovelChapterInput[] =
        draftChapters.value.length > 0
          ? draftChapters.value.map((ch) => ({
              id: ch.id,
              title: ch.title,
              content: ch.content,
              role: ch.role,
              isKeyTurn: ch.isKeyTurn,
              sceneCard: { ...ch.sceneCard },
            }))
          : [{ title: '开篇', content: '' }];

      let targetId = ideatingNovelId.value;
      if (targetId && getNovelById(targetId)) {
        updateNovelInfo(targetId, {
          title: cleanTitle,
          genre: genre.value,
          stage: 'writing',
          pov: pov.value,
          theme: draftTheme.value,
          premise: draftPremise.value,
          subplot: draftSubplot.value,
          styleGuide: draftStyleGuide.value,
          cost: draftCost.value,
          endingAnchor: draftEnding.value,
          uniqueDetails: [...draftUniqueDetails.value],
          authorNotes: draftAuthorNotes.value || undefined,
          characters: draftCharacters.value.map((c) => ({ ...c })),
          threads: draftThreads.value.map((t) => ({ ...t })),
        });
      } else {
        const created = createNovel({
          title: cleanTitle,
          genre: genre.value,
          stage: 'writing',
          pov: pov.value,
          theme: draftTheme.value,
          premise: draftPremise.value,
          subplot: draftSubplot.value,
          styleGuide: draftStyleGuide.value,
          cost: draftCost.value,
          endingAnchor: draftEnding.value,
          uniqueDetails: [...draftUniqueDetails.value],
          authorNotes: draftAuthorNotes.value || undefined,
          threads: draftThreads.value.map((t) => ({ ...t })),
          worldBible: '',
          characters: draftCharacters.value.map((c) => ({ ...c })),
          chapters: chaptersInput,
        });
        targetId = created.id;
      }

      toast.success(
        skippedVoiceStep
          ? `已创建《${cleanTitle}》，后续可随时在详情页或音色设计工坊补配角色声音`
          : `已创建《${cleanTitle}》（已绑定 ${boundVoiceCount.value} 位角色声线）`
      );
      await router.push({ name: 'novel-detail', params: { novelId: targetId } });
    } finally {
      isSubmitting.value = false;
    }
  };

  const handleImportPasted = async (): Promise<void> => {
    if (!pasteTitle.value.trim() && !pasteContent.value.trim()) {
      hasPasteError.value = true;
      return;
    }
    const cleanTitle = pasteTitle.value.trim() || '导入的原创小说';
    const created = createNovel({
      title: cleanTitle,
      genre: genre.value,
      stage: 'writing',
      pov: pov.value,
      premise: pasteContent.value.trim().slice(0, 60) || '自备原创文稿导入',
      worldBible: '',
      openingTryDone: true,
      chapters: [
        {
          title: '开篇',
          content: pasteContent.value.trim(),
        },
      ],
    });
    toast.success(`已导入《${created.title}》`);
    await router.push({ name: 'novel-detail', params: { novelId: created.id } });
  };

  const handleStartBlank = async (): Promise<void> => {
    const created = createNovel({
      title: '未命名原创故事',
      genre: genre.value,
      stage: 'writing',
      pov: pov.value,
      worldBible: '',
      chapters: [{ title: '开篇', content: '' }],
    });
    toast.success('已创建空白原创小说');
    await router.push({ name: 'novel-detail', params: { novelId: created.id } });
  };

  const handleCancel = (): void => {
    void router.push({ name: 'novels' });
  };

  // 支持从列表「构思中的灵感 → 继续聊」恢复已有构思草稿
  const resumeDraftId = typeof route.query.draftId === 'string' ? route.query.draftId : '';
  if (resumeDraftId) {
    const existing = getNovelById(resumeDraftId);
    if (existing) {
      ideatingNovelId.value = existing.id;
      draftTitle.value = existing.title;
      genre.value = existing.genre;
      pov.value = existing.pov ?? 'third_limited';
      draftTheme.value = existing.theme ?? '';
      draftPremise.value = existing.premise ?? '';
      draftSubplot.value = existing.subplot ?? '';
      draftCost.value = existing.cost ?? '';
      draftEnding.value = existing.endingAnchor ?? '';
      draftStyleGuide.value = existing.styleGuide ?? '';
      draftAuthorNotes.value = existing.authorNotes ?? '';
      draftUniqueDetails.value = [...(existing.uniqueDetails ?? [])];
      manualBookMarkdown.value = null;
      draftCharacters.value = existing.characters.map((c) => ({ ...c }));
      draftChapters.value = existing.chapters.map((ch) => ({
        id: ch.id,
        index: ch.index,
        title: ch.title,
        content: ch.content,
        role: ch.role,
        isKeyTurn: ch.isKeyTurn,
        sceneCard: {
          goal: ch.sceneCard?.goal ?? '',
          obstacle: ch.sceneCard?.obstacle ?? '',
          turn: ch.sceneCard?.turn ?? '',
          exitHook: ch.sceneCard?.exitHook ?? '',
        },
      }));
      draftThreads.value = (existing.threads ?? []).map((t) => ({ ...t }));
      ideationRound.value = 1;
      messages.value = [
        {
          id: 'msg-resume-1',
          role: 'assistant',
          toolBadges: ['已恢复上次构思进度'],
          content: `欢迎回来！已恢复《${existing.title}》的 book.md 构思草稿，你可以继续补充设定，或直接点击右下角「下一步」。`,
        },
      ];
      step.value = 2;
    }
  }

  onBeforeUnmount(() => {
    clearTimeout(thinkTimer);
  });

  return {
    samples: IDEA_SAMPLES,
    genreOptions,
    povOptions,
    previewTabOptions,
    step,
    startMode,
    previewTab,
    idea,
    genre,
    pov,
    hasIdeaError,
    pasteTitle,
    pasteContent,
    hasPasteError,
    ideatingNovelId,
    draftTitle,
    draftTheme,
    draftPremise,
    draftSubplot,
    draftCost,
    draftEnding,
    draftStyleGuide,
    draftUniqueDetails,
    draftCharacters,
    draftChapters,
    draftThreads,
    ideationRound,
    messages,
    chatInput,
    isAgentThinking,
    thinkingLabel,
    dimensionChecks,
    readyDimensionCount,
    missingOrThinItems,
    bookMarkdownPreview,
    bookMarkdown,
    isCheckDialogOpen,
    checkItems,
    designTargetCharacters,
    boundVoiceCount,
    isVoiceDesignOpen,
    isVoicePickerOpen,
    activeVoiceChar,
    isSubmitting,
    inferCharacterGender,
    inferCharacterAge,
    buildSuggestedVoicePrompt,
    handleApplySample,
    handleStartIdeation,
    handleSendChat,
    handleProceedFromOutline,
    handleReturnChatToFillGaps,
    handleSkipChecksAndContinue,
    handleOpenDesignForChar,
    handleOpenPickerForChar,
    handleDesignedVoiceCreated,
    handlePickerVoiceSelected,
    handleClearCharVoice,
    handlePreviewCharVoice,
    isCharVoicePlaying,
    finalizeNovelAndEnterDetail,
    handleImportPasted,
    handleStartBlank,
    handleCancel,
  };
};
