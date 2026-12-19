import { ROLE_COLORS } from '@/constants';
import { toast } from '@/composables';
import { stripChapterIndexPrefix } from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type {
  CachedCoreDraft,
  CreateNovelChapterInput,
  DraftOutlineChapter,
  IdeaSample,
  NovelCharacter,
  NovelOutlineRole,
  NovelPov,
  NovelSceneCard,
  NovelThreadLink,
  RegenerateOutlineDiffItem,
  SegmentedOption,
  SelectOption,
  StoryCoreCandidate,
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

const stripTailPunct = (raw: string): string => raw.trim().replace(/[。！？.!?，,、]+$/g, '');

const clonePlain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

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

const buildCandidatesForIdea = (rawIdea: string, details: readonly string[]): StoryCoreCandidate[] => {
  const idea = rawIdea.trim();
  const detailAnchor = stripTailPunct(details[0] ?? '') || '桌面抽屉里反复响起的铜钱碰撞声';
  const detailHabit = stripTailPunct(details[1] ?? '') || '关键人物话锋总慢半拍，从不正面回答';
  const isFerry = idea.includes('渡口') || idea.includes('棺') || idea.includes('两文');

  if (isFerry) {
    return [
      {
        id: 'core-ferry-1',
        title: '渡口两文钱',
        tagline: '姐姐反客为主把收钱老周拖进假丧事，逼两个陌生人在差役眼皮底下合演一场漏洞百出的串供。',
        cost: '为替老周保命销册，姐姐必须冒名顶替死籍，从此再不能回乡认祖。',
        endingAnchor: '弟弟随渡船平安离岸，渡口天亮后账簿上只多出一笔无名两文钱。',
        antiClichéNote: '避开常规套路：「哭诉求饶」「撒钱贿赂」「半夜拔刀劫船」',
        characters: [
          {
            id: 'nc-f1-1',
            name: '姐姐（我）',
            color: ROLE_COLORS[0],
            persona: '外柔内狠，绝境里敢反客为主拖旁观者下水',
            voiceHabits: '短句冷静，绝不主动解释多余细节',
            relations: '带弟弟逃亡的孤女',
          },
          {
            id: 'nc-f1-2',
            name: '老周',
            color: ROLE_COLORS[1],
            persona: '守渡二十年的油滑老手，贪利却怕背人命官司',
            voiceHabits: detailHabit,
            relations: '渡口收钱人，掌握竹牌与名册',
          },
          {
            id: 'nc-f1-3',
            name: '差役',
            color: ROLE_COLORS[2],
            persona: '奉命清查逃童名册，听声辨疑极敏锐',
            voiceHabits: '问话短硬，习惯用铁尺敲棺听回响',
            relations: '夜渡盘查官差',
          },
        ],
        chapters: [
          makeChapter(
            'ch-f1-1',
            1,
            '两枚铜钱',
            {
              goal: '交完两文渡钱，趁夜把藏着活弟弟的薄棺抬上渡船',
              obstacle: '老周突然发问试探，身后差役正盯紧薄棺',
              turn: '姐姐当众反称老周上个月吃过丧席，把老周拽进假丧事',
              exitHook: '差役铁尺磕在棺板上，逼老周当场报出死者名姓',
            },
            'setup'
          ),
          makeChapter(
            'ch-f1-2',
            2,
            '错名销册',
            {
              goal: '让老周顺着暗递的线索报出不会穿帮的假名',
              obstacle: '老周根本不认识弟弟，且失踪名册就在差役手中',
              turn: '老周故意报出自己早夭儿子的名字，差役却猛然抬头核对年份',
              exitHook: '差役合上名册问：那孩子不是去年就烧成灰了吗',
            },
            'escalate'
          ),
          makeChapter(
            'ch-f1-3',
            3,
            '棺底回响',
            {
              goal: '在抬棺登船前撑过差役第二次敲板查验',
              obstacle: '江面浪涌晃动船板，棺内弟弟发烧咳嗽随时露馅',
              turn: '老周打翻油灯借火势遮掩咳嗽声，却反手扣住放行竹牌追问真相',
              exitHook: '黑雾江面浮出一艘挂官灯的快船直奔渡口',
            },
            'escalate'
          ),
          makeChapter(
            'ch-f1-4',
            4,
            '江心对质',
            {
              goal: '说服老周在官船靠帮前不倒戈交人',
              obstacle: '官船贴出双倍赏银，老周动摇想借机自保',
              turn: '姐姐点破老周抽屉里藏着的三张假死籍才是官府通缉案根源',
              exitHook: '铁钩砸上船舷，官船提灯人亲自跨入船舱',
            },
            'twist',
            true
          ),
          makeChapter(
            'ch-f1-5',
            5,
            '借死换生',
            {
              goal: '在铁证面前保住弟弟性命与渡船放行',
              obstacle: '官差认出老周旧笔迹，必须交出一名活口顶罪画押',
              turn: '姐姐主动拍出自己路引顶下死籍，反逼官差按渡口旧规放船',
              exitHook: '薄棺落地瞬间，里头传出急促撞板声',
            },
            'climax'
          ),
          makeChapter(
            'ch-f1-6',
            6,
            '寒江无名',
            {
              goal: '送弟弟随船离岸并彻底斩断追踪线索',
              obstacle: '弟弟撞开棺盖拒绝独自逃生，码头已被官兵合围',
              turn: '老周扔出两枚旧铜钱替姐姐顶了一刻钟，姐弟从此阴阳易名',
              exitHook: '渡口天亮，账簿上只多出一笔无名两文钱',
            },
            'resolve'
          ),
        ],
        threads: [
          { id: 'th-f1-1', label: '老周抽屉里藏着的三张假死籍', setupChapterId: 'ch-f1-1', payoffChapterId: 'ch-f1-4' },
          { id: 'th-f1-2', label: '老周亡儿旧名与销册年份冲突', setupChapterId: 'ch-f1-2', payoffChapterId: 'ch-f1-5' },
        ],
      },
      {
        id: 'core-ferry-2',
        title: '江雾假籍',
        tagline: '老周早认出棺中活童正是县衙重金寻人，却故意放行——因为他要借姐姐的手把真凶引出渡口。',
        cost: '姐弟沦为老周复仇局里的活饵，每一步逃生都在替他揭开三年前沉船旧案。',
        endingAnchor: '真凶在江心当众暴露，姐弟拿回真户籍，老周却把渡船永远停在了北岸。',
        antiClichéNote: '避开常规套路：「善心老伯暗中相助」「半路侠客救场」',
        characters: [
          {
            id: 'nc-f2-1',
            name: '姐姐（我）',
            color: ROLE_COLORS[0],
            persona: '警惕敏锐，从不白收陌生人的恩惠',
            voiceHabits: '追问直指要害，习惯盯着对方的手',
            relations: '带弟弟过江的逃亡孤女',
          },
          {
            id: 'nc-f2-2',
            name: '老周',
            color: ROLE_COLORS[1],
            persona: '隐忍三年的失孤渡头，城府极深',
            voiceHabits: detailHabit,
            relations: '刻意放行并暗中做局的摆渡人',
          },
          {
            id: 'nc-f2-3',
            name: '周管事',
            color: ROLE_COLORS[2],
            persona: '借官差名义封锁江渡的幕后管事',
            voiceHabits: '说话温吞客气，动辄以规矩压人',
            relations: '三年前松木棺旧案的真正经手人',
          },
        ],
        chapters: [
          makeChapter(
            'ch-f2-1',
            1,
            '新刨松木碴',
            {
              goal: '交两文渡钱蒙混过关把薄棺搬进尾舱',
              obstacle: '老周一把抹出棺沿潮湿的新松木碴，笑道“赶着投胎”',
              turn: '姐姐借民俗忌讳反压对方不敢开棺，老周却在竹牌背面偷偷划下暗记',
              exitHook: '候船脚夫齐齐退开，老周只让她独自上尾舱',
            },
            'setup'
          ),
          makeChapter(
            'ch-f2-2',
            2,
            '牌背深痕',
            {
              goal: '查清老周划在竹牌背面的暗记到底是在报信还是放行',
              obstacle: '尾舱被外头挂上铜锁，岸上火把越聚越多',
              turn: '姐姐刮开松木棺底蜡印，发现这口棺材竟出自老周自家旧铺',
              exitHook: '船头传来管事声音：今夜松木棺一律不准离岸',
            },
            'escalate'
          ),
          makeChapter(
            'ch-f2-3',
            3,
            '三年前旧船',
            {
              goal: '逼老周摊牌为何拿自家旧棺给自己做局',
              obstacle: '官船火把封住航道，开舱就等于直接送人头',
              turn: '老周亮出沉船旧账，承认自己正等幕后管事亲自上船抢棺',
              exitHook: '管事踏上跳板，点名要当众开棺验童',
            },
            'twist',
            true
          ),
          makeChapter(
            'ch-f2-4',
            4,
            '真假棺木',
            {
              goal: '在管事撬钉前把活弟弟转移到暗舱并反留证据',
              obstacle: '尾舱只剩一扇贴水窄窗，弟弟高烧无力凫水',
              turn: '姐姐主动拔掉棺钉换入老周旧账簿，让管事当着差役面撬开自己的罪证',
              exitHook: '铁撬崩断木钉，满棺旧账顺江风撒在差役脚下',
            },
            'climax'
          ),
          makeChapter(
            'ch-f2-5',
            5,
            '北岸孤灯',
            {
              goal: '趁码头大乱带弟弟弃船登北岸',
              obstacle: '管事狗急跳墙扣住老周要挟交出藏童',
              turn: '老周亲手斩断缆绳让渡船漂向北岸，独自留在跳板拖住追兵',
              exitHook: '雾气散开，江心只剩一声清脆竹牌折断声',
            },
            'resolve'
          ),
        ],
        threads: [
          { id: 'th-f2-1', label: '竹牌背面刮出的暗记', setupChapterId: 'ch-f2-1', payoffChapterId: 'ch-f2-3' },
        ],
      },
      {
        id: 'core-ferry-3',
        title: '棺中陌生客',
        tagline: '渡船离岸后棺盖轻响，里头开口的却不是弟弟——弟弟早在城西客栈就被人掉包。',
        cost: '为了换回真正的弟弟，姐姐必须先保着这个身负命案的陌生逃犯安全闯过三道水卡。',
        endingAnchor: '姐弟在北滩重逢，真正绑走弟弟的竟是最初出钱帮他们买棺的村保长。',
        antiClichéNote: '避开常规套路：「一路顺利躲过搜查」「陌生人一见面就掏心窝子」',
        characters: [
          {
            id: 'nc-f3-1',
            name: '姐姐（我）',
            color: ROLE_COLORS[0],
            persona: '冷静狠决，面对胁迫绝不轻易交出筹码',
            voiceHabits: '字少意冷，先算退路再开口',
            relations: '被迫与棺中陌生客做交易的孤女',
          },
          {
            id: 'nc-f3-2',
            name: '棺中客',
            color: ROLE_COLORS[1],
            persona: '身负重伤却嘴硬的逃犯，握有旧案证物',
            voiceHabits: '说话带笑意，暗藏试探与交易感',
            relations: '顶替进棺的不速之客',
          },
          {
            id: 'nc-f3-3',
            name: '老周',
            color: ROLE_COLORS[2],
            persona: '两头吃水的老船头，只认现钱与保命',
            voiceHabits: detailHabit,
            relations: '知晓掉包内情的渡口摆渡人',
          },
        ],
        chapters: [
          makeChapter(
            'ch-f3-1',
            1,
            '棺中陌生声',
            {
              goal: '渡船离岸后打开透气孔确认弟弟安危',
              obstacle: '江雾封路，棺内传出的却是陌生成年男子的低笑',
              turn: '姐姐反手卡死插销以掀棺相逼，逼出对方手里弟弟的贴身玉佩',
              exitHook: '窗外老周敲响烟杆：前方水卡只剩半炷香',
            },
            'setup'
          ),
          makeChapter(
            'ch-f3-2',
            2,
            '半枚铜符',
            {
              goal: '从棺中客口中撬出弟弟真实关押位置',
              obstacle: '对方只肯用半句线索换取平安过水卡',
              turn: '姐姐从玉佩结扣看出弟弟并非昏迷被绑，而是主动换衣脱身',
              exitHook: '水卡铁链绞起，官船灯火照亮船头',
            },
            'escalate'
          ),
          makeChapter(
            'ch-f3-3',
            3,
            '水卡问话',
            {
              goal: '借棺中客教的暗语瞒过水卡盘问',
              obstacle: '水卡守将临时换人，旧暗语反而成了暴露信号',
              turn: '姐姐临场改口借老周旧账把盘问引偏，守将下令拖船进侧港',
              exitHook: '船舷靠岸瞬间，岸上竟站着帮他们买棺的村保长',
            },
            'twist',
            true
          ),
          makeChapter(
            'ch-f3-4',
            4,
            '西厢炭条',
            {
              goal: '趁侧港停靠潜回岸上查明村保长为何截船',
              obstacle: '保长已在码头布网，棺中客重伤难行',
              turn: '棺中客拖伤引开哨兵，点破保长私贩官盐才怕姐弟逃去报案',
              exitHook: '西厢空房只留弟弟画在砖底的半张炭笔地图',
            },
            'escalate'
          ),
          makeChapter(
            'ch-f3-5',
            5,
            '反锁闸门',
            {
              goal: '按弟弟暗记赶赴北滩会合并反制村保长',
              obstacle: '老周为自保已暗中向保长通风报信',
              turn: '姐弟联手反锁码头水闸，迫使保长在县丞夜船面前露出马脚',
              exitHook: '雾笛与锣声齐鸣，县丞官船撞开水雾抵达',
            },
            'climax'
          ),
          makeChapter(
            'ch-f3-6',
            6,
            '天亮放行',
            {
              goal: '洗清逃犯同谋嫌疑并带弟弟安全过江',
              obstacle: '棺中客留下半枚铜符后不知所踪',
              turn: '姐姐以铜符作证换回姐弟清白户籍，两文渡钱终落地',
              exitHook: '江面初晴，远船留下一串轻响',
            },
            'resolve'
          ),
        ],
        threads: [
          { id: 'th-f3-1', label: '弟弟贴身玉佩上的反扣结法', setupChapterId: 'ch-f3-1', payoffChapterId: 'ch-f3-4' },
        ],
      },
    ];
  }

  const shortTitle = idea.slice(0, 8).replace(/[，。！？、\s]/g, '') || '暗夜回响';
  return [
    {
      id: 'core-gen-1',
      title: `${shortTitle} · 暗局`,
      tagline: `围绕「${idea.slice(0, 34)}」展开：主角原以为自己是局外人，第一夜却发现唯一关键物证写着自己的名字。`,
      cost: '若要查清真相，必须亲手拆穿最信任之人的体面谎言。',
      endingAnchor: '真相在天亮前公之于众，主角保住了无辜者，却永远失去了原本安稳的身份。',
      antiClichéNote: '避开常规套路：「天降金手指秒杀」「反派当众自爆」「误会水三章」',
      characters: [
        {
          id: 'nc-g1-1',
          name: '主角',
          color: ROLE_COLORS[0],
          persona: '克制敏锐、重细节不轻信空话',
          voiceHabits: '短句直问，擅长用反问逼出漏洞',
          relations: '意外卷入核心谜团的当事者',
        },
        {
          id: 'nc-g1-2',
          name: '周掌柜',
          color: ROLE_COLORS[1],
          persona: '表面圆滑周到，暗藏多年旧账',
          voiceHabits: detailHabit,
          relations: '递出关键线索的熟人',
        },
        {
          id: 'nc-g1-3',
          name: '林探员',
          color: ROLE_COLORS[2],
          persona: '讲规矩但疑心极重，凭物证说话',
          voiceHabits: '语速利落，习惯反复核对时间点',
          relations: '步步紧逼的调查者',
        },
      ],
      chapters: [
        makeChapter(
          'ch-g1-1',
          1,
          '不速物证',
          {
            goal: `弄清「${detailAnchor}」背后藏着的真实来历`,
            obstacle: '送物人话锋滴水不漏且暗藏后手',
            turn: '主角凭细节反将一军，逼出后巷空锁线索',
            exitHook: '门外传来急促脚步，第三人提前到场',
          },
          'setup'
        ),
        makeChapter(
          'ch-g1-2',
          2,
          '后巷空锁',
          {
            goal: '赶在林探员前核验后巷现场',
            obstacle: '锁眼已被人为毁坏，证人临时翻供',
            turn: '发现现场留下的并非闯入痕迹，而是内部反锁印',
            exitHook: '监控死角传出一声熟悉的轻咳',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g1-3',
          3,
          '真假时间差',
          {
            goal: '查清谁在案发前十分钟替换了原始记录',
            obstacle: '所有在场者口供严丝合缝，唯独主角没有不在场证明',
            turn: '林探员反手出示一份带主角签名的旧单据',
            exitHook: '签字落款日期竟是明天清晨',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g1-4',
          4,
          '体面谎言',
          {
            goal: '当面对质周掌柜为何隐瞒十年前旧案',
            obstacle: '周掌柜手握主角家人的把柄',
            turn: '主角发现周掌柜一直在替自己顶罪，真正设局的是另一位熟人',
            exitHook: '电话响起，来电显示竟是已停用的旧号',
          },
          'twist',
          true
        ),
        makeChapter(
          'ch-g1-5',
          5,
          '天明对质',
          {
            goal: '在封口令生效前当众还原物证链',
            obstacle: '幕后人用合法程序强行封存现场',
            turn: '主角放弃自保，交出原始备份把局势彻底摊上台面',
            exitHook: '窗外第一班早车驶过，雨声骤停',
          },
          'climax'
        ),
        makeChapter(
          'ch-g1-6',
          6,
          '余音未散',
          {
            goal: '收束旧账并为无辜者洗清嫌疑',
            obstacle: '关键证物必须当场销毁或上交，二选一无法兼得',
            turn: '主角选了保全他人，自己背下离职与远走的代价',
            exitHook: '桌上多出一张新的空白纸条，字迹熟悉',
          },
          'resolve'
        ),
      ],
      threads: [
        { id: 'th-g1-1', label: '后巷内部反锁的旧铜锁', setupChapterId: 'ch-g1-2', payoffChapterId: 'ch-g1-4' },
      ],
    },
    {
      id: 'core-gen-2',
      title: `${shortTitle} · 倒计时`,
      tagline: `把「${idea.slice(0, 34)}」压缩进十二小时极限时限内，每多拖一刻，手中筹码就少一分。`,
      cost: '必须在天亮前二选一——保住自己的清白，或救下唯一证人。',
      endingAnchor: '主角在倒计时最后一刻用空城计换回证人，天亮后只留下一份辞职信。',
      antiClichéNote: '避开常规套路：「漫长日常铺垫」「拖沓支线注水」',
      characters: [
        {
          id: 'nc-g2-1',
          name: '主角',
          color: ROLE_COLORS[0],
          persona: '在高压倒计时下敢赌一把的行动派',
          voiceHabits: '说话干脆，习惯先报剩余时间',
          relations: '被迫与时间赛跑的核心当事者',
        },
        {
          id: 'nc-g2-2',
          name: '谈客',
          color: ROLE_COLORS[1],
          persona: '从容试探的谈判对手，最爱拖延时间',
          voiceHabits: detailHabit,
          relations: '握有倒扣信封与关键筹码的对手',
        },
      ],
      chapters: [
        makeChapter(
          'ch-g2-1',
          1,
          '倒扣信封',
          {
            goal: '试探信封真假争取谈判主动',
            obstacle: '仅剩四小时死限且对手握有先手',
            turn: '主角当场反逼对方拆封，逼出真实交换条件',
            exitHook: '地上一声清脆金属轻响打断了对话',
          },
          'setup'
        ),
        makeChapter(
          'ch-g2-2',
          2,
          '半小时赌局',
          {
            goal: '赶在巡查到来前转移核心证人',
            obstacle: '所有出口被封，通道只剩老旧货梯',
            turn: '证人反口说出自己早就和谈客见过面',
            exitHook: '货梯卡在夹层，指示灯骤然熄灭',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g2-3',
          3,
          '反转同盟',
          {
            goal: '迫使谈客暂时站在同一条船上',
            obstacle: '双方互不信任，都留着举报对方的后手',
            turn: '发现真正想灭口的是派谈客来的人',
            exitHook: '门外脚步整齐逼近，人数不止一个',
          },
          'twist',
          true
        ),
        makeChapter(
          'ch-g2-4',
          4,
          '假退真进',
          {
            goal: '借投降假象骗过封锁线换取最后机会',
            obstacle: '必须交出一件真物证才能让对方信以为真',
            turn: '主角亲手交出半份真档案，却在背面藏了定位暗记',
            exitHook: '手表倒计时只剩最后二十分钟',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g2-5',
          5,
          '天明之前',
          {
            goal: '在移交现场当众反杀幕后主使',
            obstacle: '证人临时动摇不肯开口作证',
            turn: '主角直接亮出自己愿顶罪的底牌，激得证人说出全部真相',
            exitHook: '远处警笛刺破夜雾',
          },
          'climax'
        ),
        makeChapter(
          'ch-g2-6',
          6,
          '空手过关',
          {
            goal: '全身而退并安顿证人',
            obstacle: '清白档案已被毁，主角面临问责',
            turn: '谈客临走留下补全后的录音，却把最关键一秒抹掉了',
            exitHook: '清晨阳光照在空荡荡的值班桌上',
          },
          'resolve'
        ),
      ],
      threads: [
        { id: 'th-g2-1', label: '倒扣信封背面的折痕暗记', setupChapterId: 'ch-g2-1', payoffChapterId: 'ch-g2-4' },
      ],
    },
    {
      id: 'core-gen-3',
      title: `${shortTitle} · 误信`,
      tagline: `以「信息差与不可靠认知」重构：主角以为自己在救人，直到中段才发现所有善意都在替真凶扫尾。`,
      cost: '一旦修正错误，之前亲手帮过的每一个人都将站到对立面。',
      endingAnchor: '主角承认自己从头到尾看错了人，亲手把最后一扇门反锁在自己身后。',
      antiClichéNote: '避开常规套路：「全知主角开挂看穿一切」「好人坏人贴脸写」',
      characters: [
        {
          id: 'nc-g3-1',
          name: '主角',
          color: ROLE_COLORS[0],
          persona: '热心仗义却容易被局部善意蒙蔽',
          voiceHabits: '爱替人圆场，直到证据摆到眼前才冷下来',
          relations: '无意中替真凶清扫痕迹的当事者',
        },
        {
          id: 'nc-g3-2',
          name: '求助者',
          color: ROLE_COLORS[1],
          persona: '看似柔弱无助，实则步步引导他人替自己出手',
          voiceHabits: detailHabit,
          relations: '最初向主角求援的关键人物',
        },
      ],
      chapters: [
        makeChapter(
          'ch-g3-1',
          1,
          '善意托付',
          {
            goal: '帮求助者藏好那件烫手物件躲过盘查',
            obstacle: '盘查来得比预期早了整整半小时',
            turn: '主角顺手替对方抹掉了一处关键痕迹',
            exitHook: '求助者道谢时却叫错了自己的姓氏',
          },
          'setup'
        ),
        makeChapter(
          'ch-g3-2',
          2,
          '错位证词',
          {
            goal: '替求助者去取第二件保命物证',
            obstacle: '看守人情绪激动，坚持称求助者才是肇事者',
            turn: '主角以为看守人被收买，强行带走了证物',
            exitHook: '物件夹层滑出一张带日期的旧票据',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g3-3',
          3,
          '拼图翻面',
          {
            goal: '核对旧票据日期确认看守人是否在撒谎',
            obstacle: '原记录已被刚才的善意举动毁掉一半',
            turn: '所有时间线对上的一刻，主角惊觉自己亲手帮真凶毁了铁证',
            exitHook: '身后响起轻巧的敲门声，求助者提着热茶站在门外',
          },
          'twist',
          true
        ),
        makeChapter(
          'ch-g3-4',
          4,
          '装糊涂的局',
          {
            goal: '不动声色套出求助者下一步打算灭口的对象',
            obstacle: '对方已起疑，言语间不断试探主角是否看过夹层票据',
            turn: '主角顺水推舟演戏，反把对方引向唯一还留着监控的旧地点',
            exitHook: '旧地点的门锁被人从里面打开了',
          },
          'escalate'
        ),
        makeChapter(
          'ch-g3-5',
          5,
          '孤注一掷',
          {
            goal: '在无铁证情况下逼求助者自己露出马脚',
            obstacle: '曾被主角帮过的人此刻都替求助者作证',
            turn: '主角当众承认自己毁证的罪责，拉着对方一起进入复查',
            exitHook: '求助者第一次失去了礼貌的微笑',
          },
          'climax'
        ),
        makeChapter(
          'ch-g3-6',
          6,
          '关门声',
          {
            goal: '承担自己误信带来的后果并给受害者一个交代',
            obstacle: '真相落地后已无人再信任主角',
            turn: '主角交还全部钥匙，平静接受处罚，不再替任何人辩解',
            exitHook: '铁门合上的回声在走廊里久久不散',
          },
          'resolve'
        ),
      ],
      threads: [
        { id: 'th-g3-1', label: '物件夹层里的旧票据日期', setupChapterId: 'ch-g3-2', payoffChapterId: 'ch-g3-5' },
      ],
    },
  ];
};

const parsePastedOutline = (raw: string): DraftOutlineChapter[] => {
  const blocks = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (blocks.length === 0) return [];
  const now = Date.now().toString(36);
  return blocks.slice(0, 12).map((line, idx) => {
    const clean = stripChapterIndexPrefix(line);
    const parts = clean.split(/[：:—\-|｜]/);
    const title = (parts[0]?.trim() || `章节 ${idx + 1}`).slice(0, 20);
    const turn = parts.slice(1).join('：').trim() || clean;
    return makeChapter(`ch-paste-${now}-${idx + 1}`, idx + 1, title, {
      goal: '',
      obstacle: '',
      turn,
      exitHook: '',
    });
  });
};

/**
 * 方案 A 极简两步原创开书向导状态机：
 * Step 1：灵感与故事核（主推 1 张 + 换个方向 + 自写主线 + 粘贴正文/大纲双旁路）
 * Step 2：梳理大纲与人物（按核缓存防切核丢改、复用共享大纲板、AI 重推演逐章 diff、直接开写捷径）
 */
export const useNovelCreate = () => {
  const router = useRouter();
  const appStore = useAppStore();
  const { createNovel } = appStore;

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

  const pasteKindOptions: readonly SegmentedOption<'prose' | 'outline'>[] = [
    { value: 'prose', label: '按第 1 章正文导入' },
    { value: 'outline', label: '按大纲存规划区' },
  ];

  const step = ref<1 | 2>(1);
  const startMode = ref<'idea' | 'paste'>('idea');
  const pasteKind = ref<'prose' | 'outline'>('prose');
  const isGenerating = ref(false);
  const generatingText = ref('正在过滤常规套路，提炼反平均故事核…');

  // Step 1 表单状态
  const idea = ref('');
  const genre = ref('古风悬疑');
  const pov = ref<NovelPov>('third_limited');
  const detailOne = ref('');
  const detailTwo = ref('');
  const hasIdeaError = ref(false);

  // 粘贴现稿 / 大纲直进状态
  const pasteTitle = ref('');
  const pasteContent = ref('');
  const hasPasteError = ref(false);

  // Step 1 同页生成的反平均故事核候选（默认主推 1 张 + 换个方向轮换）
  const candidates = ref<StoryCoreCandidate[]>([]);
  const activeCandidateIndex = ref(0);
  const isCustomDirectionMode = ref(false);
  const customCoreTitle = ref('');
  const customCorePremise = ref('');
  const customCoreCost = ref('');
  const customCoreEnding = ref('');

  // 按故事核 ID 独立缓存的 Step 2 编辑草稿，防止返回切核丢手改
  const coreDraftCache = new Map<string, CachedCoreDraft>();

  // Step 2 当前编辑态
  const activeCoreId = ref('');
  const draftTitle = ref('');
  const draftPremise = ref('');
  const draftCost = ref('');
  const draftEnding = ref('');
  const draftCharacters = ref<NovelCharacter[]>([]);
  const draftChapters = ref<DraftOutlineChapter[]>([]);
  const draftThreads = ref<NovelThreadLink[]>([]);
  const editedChapterIds = ref<Set<string>>(new Set());
  const isEditingCharacters = ref(false);

  // Step 2 「AI 重新推演大纲」逐章 diff 预览状态
  const regenerateDiff = ref<RegenerateOutlineDiffItem[] | null>(null);
  const isSubmitting = ref(false);

  let genTimer: ReturnType<typeof setTimeout> | undefined;

  const selectedCandidate = computed<StoryCoreCandidate | undefined>(
    () => candidates.value[activeCandidateIndex.value] ?? candidates.value[0]
  );

  const hasGeneratedCores = computed(() => candidates.value.length > 0);

  const persistActiveCoreCache = (): void => {
    if (!activeCoreId.value || draftChapters.value.length === 0) return;
    coreDraftCache.set(activeCoreId.value, {
      title: draftTitle.value,
      premise: draftPremise.value,
      cost: draftCost.value,
      endingAnchor: draftEnding.value,
      characters: clonePlain(draftCharacters.value),
      chapters: clonePlain(draftChapters.value),
      threads: clonePlain(draftThreads.value),
      editedChapterIds: new Set(editedChapterIds.value),
    });
  };

  const hydrateStepTwoFromCore = (core: StoryCoreCandidate): void => {
    activeCoreId.value = core.id;
    const cached = coreDraftCache.get(core.id);
    if (cached) {
      draftTitle.value = cached.title;
      draftPremise.value = cached.premise;
      draftCost.value = cached.cost;
      draftEnding.value = cached.endingAnchor;
      draftCharacters.value = clonePlain(cached.characters);
      draftChapters.value = clonePlain(cached.chapters);
      draftThreads.value = clonePlain(cached.threads);
      editedChapterIds.value = new Set(cached.editedChapterIds);
      return;
    }
    draftTitle.value = core.title;
    draftPremise.value = core.tagline;
    draftCost.value = core.cost;
    draftEnding.value = core.endingAnchor;
    draftCharacters.value = clonePlain(core.characters);
    draftChapters.value = clonePlain(core.chapters);
    draftThreads.value = clonePlain(core.threads);
    editedChapterIds.value = new Set();
  };

  const handleApplySample = (sample: IdeaSample): void => {
    idea.value = sample.idea;
    genre.value = sample.genre;
    pov.value = sample.pov;
    detailOne.value = sample.detailOne;
    detailTwo.value = sample.detailTwo;
    hasIdeaError.value = false;
    candidates.value = [];
    activeCandidateIndex.value = 0;
    isCustomDirectionMode.value = false;
  };

  const runGenerateCores = (enterStepTwoAfter = false): void => {
    if (!idea.value.trim()) {
      hasIdeaError.value = true;
      return;
    }
    isGenerating.value = true;
    generatingText.value = '正在过滤最好猜的 3 个常规套路，提炼反平均故事核与 6 章骨架…';
    clearTimeout(genTimer);
    genTimer = setTimeout(() => {
      const next = buildCandidatesForIdea(idea.value, [detailOne.value, detailTwo.value]);
      candidates.value = next;
      activeCandidateIndex.value = 0;
      isCustomDirectionMode.value = false;
      isGenerating.value = false;
      if (enterStepTwoAfter && next[0]) {
        hydrateStepTwoFromCore(next[0]);
        step.value = 2;
      }
    }, 320);
  };

  const handleCycleCandidate = (): void => {
    if (candidates.value.length <= 1) return;
    isCustomDirectionMode.value = false;
    activeCandidateIndex.value = (activeCandidateIndex.value + 1) % candidates.value.length;
  };

  const handleToggleCustomDirection = (): void => {
    isCustomDirectionMode.value = !isCustomDirectionMode.value;
    if (isCustomDirectionMode.value && !customCorePremise.value.trim()) {
      customCoreTitle.value = selectedCandidate.value?.title ?? idea.value.trim().slice(0, 10);
      customCorePremise.value = idea.value.trim();
      customCoreCost.value = selectedCandidate.value?.cost ?? '';
      customCoreEnding.value = selectedCandidate.value?.endingAnchor ?? '';
    }
  };

  const handleSubmitPaste = (): void => {
    if (!pasteTitle.value.trim() && !pasteContent.value.trim()) {
      hasPasteError.value = true;
      return;
    }
    const cleanTitle = pasteTitle.value.trim() || '未命名原创小说';
    const rawText = pasteContent.value.trim();

    if (pasteKind.value === 'outline') {
      const parsed = parsePastedOutline(rawText);
      const chapters: CreateNovelChapterInput[] =
        parsed.length > 0
          ? parsed
          : [{ title: '开篇', content: '', sceneCard: { goal: '', obstacle: '', turn: rawText, exitHook: '' } }];
      const created = createNovel({
        title: cleanTitle,
        genre: genre.value,
        pov: pov.value,
        premise: rawText.slice(0, 100),
        worldBible: '',
        openingTryDone: false,
        chapters,
      });
      toast.success(`已将大纲导入《${created.title}》规划区（不计入正文统计）`);
      void router.push({ name: 'novel-editor', params: { novelId: created.id }, query: { view: 'outline' } });
      return;
    }

    const created = createNovel({
      title: cleanTitle,
      genre: genre.value,
      pov: pov.value,
      worldBible: '',
      openingTryDone: true,
      chapters: [
        {
          title: '开篇',
          content: rawText,
          status: 'draft',
        },
      ],
    });
    toast.success(`已创建《${created.title}》，可直接手写与本地自动保存`);
    void router.push({ name: 'novel-editor', params: { novelId: created.id } });
  };

  const handleNextStep = (): void => {
    if (isGenerating.value) return;
    if (startMode.value === 'paste') {
      handleSubmitPaste();
      return;
    }

    if (isCustomDirectionMode.value) {
      if (!customCorePremise.value.trim() && !idea.value.trim()) {
        hasIdeaError.value = true;
        return;
      }
      const base = selectedCandidate.value ?? buildCandidatesForIdea(idea.value, [detailOne.value, detailTwo.value])[0];
      const customCore: StoryCoreCandidate = {
        id: 'core-custom',
        title: customCoreTitle.value.trim() || base?.title || '未命名原创小说',
        tagline: customCorePremise.value.trim() || idea.value.trim(),
        cost: customCoreCost.value.trim(),
        endingAnchor: customCoreEnding.value.trim(),
        antiClichéNote: '作者自定义方向',
        characters: base?.characters ?? [],
        chapters: base?.chapters ?? [
          makeChapter('ch-custom-1', 1, '开篇', { goal: '', obstacle: '', turn: '', exitHook: '' }),
        ],
        threads: base?.threads ?? [],
      };
      hydrateStepTwoFromCore(customCore);
      step.value = 2;
      return;
    }

    if (!selectedCandidate.value) {
      runGenerateCores(true);
      return;
    }
    hydrateStepTwoFromCore(selectedCandidate.value);
    step.value = 2;
  };

  const handlePreviousStep = (): void => {
    if (isGenerating.value || isSubmitting.value) return;
    persistActiveCoreCache();
    regenerateDiff.value = null;
    step.value = 1;
  };

  const handleUpdateDraftChapter = (
    chapterId: string,
    patch: Partial<Pick<DraftOutlineChapter, 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>>
  ): void => {
    const target = draftChapters.value.find((ch) => ch.id === chapterId);
    if (!target) return;
    if (patch.title !== undefined) target.title = stripChapterIndexPrefix(patch.title);
    if (patch.sceneCard !== undefined) target.sceneCard = { ...patch.sceneCard };
    if ('role' in patch) target.role = patch.role;
    if ('isKeyTurn' in patch) target.isKeyTurn = patch.isKeyTurn;
    editedChapterIds.value.add(chapterId);
    persistActiveCoreCache();
  };

  const handleMoveDraftChapter = (chapterId: string, direction: 'up' | 'down'): void => {
    const idx = draftChapters.value.findIndex((ch) => ch.id === chapterId);
    if (idx < 0) return;
    const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= draftChapters.value.length) return;
    const [moved] = draftChapters.value.splice(idx, 1);
    if (!moved) return;
    draftChapters.value.splice(nextIdx, 0, moved);
    draftChapters.value.forEach((ch, index) => {
      ch.index = index + 1;
    });
    persistActiveCoreCache();
  };

  const handleRemoveDraftChapter = (chapterId: string): void => {
    if (draftChapters.value.length <= 1) {
      toast.info('至少需保留 1 个章节');
      return;
    }
    draftChapters.value = draftChapters.value.filter((ch) => ch.id !== chapterId);
    draftChapters.value.forEach((ch, index) => {
      ch.index = index + 1;
    });
    editedChapterIds.value.delete(chapterId);
    persistActiveCoreCache();
  };

  const handleAddDraftChapter = (): void => {
    const nextIndex = draftChapters.value.length + 1;
    draftChapters.value.push(
      makeChapter(`ch-draft-${Date.now().toString(36)}-${nextIndex}`, nextIndex, `新章节 ${nextIndex}`, {
        goal: '',
        obstacle: '',
        turn: '',
        exitHook: '',
      })
    );
    persistActiveCoreCache();
  };

  const handleAddDraftCharacter = (): void => {
    const idx = draftCharacters.value.length;
    draftCharacters.value.push({
      id: `nc-draft-${Date.now().toString(36)}-${idx}`,
      name: `新角色 ${idx + 1}`,
      color: ROLE_COLORS[idx % ROLE_COLORS.length] ?? '#2dd4bf',
      persona: '',
      voiceHabits: '',
      relations: '',
    });
    persistActiveCoreCache();
  };

  const handleRemoveDraftCharacter = (charId: string): void => {
    draftCharacters.value = draftCharacters.value.filter((item) => item.id !== charId);
    persistActiveCoreCache();
  };

  const handleRequestRegenerateOutline = (): void => {
    const diffs: RegenerateOutlineDiffItem[] = draftChapters.value.map((ch, idx) => {
      const locked = editedChapterIds.value.has(ch.id);
      const nextTurn =
        idx === 0
          ? `${stripTailPunct(ch.sceneCard.turn || '主角被迫做出反常选择')}，同时埋下直指中段反转的物证`
          : idx === draftChapters.value.length - 1
            ? `${stripTailPunct(draftEnding.value || ch.sceneCard.turn || '终局代价落地')}，留下一声耐人寻味的听觉余韵`
            : `${stripTailPunct(ch.sceneCard.turn || '冲突升级并暴露信息差')}，把主角逼向更小退路`;
      return {
        chapterId: ch.id,
        index: idx + 1,
        lockedByUserEdit: locked,
        prevTitle: ch.title,
        nextTitle: ch.title,
        prevTurn: ch.sceneCard.turn,
        nextTurn,
        nextSceneCard: {
          ...ch.sceneCard,
          turn: nextTurn,
        },
        reason: locked ? '你已手动修改本章，默认锁定不覆盖' : '强化章间因果递进与核心代价铺垫',
      };
    });
    regenerateDiff.value = diffs;
  };

  const handleApplyRegenerateDiff = (onlyChapterId?: string): void => {
    if (!regenerateDiff.value) return;
    let count = 0;
    for (const item of regenerateDiff.value) {
      if (onlyChapterId && item.chapterId !== onlyChapterId) continue;
      if (!onlyChapterId && item.lockedByUserEdit) continue;
      const target = draftChapters.value.find((ch) => ch.id === item.chapterId);
      if (target) {
        target.title = item.nextTitle;
        target.sceneCard = { ...item.nextSceneCard };
        count += 1;
      }
    }
    if (onlyChapterId) {
      regenerateDiff.value = regenerateDiff.value.filter((item) => item.chapterId !== onlyChapterId);
      if (regenerateDiff.value.length === 0) regenerateDiff.value = null;
    } else {
      regenerateDiff.value = null;
    }
    if (count > 0) {
      persistActiveCoreCache();
      toast.success(`已采纳 ${count} 章大纲推演建议`);
    }
  };

  const handleDismissRegenerateDiff = (): void => {
    regenerateDiff.value = null;
  };

  const handleCreateWithOutline = (): void => {
    if (isSubmitting.value) return;
    isSubmitting.value = true;
    const uniqueDetails = [detailOne.value, detailTwo.value].map((item) => item.trim()).filter(Boolean);
    const created = createNovel({
      title: draftTitle.value.trim() || selectedCandidate.value?.title || '未命名原创小说',
      genre: genre.value,
      pov: pov.value,
      premise: draftPremise.value.trim() || idea.value.trim(),
      cost: draftCost.value.trim() || undefined,
      endingAnchor: draftEnding.value.trim() || undefined,
      uniqueDetails,
      threads: draftThreads.value,
      worldBible: '',
      openingTryDone: false,
      characters: draftCharacters.value.filter((ch) => ch.name.trim()),
      chapters: draftChapters.value.map((ch) => ({
        id: ch.id,
        title: ch.title,
        content: '',
        role: ch.role,
        isKeyTurn: ch.isKeyTurn,
        sceneCard: { ...ch.sceneCard },
      })),
    });
    isSubmitting.value = false;
    toast.success(`已建立《${created.title}》大纲骨架，进入第 1 章可试写开场或直接动笔`);
    void router.push({
      name: 'novel-editor',
      params: { novelId: created.id },
      query: { chapter: created.chapters[0]?.id },
    });
  };

  const handleCreateDirectWithoutOutline = (): void => {
    if (isSubmitting.value) return;
    isSubmitting.value = true;
    const uniqueDetails = [detailOne.value, detailTwo.value].map((item) => item.trim()).filter(Boolean);
    const created = createNovel({
      title: draftTitle.value.trim() || selectedCandidate.value?.title || '未命名原创小说',
      genre: genre.value,
      pov: pov.value,
      premise: draftPremise.value.trim() || idea.value.trim(),
      cost: draftCost.value.trim() || undefined,
      endingAnchor: draftEnding.value.trim() || undefined,
      uniqueDetails,
      worldBible: '',
      openingTryDone: false,
      characters: draftCharacters.value.filter((ch) => ch.name.trim()),
      chapters: [
        {
          title: draftChapters.value[0]?.title || '开篇',
          content: '',
          sceneCard: draftChapters.value[0]?.sceneCard ?? { goal: '', obstacle: '', turn: '', exitHook: '' },
        },
      ],
    });
    isSubmitting.value = false;
    toast.success(`已建好《${created.title}》空白首章，可随时切到「全书大纲」补全后续`);
    void router.push({
      name: 'novel-editor',
      params: { novelId: created.id },
      query: { chapter: created.chapters[0]?.id },
    });
  };

  const handleCancel = (): void => {
    void router.push({ name: 'novels' });
  };

  onBeforeUnmount(() => {
    clearTimeout(genTimer);
  });

  return {
    samples: IDEA_SAMPLES,
    genreOptions,
    povOptions,
    pasteKindOptions,
    step,
    startMode,
    pasteKind,
    isGenerating,
    generatingText,
    idea,
    genre,
    pov,
    detailOne,
    detailTwo,
    hasIdeaError,
    pasteTitle,
    pasteContent,
    hasPasteError,
    candidates,
    activeCandidateIndex,
    selectedCandidate,
    hasGeneratedCores,
    isCustomDirectionMode,
    customCoreTitle,
    customCorePremise,
    customCoreCost,
    customCoreEnding,
    draftTitle,
    draftPremise,
    draftCost,
    draftEnding,
    draftCharacters,
    draftChapters,
    draftThreads,
    isEditingCharacters,
    regenerateDiff,
    isSubmitting,
    handleApplySample,
    runGenerateCores,
    handleCycleCandidate,
    handleToggleCustomDirection,
    handleNextStep,
    handlePreviousStep,
    handleUpdateDraftChapter,
    handleMoveDraftChapter,
    handleRemoveDraftChapter,
    handleAddDraftChapter,
    handleAddDraftCharacter,
    handleRemoveDraftCharacter,
    handleRequestRegenerateOutline,
    handleApplyRegenerateDiff,
    handleDismissRegenerateDiff,
    handleCreateWithOutline,
    handleCreateDirectWithoutOutline,
    handleCancel,
  };
};
