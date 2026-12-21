import { DEFAULT_WORKSPACE_ROOT } from '@/constants';
import { useDramaDrafts } from './drama-drafts';
import { useNovelDrafts } from './novel-drafts';
import {
  buildChapterScriptFromProse,
  formatChapterHeading,
  renderNovelBookMarkdown,
  stripChapterIndexPrefix,
} from '@/engine/novel-quality';
import type {
  CreateClonedVoiceInput,
  CreateDesignedVoiceInput,
  CreateDramaInput,
  CreateNovelInput,
  DramaCharacterDraft,
  DramaEpisode,
  DramaProject,
  EpisodeWorkbenchState,
  NovelChapter,
  NovelChapterScript,
  NovelConfirmedFact,
  NovelOutlineRole,
  NovelProject,
  NovelSceneCard,
  UpdateClonedVoiceInput,
  UpdateDesignedVoiceInput,
  UpdateNovelInput,
  VoiceActorOption,
  VoiceBindingRef,
} from '@/types';
import { VOICE_CLONE_TRIAL_TTL_MS, generateMiniMaxVoiceId, getAudioExtension, localDateKey } from '@/utils';

const TTS_PROVIDER = 'MiniMax';

const sanitizeDirSegment = (raw: string): string => {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '_');
  return cleaned || '未命名有声剧';
};

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

const createInitialVoiceActors = (): VoiceActorOption[] => [
  {
    id: 'voice-design-innkeeper',
    label: '微哑带笑掌柜女声（设计）',
    provider: TTS_PROVIDER,
    gender: 'female',
    ageGroup: 'middle',
    style: '三十多岁江湖女掌柜，嗓音微哑温润，尾音带三分笑意与试探感',
    source: 'design',
    language: 'zh',
    designMeta: {
      remoteVoiceId: 'ttv-voice-20261218-rb04',
      prompt:
        '35岁中国女性，江湖客栈女掌柜，嗓音微哑温润有厚度，语速从容不急，尾音带三分笑意与若有似无的试探感，近场自然聊天质感，吐字清晰松弛。',
      previewText: '哟，二位大人还在忙活呢？外头雨越下越大，我顺手温了壶老酒……顺道打听一句，那具无名尸，可认出是谁了？',
      previewDurationSec: 11,
      aigcWatermark: false,
      activationStatus: 'activated',
      linkedNovelId: 'novel-rainy-blade',
      linkedNovelTitle: '雨夜刀声',
      linkedCharacterId: 'nc-4',
      linkedCharacterName: '老板娘',
      updatedAt: '昨天',
    },
  },
  {
    id: 'voice-design-sister',
    label: '冷静隐忍孤女声线（设计）',
    provider: TTS_PROVIDER,
    gender: 'female',
    ageGroup: 'young',
    style: '二十出头清冷克制女声，短句干脆，压低气声时有紧绷张力',
    source: 'design',
    language: 'zh',
    designMeta: {
      remoteVoiceId: 'ttv-voice-20261220-dk01',
      prompt:
        '22岁中国女性，外柔内狠的逃亡孤女，中低音区清亮克制，语速偏稳，短句落地干脆，收尾利落不拖音，贴近麦克风自然对白感。',
      previewText: '您上个月来吃过他的丧席，还问我？两文渡钱就在案上，劳烦老周早些开牌放行。',
      previewDurationSec: 8,
      aigcWatermark: false,
      activationStatus: 'draft_trial',
      expiresAtMs: Date.now() + FIVE_DAYS_MS,
      linkedNovelId: 'novel-ferry-two-coins',
      linkedNovelTitle: '渡口两文钱',
      linkedCharacterId: 'nc-dk-1',
      linkedCharacterName: '姐姐（我）',
      updatedAt: '2 小时前',
    },
  },
  {
    id: 'voice-design-ferry-oldman',
    label: '油滑渡口老船头（设计）',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'elder',
    style: '五十多岁江湖摆渡人，略带沙哑烟嗓，说话慢半拍爱留余地',
    source: 'design',
    language: 'zh',
    designMeta: {
      remoteVoiceId: 'ttv-voice-20261210-dk02',
      prompt:
        '55岁中国男性，守渡二十年的老船头，声音略带沙哑颗粒感，语气圆滑不紧不慢，习惯拉长句中气口试探对方，生活化自然口语感。',
      previewText: '活人两文，死人免钱。小姑娘，这雨越下越大……里头那个，多大了？',
      previewDurationSec: 7,
      aigcWatermark: false,
      activationStatus: 'expired',
      linkedNovelId: 'novel-ferry-two-coins',
      linkedNovelTitle: '渡口两文钱',
      linkedCharacterId: 'nc-dk-2',
      linkedCharacterName: '老周',
      updatedAt: '8 天前',
    },
  },
  {
    id: 'voice-narrator-deep',
    label: '演播男声 · 低沉稳重',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'middle',
    style: '长篇叙事、沉稳克制、停顿考究',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Sincere_Adult',
  },
  {
    id: 'voice-narrator-warm',
    label: '温润叙事女声 · 书卷气',
    provider: TTS_PROVIDER,
    gender: 'female',
    ageGroup: 'young',
    style: '娓娓道来、细腻克制、适合志怪与情感线',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Lyrical_Voice',
  },
  {
    id: 'voice-male-lead-cold',
    label: '清冷青年音 · 微哑（克隆）',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'young',
    style: '冷峻少言、带三分讽意与气息感',
    source: 'clone',
    language: 'zh',
    cloneMeta: {
      remoteVoiceId: 'fs_clone_m8k2p1_a4f9',
      model: 'speech-2.8-hd',
      activationStatus: 'activated',
      sourceAudioName: 'shen_qingwu_dry.wav',
      sourceAudioPath: `${DEFAULT_WORKSPACE_ROOT}\\voices\\fs_clone_m8k2p1_a4f9\\source.wav`,
      sourceDurationSec: 28,
      sourceSizeBytes: 2_621_440,
      previewText: '这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。',
      previewDurationSec: 11,
      needNoiseReduction: true,
      needVolumeNormalization: true,
      aigcWatermark: false,
      updatedAt: '2 天前',
    },
  },
  {
    id: 'voice-clone-scholar',
    label: '温润书生音 · 轻缓（克隆）',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'young',
    style: '书卷清朗、咬字柔和，适合古风文士或内心独白',
    source: 'clone',
    language: 'zh',
    cloneMeta: {
      remoteVoiceId: 'fs_clone_m9n4q7_c2e1',
      model: 'speech-2.8-hd',
      activationStatus: 'draft_trial',
      expiresAtMs: Date.now() + FIVE_DAYS_MS,
      sourceAudioName: 'scholar_reading_35s.m4a',
      sourceAudioPath: `${DEFAULT_WORKSPACE_ROOT}\\voices\\fs_clone_m9n4q7_c2e1\\source.m4a`,
      sourceDurationSec: 35,
      sourceSizeBytes: 942_080,
      previewText: '长安雨后青石板微凉，檐下茶烟未散，故人已远行千里。',
      previewDurationSec: 9,
      needNoiseReduction: true,
      needVolumeNormalization: true,
      aigcWatermark: false,
      updatedAt: '2 天前',
    },
  },
  {
    id: 'voice-clone-wanderer',
    label: '沙哑江湖老客（克隆）',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'elder',
    style: '烟嗓沧桑、节奏沉缓，适合客栈掌柜与隐世高人',
    source: 'clone',
    language: 'zh',
    cloneMeta: {
      remoteVoiceId: 'fs_clone_l7p3x9_9b04',
      model: 'speech-2.8-turbo',
      activationStatus: 'expired',
      sourceAudioName: 'old_innkeeper_sample.mp3',
      sourceAudioPath: `${DEFAULT_WORKSPACE_ROOT}\\voices\\fs_clone_l7p3x9_9b04\\source.mp3`,
      sourceDurationSec: 42,
      sourceSizeBytes: 1_363_148,
      previewText: '二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。',
      previewDurationSec: 8,
      needNoiseReduction: true,
      needVolumeNormalization: false,
      aigcWatermark: false,
      updatedAt: '9 天前',
    },
  },
  {
    id: 'voice-male-lead-firm',
    label: '干练捕快男声 · 爽朗果断',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'middle',
    style: '语速利落、警觉坚定',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Stubborn_Friend',
  },
  {
    id: 'voice-female-lead-clear',
    label: '清越飒爽女声 · 侠气',
    provider: TTS_PROVIDER,
    gender: 'female',
    ageGroup: 'young',
    style: '清亮干脆、情绪张力强，适合女一重场戏',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Crisp_Girl',
  },
  {
    id: 'voice-female-soft',
    label: '慵懒温润女声 · 掌柜',
    provider: TTS_PROVIDER,
    gender: 'female',
    ageGroup: 'middle',
    style: '带笑意与试探尾音、层次细腻',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Warm_Bestie',
  },
  {
    id: 'voice-youth-bright',
    label: '清朗少年音 · 机敏',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'youth',
    style: '轻快灵动、适合少年配角或灵宠',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Straightforward_Boy',
  },
  {
    id: 'voice-elder-gravel',
    label: '沧桑老者音 · 沙哑厚重',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'elder',
    style: '历经世事、适合幕后老江湖与高人',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'natural',
    remoteVoiceId: 'Chinese (Mandarin)_Humorous_Elder',
  },
  {
    id: 'voice-preset-broadcast-news',
    label: '标准新闻播报男声 · 宏亮',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'middle',
    style: '传统电台播报腔，适合片头通告或剧内广播',
    source: 'preset',
    language: 'zh',
    voiceCategory: 'broadcast',
    remoteVoiceId: 'Chinese (Mandarin)_News_Anchor',
  },
  {
    id: 'voice-preset-en-narrator',
    label: 'English Deep Narrator · Calm',
    provider: TTS_PROVIDER,
    gender: 'male',
    ageGroup: 'middle',
    style: '英文低沉叙事声线，适合外语插白或译制片段',
    source: 'preset',
    language: 'en',
    voiceCategory: 'natural',
    remoteVoiceId: 'English_Deep-Voiced_Gentleman',
  },
];

const createSeedNovel = (raw: Omit<NovelProject, 'worldBible'>): NovelProject => {
  const novel: NovelProject = {
    ...raw,
    stage: raw.stage ?? 'writing',
    worldBible: '',
  };
  for (const ch of novel.chapters) {
    if (ch.status === 'final' && ch.content.trim() && !ch.script) {
      ch.script = buildChapterScriptFromProse(ch, novel);
      ch.scriptGeneratedFromContent = ch.content;
    }
  }
  novel.worldBible = renderNovelBookMarkdown(novel);
  return novel;
};

const initialNovels: NovelProject[] = [
  createSeedNovel({
    id: 'novel-rainy-blade',
    title: '雨夜刀声',
    genre: '武侠悬疑',
    mode: 'original',
    pov: 'third_limited',
    theme: '旧账翻开时，真正困住人的从不是当年那把刀，而是活下来的人各自守着的谎。',
    premise: '暴雨孤庙里，失踪三年的旧案幸存者拿着沾血名册，等来了曾亲手签发通缉令的捕头。',
    subplot: '荒庙老板娘看似打圆场递酒，实则是当年洛阳火场负责封门的知情人，一直在等名册落地。',
    styleGuide:
      '明末冷峻武侠短篇风格；短句为主、少心理总结、用雨水/刀鞘/酒壶动作交代潜台词，忌现代网络口语与大段说教。',
    cost: '沈青梧必须亲手断掉赖以立身的旧刀，才能换来无辜证人脱罪。',
    endingAnchor: '沈青梧烧毁名册保住证人，陆昭凭残印重启洛阳旧案。',
    uniqueDetails: ['破庙檐角残瓦滴水砸青石的节拍', '烧刀子凉透后的辛辣回苦', '木杖敲石阶的笃笃声'],
    authorNotes: '明末暗夜江湖，官道孤庙。人物克制寡言，避免现代口语；偏重风雨、兵器与沉默留白。',
    confirmedFacts: [
      {
        id: 'fact-rb-1',
        chapterId: 'ch-rb-1',
        chapterRevision: 3,
        excerpt: '陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”',
        summary: '门外潜伏者并非官差，而是三年前洛阳火场逃出的活口',
        knowledgeNote: '陆昭已判断；沈青梧刚得知；老板娘装作不知',
        updatedAt: '10 分钟前',
      },
      {
        id: 'fact-rb-2',
        chapterId: 'ch-rb-2',
        chapterRevision: 2,
        excerpt: '门外沉默片刻，只传来木杖敲击石阶的笃笃声。',
        summary: '推开庙门半尺的来人拄着木杖，暂未露面',
        knowledgeNote: '庙内三人均已听见木杖声',
        updatedAt: '昨天',
      },
    ],
    threads: [
      {
        id: 'th-rb-1',
        label: '门外拄木杖的人究竟是谁？',
        setupChapterId: 'ch-rb-2',
        payoffChapterId: 'ch-rb-3',
      },
      {
        id: 'th-rb-2',
        label: '焦黄名册末尾被划去的签押官印归属',
        setupChapterId: 'ch-rb-3',
      },
    ],
    coldOpenEnabled: false,
    openingTryDone: true,
    workspaceDir: `${DEFAULT_WORKSPACE_ROOT}\\novels\\雨夜刀声_rb01`,
    bookMdPath: `${DEFAULT_WORKSPACE_ROOT}\\novels\\雨夜刀声_rb01\\book.md`,
    characters: [
      {
        id: 'nc-1',
        name: '旁白',
        color: '#64748b',
        persona: '克制沉稳、镜头感强',
        voiceHabits: '短句为主，重环境声留白',
        relations: '全知视角',
        voiceId: 'voice-narrator-deep',
        voiceLabel: '演播男声 · 低沉稳重',
      },
      {
        id: 'nc-2',
        name: '沈青梧',
        color: '#2563eb',
        persona: '冷峻少言、带三分讽意',
        voiceHabits: '句尾短促，常以反问逼退对手',
        relations: '旧案幸存者，与陆昭亦敌亦友',
        voiceId: 'voice-male-lead-cold',
        voiceLabel: '清冷青年音 · 微哑（克隆）',
      },
      {
        id: 'nc-3',
        name: '陆昭',
        color: '#7c3aed',
        persona: '警觉干练、说话干脆',
        voiceHabits: '语速利落，先下判断再留后手',
        relations: '追查旧刀下落的捕头',
        voiceId: 'voice-male-lead-firm',
        voiceLabel: '沉着青年男声 · 干练',
      },
      {
        id: 'nc-4',
        name: '老板娘',
        color: '#0d9488',
        persona: '圆滑试探、话里有话',
        voiceHabits: '语气温润带笑，实则套话试底',
        relations: '荒庙客栈掌柜，暗藏线索',
        voiceId: 'voice-design-innkeeper',
        voiceLabel: '微哑带笑掌柜女声（设计）',
      },
    ],
    chapters: [
      {
        id: 'ch-rb-1',
        index: 1,
        title: '破庙夜雨',
        role: 'setup',
        content:
          '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。\n“这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。”沈青梧低声冷笑。\n陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”\n老板娘端着酒壶走近，轻叹一声：“二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。”',
        status: 'final',
        revision: 3,
        finalizedContent:
          '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。\n“这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。”沈青梧低声冷笑。\n陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”\n老板娘端着酒壶走近，轻叹一声：“二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。”',
        sceneCard: {
          goal: '沈青梧试探陆昭是否带官兵围庙',
          obstacle: '门外另有陌生活口潜伏，老板娘暗中递酒试探',
          turn: '陆昭点破门外不是官差，而是火场活口',
          exitHook: '温酒未凉，门外阴影已逼近庙门',
        },
        versions: [
          {
            id: 'ver-rb-1-3',
            revision: 3,
            source: 'human',
            summary: '定稿并补充酒壶动作细节',
            content:
              '破庙檐角的雨水顺着残瓦砸落青石，油灯火苗晃了两下，映出案桌前那只按在刀柄上的手。\n“这把刀上一次见血，还是三年前的洛阳雪夜。陆大人，你来得比我想的晚了半柱香。”沈青梧低声冷笑。\n陆昭手按腰间，目光扫向门缝：“门外不是官差，是当年从火场逃出去的那个活口。”\n老板娘端着酒壶走近，轻叹一声：“二位客官，雨这么大，温好的烧刀子再不喝，可就凉透了。”',
            createdAt: '10 分钟前',
          },
        ],
        updatedAt: '10 分钟前',
      },
      {
        id: 'ch-rb-2',
        index: 2,
        title: '荒驿残灯',
        role: 'escalate',
        content:
          '雷声滚过山脊，庙门被人从外猛地推开半尺，冷风裹着湿泥灌了进来。\n沈青梧指节微动，刀锋出鞘三寸：“既然来了，何必躲在檐下淋雨？”\n门外沉默片刻，只传来木杖敲击石阶的笃笃声。',
        status: 'final',
        revision: 2,
        finalizedContent:
          '雷声滚过山脊，庙门被人从外猛地推开半尺，冷风裹着湿泥灌了进来。\n沈青梧指节微动，刀锋出鞘三寸：“既然来了，何必躲在檐下淋雨？”\n门外沉默片刻，只传来木杖敲击石阶的笃笃声。',
        sceneCard: {
          goal: '逼出门外潜伏者真实意图',
          obstacle: '来人隐在雨幕与雷声里不肯现身',
          turn: '庙门被推开半尺，却只听见木杖敲石阶声',
          exitHook: '笃笃杖声停在门槛之外',
        },
        updatedAt: '昨天',
      },
      {
        id: 'ch-rb-3',
        index: 3,
        title: '洛阳旧账',
        role: 'twist',
        isKeyTurn: true,
        content:
          '油灯渐弱，桌上的半张焦黄名册终于摊开在三人眼前。\n陆昭盯着末尾那个被墨迹划去的名字，喉结滚动了一下：“这笔账，根本不是冲着你来的。”',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '核对焦黄名册上的失踪名单',
          obstacle: '最关键的末尾落款已被浓墨涂毁',
          turn: '陆昭认出残笔，发现旧案矛头另有其人',
          exitHook: '墨迹下露出半枚官印边角',
        },
        updatedAt: '昨天',
      },
    ],
    humanEditedChars: 340,
    acceptedAiTakes: 2,
    discardedAiTakes: 1,
    updatedAt: '10 分钟前',
  }),
  createSeedNovel({
    id: 'novel-ferry-two-coins',
    title: '渡口两文钱',
    genre: '古风悬疑',
    mode: 'original',
    pov: 'first',
    theme: '规矩从来不是护着老实人的，绝境里只有敢把旁观者拖下水，才换得来半夜生路。',
    premise: '渡口收钱，活人两文，死人免钱。姐姐把活着的弟弟藏进薄棺想混过夜渡，却被渡头老周一句反问逼入死角。',
    subplot: '老周抽屉里早藏着三张经手倒卖的假死籍，他看似拿捏姐弟，其实更怕官差查到自己头上。',
    styleGuide: '第一人称冷峻志怪悬疑；句式短促利落，借铜钱、江风、铁尺敲棺等听觉细节推高紧迫感，严禁直白心理独白。',
    cost: '为替老周保命销册，姐姐必须冒名顶替死籍，从此再不能回乡认祖。',
    endingAnchor: '弟弟随船安然过江，渡口天亮后账簿上只多出一笔无名两文钱。',
    uniqueDetails: ['活人两文，死人免钱的渡口旧规', '老周紧张时会把收进抽屉的铜钱反复数两遍'],
    authorNotes: '夜雾江渡、竹牌销册、松木薄棺。节奏短平快，优先突出江风、铜钱和铁尺敲棺的听觉张力。',
    confirmedFacts: [
      {
        id: 'fact-dk-1',
        chapterId: 'ch-dk-1',
        chapterRevision: 2,
        excerpt: '“您上个月来吃过他的丧席，还问我？”老周拉开抽屉，又把我那两文钱数了一遍。',
        summary: '姐姐当众反称老周赴过丧席，逼老周卷入假丧事',
        knowledgeNote: '薄棺藏活弟仅姐姐与弟弟知情；差役已听见二人对话；老周存疑',
        updatedAt: '2 小时前',
      },
    ],
    threads: [
      {
        id: 'th-dk-1',
        label: '老周抽屉里藏着的三张假死籍',
        setupChapterId: 'ch-dk-1',
        payoffChapterId: 'ch-dk-4',
      },
      {
        id: 'th-dk-2',
        label: '老周亡儿的旧名与县衙通缉名册重合',
        setupChapterId: 'ch-dk-2',
        payoffChapterId: 'ch-dk-5',
      },
    ],
    coldOpenEnabled: true,
    openingTryDone: true,
    workspaceDir: `${DEFAULT_WORKSPACE_ROOT}\\novels\\渡口两文钱_dk02`,
    bookMdPath: `${DEFAULT_WORKSPACE_ROOT}\\novels\\渡口两文钱_dk02\\book.md`,
    characters: [
      {
        id: 'nc-dk-1',
        name: '姐姐（我）',
        color: '#2dd4bf',
        persona: '外表温顺克制，遇险时敢反客为主拖人下水',
        voiceHabits: '短句冷静，绝不主动解释多余细节',
        relations: '冒死带弟弟逃亡的孤女',
        voiceId: 'voice-design-sister',
        voiceLabel: '冷静隐忍孤女声线（设计）',
      },
      {
        id: 'nc-dk-2',
        name: '老周',
        color: '#f59e0b',
        persona: '守了二十年渡口的老油条，贪小利但怕沾人命官司',
        voiceHabits: '话锋慢半拍，爱敲抽屉、数铜钱掩饰心虚',
        relations: '渡口收钱人，手握放行竹牌',
      },
      {
        id: 'nc-dk-3',
        name: '差役',
        color: '#60a5fa',
        persona: '奉命核查逃童名册，生性多疑',
        voiceHabits: '问话短硬，习惯贴近棺木敲板听声',
        relations: '站在排队人群后方的盘查官差',
      },
    ],
    chapters: [
      {
        id: 'ch-dk-1',
        index: 1,
        title: '两枚铜钱',
        role: 'setup',
        content:
          '渡口收钱，活人两文，死人免钱。\n我把两枚铜钱搁在桌上。老周一枚枚收进抽屉，照例问我往哪儿去。\n我刚松了口气，他又问了一句。\n“里头那个，多大了？”\n江风卷着湿雾灌进棚子，身后排队的脚步声忽然停了。我没有低头，只盯着老周按在抽屉边沿的拇指：“您上个月来吃过他的丧席，还问我？”\n老周拉开抽屉，又把我那两文钱数了一遍。棚子外头，差役的铁尺轻轻磕在了薄棺木板上，发出空响：“老周，既是你熟人，报个名姓销册吧。”',
        status: 'draft',
        revision: 2,
        sceneCard: {
          goal: '交完两文渡钱，趁夜把藏着活弟弟的薄棺抬上渡船',
          obstacle: '老周突然盘问棺中人岁数，身后还有核查逃童的差役',
          turn: '姐姐当众反将一军，称老周上个月吃过丧席，逼老周替二人圆谎',
          exitHook: '差役铁尺磕在薄棺板上，逼老周当场报出死者名姓',
        },
        updatedAt: '2 小时前',
      },
      {
        id: 'ch-dk-2',
        index: 2,
        title: '错名销册',
        role: 'escalate',
        content: '',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '让老周顺着暗递的线索报出不会当场穿帮的假名',
          obstacle: '老周根本不认识弟弟，且失踪孩童名册就在差役手里',
          turn: '老周故意报出自己早夭儿子的旧名，差役却突然抬头核对年份',
          exitHook: '差役合上名册冷笑：那孩子不是去年就烧成灰了吗',
        },
        updatedAt: '仅大纲',
      },
      {
        id: 'ch-dk-3',
        index: 3,
        title: '棺底回响',
        role: 'escalate',
        content: '',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '在抬棺登船前撑过差役第二次敲板验查',
          obstacle: '江面浪涌晃动船板，棺内弟弟发烧咳嗽随时露馅',
          turn: '老周打翻油灯借火势压住咳嗽声，却反手扣住姐姐的放行竹牌',
          exitHook: '黑雾江面浮出一艘挂官灯的快船直奔渡口',
        },
        updatedAt: '仅大纲',
      },
      {
        id: 'ch-dk-4',
        index: 4,
        title: '江心对质',
        role: 'twist',
        isKeyTurn: true,
        content: '',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '在官船靠帮前稳住动摇的老周不交出弟弟',
          obstacle: '官船贴出双倍赏银，老周准备借机自保脱身',
          turn: '姐姐点破老周抽屉里三张假死籍才是县衙真正的通缉案源头',
          exitHook: '铁钩砸上船舷，官船提灯人亲自跨进船舱',
        },
        updatedAt: '仅大纲',
      },
      {
        id: 'ch-dk-5',
        index: 5,
        title: '借死换生',
        role: 'climax',
        content: '',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '在铁证面前保住弟弟性命并让渡船放行',
          obstacle: '官差认出老周旧笔迹，必须交出一名活口画押顶案',
          turn: '姐姐拍出自己的户籍路引顶下死籍，反逼官差按渡口旧规放船',
          exitHook: '薄棺落地瞬间，里头传出弟弟急促撞板声',
        },
        updatedAt: '仅大纲',
      },
      {
        id: 'ch-dk-6',
        index: 6,
        title: '寒江无名',
        role: 'resolve',
        content: '',
        status: 'draft',
        revision: 1,
        sceneCard: {
          goal: '送弟弟随船离岸并彻底斩断追踪线头',
          obstacle: '弟弟撞开棺缝拒绝独自逃生，渡口官兵已合围码头',
          turn: '老周甩出两枚旧铜钱替姐姐顶了一刻钟，姐弟从此阴阳易名',
          exitHook: '渡口天亮，账簿上只多出一笔无名两文钱',
        },
        updatedAt: '仅大纲',
      },
    ],
    humanEditedChars: 215,
    acceptedAiTakes: 1,
    discardedAiTakes: 2,
    updatedAt: '2 小时前',
  }),
];

const initialDramas: DramaProject[] = [
  {
    id: 'drama-rainy-blade',
    title: '雨夜刀声',
    author: '本地原创',
    description: '一场夜雨，几位故人在荒庙重逢。门外的脚步声，牵出三年前洛阳雪夜里的一桩旧案。',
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
        ttsEngine: TTS_PROVIDER,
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
        ttsEngine: TTS_PROVIDER,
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
        ttsEngine: TTS_PROVIDER,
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
        ttsEngine: TTS_PROVIDER,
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
    description: '一艘失联多年的飞船突然发来回信，收信人却听见了自己的声音。',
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
  const settingsTab = ref<'models' | 'export' | 'about'>('models');
  const workspaceRoot = ref(DEFAULT_WORKSPACE_ROOT);
  const voiceActors = ref<VoiceActorOption[]>(createInitialVoiceActors());
  const { novels, createdNovels, novelSaveStatus, novelSaveError, retrySaveNovels } = useNovelDrafts(initialNovels);
  const { dramas, workbenchCache, createdDramas, lastEdit, lastEditedUnit, saveStatus } = useDramaDrafts(initialDramas);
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

  /**
   * 构造本地原创小说的工程目录与 book.md 路径
   */
  const buildNovelPaths = (title: string, shortId: string): { workspaceDir: string; bookMdPath: string } => {
    const safeTitle = sanitizeDirSegment(title || '未命名原创小说');
    const root = workspaceRoot.value.replace(/[\\/]+$/, '') || DEFAULT_WORKSPACE_ROOT;
    const workspaceDir = `${root}\\novels\\${safeTitle}_${shortId}`;
    return {
      workspaceDir,
      bookMdPath: `${workspaceDir}\\book.md`,
    };
  };

  /**
   * 查询已关联指定本地小说的全部有声剧项目
   */
  const getDramasLinkedToNovel = (novelId: string): DramaProject[] =>
    dramas.value.filter((drama) => drama.linkedNovelId === novelId);

  const getVoiceActorById = (voiceId: string): VoiceActorOption | undefined =>
    voiceActors.value.find((item) => item.id === voiceId);

  /**
   * 构造克隆音色在本地工作目录下的受控保存路径
   */
  const buildVoicePaths = (
    remoteVoiceId: string,
    audioFileName = 'source.wav'
  ): { voiceDir: string; sourceAudioPath: string; previewAudioPath: string } => {
    const root = workspaceRoot.value.replace(/[\\/]+$/, '') || DEFAULT_WORKSPACE_ROOT;
    const ext = getAudioExtension(audioFileName) || 'wav';
    const voiceDir = `${root}\\voices\\${remoteVoiceId}`;
    return {
      voiceDir,
      sourceAudioPath: `${voiceDir}\\source.${ext}`,
      previewAudioPath: `${voiceDir}\\preview.wav`,
    };
  };

  /**
   * 查询所有正在绑定该音色的剧目与原创小说角色引用，供列表统计与删除前风险提示
   */
  const getVoiceBindings = (voiceId: string): VoiceBindingRef[] => {
    const refs: VoiceBindingRef[] = [];
    for (const drama of dramas.value) {
      for (const character of drama.characters) {
        if (character.voiceId === voiceId) {
          refs.push({
            targetType: 'drama',
            dramaId: drama.id,
            dramaTitle: drama.title,
            characterId: character.id,
            characterName: character.name,
          });
        }
      }
    }
    for (const novel of novels.value) {
      for (const character of novel.characters) {
        if (character.voiceId === voiceId) {
          refs.push({
            targetType: 'novel',
            dramaId: novel.id,
            dramaTitle: novel.title,
            characterId: character.id,
            characterName: character.name,
          });
        }
      }
    }
    return refs;
  };

  const releaseVoiceBlobUrl = (url?: string): void => {
    if (!url?.startsWith('blob:')) return;
    URL.revokeObjectURL(url);
  };

  /**
   * 新增个人克隆音色，默认按 MiniMax 官方规则以 7 天临时试听态入库
   */
  const createClonedVoice = (input: CreateClonedVoiceInput): VoiceActorOption => {
    const paths = buildVoicePaths(input.remoteVoiceId, input.sourceAudioName);
    const now = Date.now();
    const status = input.activationStatus ?? 'draft_trial';
    const voice: VoiceActorOption = {
      id: `voice-clone-${now.toString(36)}`,
      label: input.label.trim() || '未命名克隆音色',
      provider: TTS_PROVIDER,
      gender: input.gender,
      ageGroup: input.ageGroup,
      style: input.style.trim() || '个人克隆音色',
      source: 'clone',
      cloneMeta: {
        remoteVoiceId: input.remoteVoiceId,
        model: input.model,
        activationStatus: status,
        expiresAtMs: status === 'draft_trial' ? now + VOICE_CLONE_TRIAL_TTL_MS : undefined,
        sourceAudioName: input.sourceAudioName,
        sourceAudioPath: paths.sourceAudioPath,
        sourceDurationSec: input.sourceDurationSec,
        sourceSizeBytes: input.sourceSizeBytes,
        previewText: input.previewText.trim(),
        previewDurationSec: Math.max(3, Math.round(input.previewDurationSec)),
        previewAudioUrl: input.previewAudioUrl,
        needNoiseReduction: input.needNoiseReduction,
        needVolumeNormalization: input.needVolumeNormalization,
        aigcWatermark: input.aigcWatermark,
        promptAudioName: input.promptAudioName?.trim() || undefined,
        promptText: input.promptText?.trim() || undefined,
        updatedAt: '刚刚创建',
      },
    };
    voiceActors.value.unshift(voice);
    return voice;
  };

  /**
   * 更新个人克隆音色资料，改名时同步刷新已绑定剧目角色的显示名称快照
   */
  const updateClonedVoice = (voiceId: string, patch: UpdateClonedVoiceInput): void => {
    const voice = getVoiceActorById(voiceId);
    if (!voice || voice.source !== 'clone' || !voice.cloneMeta) return;
    const previousCover = voice.cloneMeta.coverUrl;
    if (patch.label !== undefined && patch.label.trim()) {
      const nextLabel = patch.label.trim();
      voice.label = nextLabel;
      for (const drama of dramas.value) {
        for (const character of drama.characters) {
          if (character.voiceId === voiceId) {
            character.voiceLabel = nextLabel;
          }
        }
      }
    }
    if (patch.gender !== undefined) voice.gender = patch.gender;
    if (patch.ageGroup !== undefined) voice.ageGroup = patch.ageGroup;
    if (patch.style !== undefined) voice.style = patch.style.trim();
    if ('coverUrl' in patch) {
      voice.cloneMeta.coverUrl = patch.coverUrl;
      if (previousCover !== patch.coverUrl) releaseVoiceBlobUrl(previousCover);
    }
    voice.cloneMeta.updatedAt = '刚刚更新';
  };

  /**
   * 首次正式用于剧目台词合成后，将临时音色标记为云端长期保留状态
   */
  const activateClonedVoice = (voiceId: string): boolean => {
    const voice = getVoiceActorById(voiceId);
    if (!voice?.cloneMeta || voice.cloneMeta.activationStatus === 'expired') return false;
    voice.cloneMeta.activationStatus = 'activated';
    voice.cloneMeta.expiresAtMs = undefined;
    voice.cloneMeta.updatedAt = '刚刚使用';
    return true;
  };

  /**
   * 基于本地保留的原始参考干声生成新的云端 voice_id 重新复刻已过期音色
   */
  const recloneVoice = (voiceId: string): VoiceActorOption | undefined => {
    const voice = getVoiceActorById(voiceId);
    if (!voice?.cloneMeta) return undefined;
    const nextRemoteId = generateMiniMaxVoiceId();
    const paths = buildVoicePaths(nextRemoteId, voice.cloneMeta.sourceAudioName);
    voice.cloneMeta.remoteVoiceId = nextRemoteId;
    voice.cloneMeta.sourceAudioPath = paths.sourceAudioPath;
    voice.cloneMeta.activationStatus = 'draft_trial';
    voice.cloneMeta.expiresAtMs = Date.now() + VOICE_CLONE_TRIAL_TTL_MS;
    voice.cloneMeta.updatedAt = '刚刚重新复刻';
    return voice;
  };

  /**
   * 删除个人克隆音色，同时解绑全部受影响剧目角色并释放临时资源地址
   */
  const deleteClonedVoice = (voiceId: string): void => {
    const voice = getVoiceActorById(voiceId);
    if (!voice || voice.source !== 'clone') return;
    releaseVoiceBlobUrl(voice.cloneMeta?.coverUrl);
    releaseVoiceBlobUrl(voice.cloneMeta?.previewAudioUrl);
    for (const drama of dramas.value) {
      for (const character of drama.characters) {
        if (character.voiceId === voiceId) {
          character.voiceId = '';
          character.voiceLabel = '暂未绑定音色';
          character.ttsEngine = '';
        }
      }
    }
    voiceActors.value = voiceActors.value.filter((item) => item.id !== voiceId);
  };

  /**
   * 恢复示例克隆音色，供原型空态预览复原
   */
  const restoreSampleClonedVoices = (): void => {
    if (voiceActors.value.some((item) => item.source === 'clone')) return;
    const sampleClones = createInitialVoiceActors().filter((item) => item.source === 'clone');
    voiceActors.value.unshift(...sampleClones);
  };

  /**
   * 新增文生音色设计（MiniMax POST /v1/voice_design），支持直接与小说角色建立绑定并同步进入全局声库
   */
  const createDesignedVoice = (input: CreateDesignedVoiceInput): VoiceActorOption => {
    const now = Date.now();
    const cleanPrompt = input.prompt.trim();
    const cleanPreview = input.previewText.trim().slice(0, 500);
    const remoteVoiceId =
      input.customVoiceId?.trim() || `ttv-voice-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const voice: VoiceActorOption = {
      id: `voice-design-${now.toString(36)}`,
      label: input.label.trim() || '未命名设计音色',
      provider: TTS_PROVIDER,
      gender: input.gender,
      ageGroup: input.ageGroup,
      style: cleanPrompt.slice(0, 60) || '文生定制角色音色',
      source: 'design',
      language: 'zh',
      designMeta: {
        remoteVoiceId,
        prompt: cleanPrompt,
        previewText: cleanPreview,
        previewDurationSec: Math.max(4, Math.min(20, input.previewDurationSec ?? Math.ceil(cleanPreview.length / 5))),
        aigcWatermark: Boolean(input.aigcWatermark),
        activationStatus: 'draft_trial',
        expiresAtMs: now + VOICE_CLONE_TRIAL_TTL_MS,
        linkedNovelId: input.linkedNovelId,
        linkedNovelTitle: input.linkedNovelTitle,
        linkedCharacterId: input.linkedCharacterId,
        linkedCharacterName: input.linkedCharacterName,
        updatedAt: '刚刚设计',
      },
    };
    voiceActors.value.unshift(voice);
    if (input.linkedNovelId && input.linkedCharacterId) {
      bindNovelCharacterVoice(input.linkedNovelId, input.linkedCharacterId, voice.id);
    }
    return voice;
  };

  /**
   * 更新我的设计音色资料，改名时同步刷新已绑定剧目与小说角色快照
   */
  const updateDesignedVoice = (voiceId: string, patch: UpdateDesignedVoiceInput): void => {
    const voice = getVoiceActorById(voiceId);
    if (!voice || voice.source !== 'design' || !voice.designMeta) return;
    const previousCover = voice.designMeta.coverUrl;
    if (patch.label !== undefined && patch.label.trim()) {
      const nextLabel = patch.label.trim();
      voice.label = nextLabel;
      for (const drama of dramas.value) {
        for (const character of drama.characters) {
          if (character.voiceId === voiceId) character.voiceLabel = nextLabel;
        }
      }
      for (const novel of novels.value) {
        let touched = false;
        for (const character of novel.characters) {
          if (character.voiceId === voiceId) {
            character.voiceLabel = nextLabel;
            touched = true;
          }
        }
        if (touched) syncNovelWorldBibleProjection(novel);
      }
    }
    if (patch.gender !== undefined) voice.gender = patch.gender;
    if (patch.ageGroup !== undefined) voice.ageGroup = patch.ageGroup;
    if (patch.prompt !== undefined && patch.prompt.trim()) {
      voice.designMeta.prompt = patch.prompt.trim();
      if (patch.style === undefined) voice.style = patch.prompt.trim().slice(0, 60);
    }
    if (patch.style !== undefined) voice.style = patch.style.trim();
    if ('coverUrl' in patch) {
      voice.designMeta.coverUrl = patch.coverUrl;
      if (previousCover !== patch.coverUrl) releaseVoiceBlobUrl(previousCover);
    }
    voice.designMeta.updatedAt = '刚刚更新';
  };

  /**
   * 基于本地永久留存的声学人设 Prompt 重新调用 voice_design 重建已过期音色
   */
  const redesignVoice = (voiceId: string): VoiceActorOption | undefined => {
    const voice = getVoiceActorById(voiceId);
    if (!voice?.designMeta) return undefined;
    voice.designMeta.remoteVoiceId = `ttv-voice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    voice.designMeta.activationStatus = 'draft_trial';
    voice.designMeta.expiresAtMs = Date.now() + VOICE_CLONE_TRIAL_TTL_MS;
    voice.designMeta.updatedAt = '刚刚重新生成';
    return voice;
  };

  /**
   * 删除我的设计音色，同时解绑全部受影响的剧目与小说角色
   */
  const deleteDesignedVoice = (voiceId: string): void => {
    const voice = getVoiceActorById(voiceId);
    if (!voice || voice.source !== 'design') return;
    releaseVoiceBlobUrl(voice.designMeta?.coverUrl);
    releaseVoiceBlobUrl(voice.designMeta?.previewAudioUrl);
    for (const drama of dramas.value) {
      for (const character of drama.characters) {
        if (character.voiceId === voiceId) {
          character.voiceId = '';
          character.voiceLabel = '暂未绑定音色';
          character.ttsEngine = '';
        }
      }
    }
    for (const novel of novels.value) {
      let touched = false;
      for (const character of novel.characters) {
        if (character.voiceId === voiceId) {
          character.voiceId = undefined;
          character.voiceLabel = undefined;
          touched = true;
        }
      }
      if (touched) syncNovelWorldBibleProjection(novel);
    }
    voiceActors.value = voiceActors.value.filter((item) => item.id !== voiceId);
  };

  /**
   * 恢复示例设计音色，供原型空态预览复原
   */
  const restoreSampleDesignedVoices = (): void => {
    if (voiceActors.value.some((item) => item.source === 'design')) return;
    const sampleDesigns = createInitialVoiceActors().filter((item) => item.source === 'design');
    voiceActors.value.unshift(...sampleDesigns);
  };

  /**
   * 为原创小说中的指定角色绑定或更换音色，同步更新 book.md 档案并在后续建剧时自动继承
   */
  const bindNovelCharacterVoice = (novelId: string, characterId: string, voiceId: string): void => {
    const novel = getNovelById(novelId);
    const char = novel?.characters.find((item) => item.id === characterId);
    if (!novel || !char) return;
    if (!voiceId) {
      char.voiceId = undefined;
      char.voiceLabel = undefined;
    } else {
      const voice = getVoiceActorById(voiceId);
      if (!voice) return;
      char.voiceId = voice.id;
      char.voiceLabel = voice.label;
    }
    syncNovelWorldBibleProjection(novel);
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
  };

  const toggleSidebar = (): void => {
    isSidebarCollapsed.value = !isSidebarCollapsed.value;
  };

  const openSettings = (tab?: 'models' | 'export' | 'about'): void => {
    if (tab) {
      settingsTab.value = tab;
    }
    isSettingsOpen.value = true;
  };

  const closeSettings = (): void => {
    isSettingsOpen.value = false;
  };

  const setWorkspaceRoot = (nextRoot: string): void => {
    const cleaned = nextRoot.trim().replace(/[\\/]+$/, '');
    workspaceRoot.value = cleaned || DEFAULT_WORKSPACE_ROOT;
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

  const syncNovelWorldBibleProjection = (novel: NovelProject): void => {
    novel.worldBible = renderNovelBookMarkdown(novel);
  };

  /**
   * 新建本地原创小说（支持方案 A 两步开书、纯大纲建书、现稿导入与旧精简入参兼容）
   */
  const createNovel = (input: CreateNovelInput): NovelProject => {
    const now = Date.now();
    const shortId = now.toString(36).slice(-5);
    const cleanTitle = input.title.trim() || '未命名原创小说';
    const paths = buildNovelPaths(cleanTitle, shortId);
    const initialCharacters =
      input.characters && input.characters.length > 0
        ? input.characters
        : [
            {
              id: `nc-${now}`,
              name: '旁白',
              color: '#64748b',
              persona: '沉稳克制、镜头感强',
              voiceHabits: '短句为主，重视环境声与停顿',
              relations: '全知视角',
            },
          ];
    const initialChapters: NovelChapter[] =
      input.chapters && input.chapters.length > 0
        ? input.chapters.map((item, idx) => ({
            id: item.id?.trim() || `ch-${now}-${idx + 1}`,
            index: idx + 1,
            title: stripChapterIndexPrefix(item.title || `第 ${idx + 1} 章`),
            content: item.content,
            status: item.status ?? 'draft',
            revision: 1,
            role: item.role,
            isKeyTurn: item.isKeyTurn,
            sceneCard: item.sceneCard ?? {
              goal: '',
              obstacle: '',
              turn: '',
              exitHook: '',
            },
            versions: item.content.trim()
              ? [
                  {
                    id: `ver-${now}-${idx + 1}-1`,
                    revision: 1,
                    source: 'human',
                    summary: '开书初始文稿',
                    content: item.content,
                    createdAt: '刚刚创建',
                  },
                ]
              : [],
            updatedAt: item.content.trim() ? '刚刚创建' : '仅大纲',
          }))
        : [
            {
              id: `ch-${now}-1`,
              index: 1,
              title: '开篇',
              content: '',
              status: 'draft',
              revision: 1,
              sceneCard: {
                goal: '',
                obstacle: '',
                turn: '',
                exitHook: '',
              },
              versions: [],
              updatedAt: '刚刚创建',
            },
          ];

    const initialHumanChars = initialChapters.reduce((sum, ch) => sum + ch.content.replace(/\s+/g, '').length, 0);
    const hasInitialContent = initialChapters.some((ch) => ch.content.trim().length > 0);
    const resolvedNotes =
      input.authorNotes?.trim() ||
      (input.worldBible.trim() && !input.worldBible.includes('故事档案（book.md）') ? input.worldBible.trim() : '');

    const novel: NovelProject = {
      id: `novel-${shortId}-${now.toString(36).slice(-2)}`,
      title: cleanTitle,
      coverUrl: input.coverUrl,
      genre: input.genre.trim() || '悬疑故事',
      mode: input.mode ?? 'original',
      stage: input.stage ?? 'writing',
      pov: input.pov ?? 'third_limited',
      theme: input.theme?.trim() || undefined,
      premise: input.premise?.trim() || undefined,
      subplot: input.subplot?.trim() || undefined,
      styleGuide: input.styleGuide?.trim() || undefined,
      cost: input.cost?.trim() || undefined,
      endingAnchor: input.endingAnchor?.trim() || undefined,
      uniqueDetails: input.uniqueDetails?.map((item) => item.trim()).filter(Boolean) ?? [],
      authorNotes: resolvedNotes || undefined,
      confirmedFacts: [],
      threads: input.threads ?? [],
      coldOpenEnabled: Boolean(input.coldOpenEnabled),
      openingTryDone: input.openingTryDone ?? hasInitialContent,
      workspaceDir: paths.workspaceDir,
      bookMdPath: paths.bookMdPath,
      worldBible: '',
      characters: initialCharacters,
      chapters: initialChapters,
      humanEditedChars: initialHumanChars,
      acceptedAiTakes: input.acceptedAiTakes ?? 0,
      discardedAiTakes: input.discardedAiTakes ?? 0,
      updatedAt: '刚刚创建',
    };
    syncNovelWorldBibleProjection(novel);
    novels.value.unshift(novel);
    createdNovels.value++;
    markEdit(novel.id, undefined, initialChapters[0]?.id);
    return novel;
  };

  /**
   * 更新小说结构化基础信息、自由笔记或人物卡，并自动单向同步 book.md 投影
   */
  const updateNovelInfo = (novelId: string, patch: UpdateNovelInput): void => {
    const novel = getNovelById(novelId);
    if (!novel) return;
    const previousCover = novel.coverUrl;
    if (patch.title !== undefined && patch.title.trim()) novel.title = patch.title.trim();
    if (patch.genre !== undefined && patch.genre.trim()) novel.genre = patch.genre.trim();
    if (patch.stage !== undefined) novel.stage = patch.stage;
    if (patch.pov !== undefined) novel.pov = patch.pov;
    if (patch.theme !== undefined) novel.theme = patch.theme.trim() || undefined;
    if (patch.premise !== undefined) novel.premise = patch.premise.trim() || undefined;
    if (patch.subplot !== undefined) novel.subplot = patch.subplot.trim() || undefined;
    if (patch.styleGuide !== undefined) novel.styleGuide = patch.styleGuide.trim() || undefined;
    if (patch.cost !== undefined) novel.cost = patch.cost.trim() || undefined;
    if (patch.endingAnchor !== undefined) novel.endingAnchor = patch.endingAnchor.trim() || undefined;
    if (patch.authorNotes !== undefined) novel.authorNotes = patch.authorNotes.trim() || undefined;
    if (patch.confirmedFacts !== undefined) novel.confirmedFacts = patch.confirmedFacts;
    if (patch.threads !== undefined) novel.threads = patch.threads;
    if (patch.coldOpenEnabled !== undefined) novel.coldOpenEnabled = patch.coldOpenEnabled;
    if (patch.openingTryDone !== undefined) novel.openingTryDone = patch.openingTryDone;
    if (patch.characters !== undefined) novel.characters = patch.characters;
    if (patch.uniqueDetails !== undefined) novel.uniqueDetails = patch.uniqueDetails;
    if (patch.worldBible !== undefined && patch.authorNotes === undefined) {
      novel.authorNotes = patch.worldBible.trim() || undefined;
    }
    if ('coverUrl' in patch) {
      novel.coverUrl = patch.coverUrl;
      if (previousCover !== patch.coverUrl) releaseDramaCover(previousCover);
    }
    syncNovelWorldBibleProjection(novel);
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
  };

  /**
   * 删除本地原创小说，不影响已生成的有声剧单向快照
   */
  const deleteNovel = (novelId: string): void => {
    const novel = getNovelById(novelId);
    if (!novel) return;
    const coverUrl = novel.coverUrl;
    delete lastEdit[novelId];
    delete lastEditedUnit[novelId];
    novels.value = novels.value.filter((item) => item.id !== novelId);
    releaseDramaCover(coverUrl);
  };

  /**
   * 恢复示例原创小说，供原型空态预览复原
   */
  const restoreSampleNovels = (): void => {
    if (novels.value.length > 0) return;
    novels.value = structuredClone(initialNovels);
  };

  const addNovelChapter = (
    novelId: string,
    title?: string,
    sceneCard?: NovelSceneCard,
    role?: NovelOutlineRole
  ): NovelChapter | undefined => {
    const novel = getNovelById(novelId);
    if (!novel) return undefined;
    const nextIndex = novel.chapters.length + 1;
    const chapter: NovelChapter = {
      id: `ch-${Date.now()}-${nextIndex}`,
      index: nextIndex,
      title: title?.trim() ? stripChapterIndexPrefix(title) : '未命名章节',
      content: '',
      status: 'draft',
      revision: 1,
      role,
      sceneCard: sceneCard ?? {
        goal: '',
        obstacle: '',
        turn: '',
        exitHook: '',
      },
      versions: [],
      updatedAt: '仅大纲',
    };
    novel.chapters.push(chapter);
    markEdit(novel.id, undefined, chapter.id);
    novel.updatedAt = '刚刚更新';
    return chapter;
  };

  /**
   * 删除指定章节并重排线性章节序号（至少保留 1 章，章名与序号解耦自动对齐）
   */
  const deleteNovelChapter = (novelId: string, chapterId: string): boolean => {
    const novel = getNovelById(novelId);
    if (!novel || novel.chapters.length <= 1) return false;
    if (!novel.chapters.some((item) => item.id === chapterId)) return false;
    novel.chapters = novel.chapters.filter((item) => item.id !== chapterId);
    novel.chapters.forEach((chapter, idx) => {
      chapter.index = idx + 1;
    });
    if (lastEditedUnit[novelId] === chapterId) {
      lastEditedUnit[novelId] = novel.chapters[0]?.id ?? '';
    }
    syncNovelWorldBibleProjection(novel);
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
    return true;
  };

  /**
   * 上移或下移指定章节（整条章节记录随位置移动，正文/章纲/版本不丢失）
   */
  const moveNovelChapter = (novelId: string, chapterId: string, direction: 'up' | 'down'): boolean => {
    const novel = getNovelById(novelId);
    if (!novel) return false;
    const currentIndex = novel.chapters.findIndex((item) => item.id === chapterId);
    if (currentIndex < 0) return false;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= novel.chapters.length) return false;
    const [moved] = novel.chapters.splice(currentIndex, 1);
    if (!moved) return false;
    novel.chapters.splice(targetIndex, 0, moved);
    novel.chapters.forEach((chapter, idx) => {
      chapter.index = idx + 1;
    });
    syncNovelWorldBibleProjection(novel);
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
    return true;
  };

  /**
   * 按新的章节 ID 序列重排章节顺序（整条记录移动，保持身份与内容完整）
   */
  const reorderNovelChapters = (novelId: string, orderedIds: readonly string[]): boolean => {
    const novel = getNovelById(novelId);
    if (!novel || orderedIds.length !== novel.chapters.length) return false;
    const map = new Map(novel.chapters.map((chapter) => [chapter.id, chapter]));
    const nextChapters: NovelChapter[] = [];
    for (const id of orderedIds) {
      const found = map.get(id);
      if (!found) return false;
      nextChapters.push(found);
    }
    nextChapters.forEach((chapter, idx) => {
      chapter.index = idx + 1;
    });
    novel.chapters = nextChapters;
    syncNovelWorldBibleProjection(novel);
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
    return true;
  };

  /**
   * 在大纲视图修改章节计划（纯章名 / 4 字段章纲 / 结构标签）：
   * 绝不覆写已有正文；若该章已有正文则标 outlineStale 提醒人工复核。
   */
  const updateNovelChapterOutline = (
    novelId: string,
    chapterId: string,
    patch: Partial<Pick<NovelChapter, 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>>,
    options?: { markStaleIfWritten?: boolean }
  ): void => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter) return;
    if (patch.title !== undefined) {
      chapter.title = stripChapterIndexPrefix(patch.title);
    }
    if (patch.sceneCard !== undefined) {
      chapter.sceneCard = { ...patch.sceneCard };
    }
    if ('role' in patch) chapter.role = patch.role;
    if ('isKeyTurn' in patch) chapter.isKeyTurn = patch.isKeyTurn;
    if ((options?.markStaleIfWritten ?? true) && chapter.content.trim()) {
      chapter.outlineStale = true;
    }
    chapter.updatedAt = chapter.content.trim() ? '大纲已更新' : '仅大纲';
    novel.updatedAt = '刚刚更新';
    markEdit(novelId);
  };

  /**
   * 清除章节的「正文可能与新纲不一致」提示标记
   */
  const clearChapterOutlineStale = (novelId: string, chapterId: string): void => {
    const chapter = getNovelById(novelId)?.chapters.find((item) => item.id === chapterId);
    if (chapter) chapter.outlineStale = false;
  };

  /**
   * 将逐章重整大纲 diff 批量应用到未写空章（已写或定稿章强制跳过，保证零静默覆盖）
   */
  const applyOutlineRealign = (
    novelId: string,
    updates: ReadonlyArray<{ chapterId: string; title: string; sceneCard: NovelSceneCard }>
  ): number => {
    const novel = getNovelById(novelId);
    if (!novel) return 0;
    let applied = 0;
    for (const item of updates) {
      const chapter = novel.chapters.find((ch) => ch.id === item.chapterId);
      if (!chapter || chapter.content.trim() || chapter.status === 'final') continue;
      chapter.title = stripChapterIndexPrefix(item.title);
      chapter.sceneCard = { ...item.sceneCard };
      chapter.updatedAt = '仅大纲';
      applied += 1;
    }
    if (applied > 0) {
      novel.updatedAt = '刚刚更新';
      markEdit(novelId);
    }
    return applied;
  };

  const updateNovelChapter = (
    novelId: string,
    chapterId: string,
    patch: Partial<Pick<NovelChapter, 'title' | 'content' | 'status' | 'sceneCard' | 'role' | 'isKeyTurn'>>,
    options?: { source?: 'human' | 'ai_generate' | 'ai_rewrite'; summary?: string; saveVersion?: boolean }
  ): void => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter) return;
    markEdit(novelId, 'chapters', chapterId);
    const prevLength = chapter.content.replace(/\s+/g, '').length;
    if (patch.title !== undefined) chapter.title = stripChapterIndexPrefix(patch.title);
    if (patch.content !== undefined) {
      chapter.content = patch.content;
      if (patch.content.trim()) {
        novel.openingTryDone = true;
      }
      const nextLength = patch.content.replace(/\s+/g, '').length;
      if ((options?.source ?? 'human') === 'human') {
        novel.humanEditedChars = (novel.humanEditedChars ?? 0) + Math.abs(nextLength - prevLength);
      }
      // 若本章已有确认事实且原句不再出现在最新正文中，将对应事实标记为待核对。
      if (novel.confirmedFacts?.length) {
        let factTouched = false;
        for (const fact of novel.confirmedFacts) {
          if (fact.chapterId === chapterId && fact.excerpt.trim()) {
            const snippet = fact.excerpt.trim().replace(/…$/, '').slice(0, 14);
            const stillPresent = snippet ? patch.content.includes(snippet) : true;
            if (fact.stale !== !stillPresent) {
              fact.stale = !stillPresent;
              factTouched = true;
            }
          }
        }
        if (factTouched) syncNovelWorldBibleProjection(novel);
      }
    }
    if (patch.status !== undefined) chapter.status = patch.status;
    if (patch.sceneCard !== undefined) chapter.sceneCard = patch.sceneCard;
    if ('role' in patch) chapter.role = patch.role;
    if ('isKeyTurn' in patch) chapter.isKeyTurn = patch.isKeyTurn;

    if (options?.saveVersion && chapter.content.trim()) {
      const nextRev = (chapter.revision ?? 1) + 1;
      chapter.revision = nextRev;
      chapter.versions ??= [];
      chapter.versions.unshift({
        id: `ver-${Date.now().toString(36)}-${nextRev}`,
        revision: nextRev,
        source: options.source ?? 'human',
        summary: options.summary ?? '保存版本快照',
        content: chapter.content,
        createdAt: '刚刚',
      });
      if (chapter.versions.length > 20) {
        chapter.versions.length = 20;
      }
    }

    chapter.updatedAt = '刚刚保存';
    novel.updatedAt = '刚刚保存';
  };

  /**
   * 章节定稿并将作者确认的正文事实写入结构化 confirmedFacts[]（同章重复定稿更新原条不重复追加），
   * 允许只定稿正文、不填写事实；同时兼容字符串旧入参。
   */
  const finalizeNovelChapter = (
    novelId: string,
    chapterId: string,
    factInput?: string | { summary: string; excerpt?: string; knowledgeNote?: string }
  ): void => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter) return;
    updateNovelChapter(
      novelId,
      chapterId,
      { status: 'final' },
      { source: 'human', summary: '章节定稿归档', saveVersion: true }
    );
    chapter.finalizedContent = chapter.content;
    chapter.outlineStale = false;
    chapter.script = buildChapterScriptFromProse(chapter, novel);
    chapter.scriptGeneratedFromContent = chapter.content;

    const normalizedFact =
      typeof factInput === 'string'
        ? factInput.trim()
          ? { summary: factInput.trim(), excerpt: '', knowledgeNote: '' }
          : undefined
        : factInput?.summary?.trim()
          ? {
              summary: factInput.summary.trim(),
              excerpt: factInput.excerpt?.trim() ?? '',
              knowledgeNote: factInput.knowledgeNote?.trim() ?? '',
            }
          : undefined;

    if (normalizedFact) {
      novel.confirmedFacts ??= [];
      const existing = novel.confirmedFacts.find((item) => item.chapterId === chapterId);
      const nextFact: NovelConfirmedFact = {
        id: existing?.id ?? `fact-${Date.now().toString(36)}`,
        chapterId,
        chapterRevision: chapter.revision ?? 1,
        excerpt: normalizedFact.excerpt,
        summary: normalizedFact.summary,
        knowledgeNote: normalizedFact.knowledgeNote || undefined,
        stale: false,
        updatedAt: '刚刚定稿',
      };
      if (existing) {
        Object.assign(existing, nextFact);
      } else {
        novel.confirmedFacts.push(nextFact);
      }
    }
    syncNovelWorldBibleProjection(novel);
  };

  /**
   * 将章节正文回退到指定历史版本快照，原当前内容也会安全保留为新版本记录
   */
  const restoreChapterVersion = (novelId: string, chapterId: string, versionId: string): boolean => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    const target = chapter?.versions?.find((item) => item.id === versionId);
    if (!novel || !chapter || !target) return false;
    updateNovelChapter(
      novelId,
      chapterId,
      { content: target.content },
      { source: 'human', summary: `回退至 v${target.revision}`, saveVersion: true }
    );
    return true;
  };

  /**
   * 基于当前原文重新生成单集有声剧剧本（用于左侧「重写剧本」或正文改动后再次定稿）
   */
  const regenerateChapterScript = (novelId: string, chapterId: string): NovelChapterScript | undefined => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter || !chapter.content.trim()) return undefined;
    const nextScript = buildChapterScriptFromProse(chapter, novel);
    chapter.script = nextScript;
    chapter.scriptGeneratedFromContent = chapter.content;
    chapter.updatedAt = '刚刚更新剧本';
    novel.updatedAt = '刚刚更新';
    markEdit(novelId, 'chapters', chapterId);
    return nextScript;
  };

  /**
   * 仅更新单集有声剧剧本（严格作用域隔离：绝不改动章节原文 content）
   */
  const updateChapterScript = (novelId: string, chapterId: string, nextScript: NovelChapterScript): void => {
    const novel = getNovelById(novelId);
    const chapter = novel?.chapters.find((item) => item.id === chapterId);
    if (!novel || !chapter) return;
    chapter.script = { ...nextScript, updatedAt: '刚刚调整' };
    chapter.updatedAt = '刚刚调整剧本';
    novel.updatedAt = '刚刚更新';
    markEdit(novelId, 'chapters', chapterId);
  };

  /**
   * 累加 AI 草稿采纳与放弃统计，供创作记录摘要展示
   */
  const recordNovelAiDecision = (novelId: string, decision: 'accepted' | 'discarded'): void => {
    const novel = getNovelById(novelId);
    if (!novel) return;
    if (decision === 'accepted') {
      novel.acceptedAiTakes = (novel.acceptedAiTakes ?? 0) + 1;
    } else {
      novel.discardedAiTakes = (novel.discardedAiTakes ?? 0) + 1;
    }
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
      description: input.description?.trim() ?? '',
      sourceType: linkedNovel ? 'novel' : 'manual',
      linkedNovelId: linkedNovel?.id,
      enableWebResearch: linkedNovel ? false : input.enableWebResearch,
      workspaceDir: paths.workspaceDir,
      bibleMdPath: paths.bibleMdPath,
      worldBible: input.worldBible,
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
    episode.sourceChapterTitle = formatChapterHeading(chapter.index, chapter.title);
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

  const updateDramaInfo = (
    id: string,
    patch: Partial<Pick<DramaProject, 'title' | 'author' | 'description' | 'coverUrl'>>
  ): void => {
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
    settingsTab,
    workspaceRoot,
    voiceActors,
    novels,
    dramas,
    saveStatus,
    novelSaveStatus,
    novelSaveError,
    retrySaveNovels,
    recentEpisodes,
    createdNovels,
    createdDramas,
    lastEdit,
    lastEditedUnit,
    activity,
    toggleSidebar,
    openSettings,
    closeSettings,
    setWorkspaceRoot,
    buildDramaPaths,
    buildNovelPaths,
    buildVoicePaths,
    getDramasLinkedToNovel,
    getVoiceActorById,
    getVoiceBindings,
    createClonedVoice,
    updateClonedVoice,
    activateClonedVoice,
    recloneVoice,
    deleteClonedVoice,
    restoreSampleClonedVoices,
    createDesignedVoice,
    updateDesignedVoice,
    redesignVoice,
    deleteDesignedVoice,
    restoreSampleDesignedVoices,
    bindNovelCharacterVoice,
    getNovelById,
    getDramaById,
    getEpisodeById,
    createNovel,
    updateNovelInfo,
    deleteNovel,
    restoreSampleNovels,
    addNovelChapter,
    deleteNovelChapter,
    moveNovelChapter,
    reorderNovelChapters,
    updateNovelChapterOutline,
    clearChapterOutlineStale,
    applyOutlineRealign,
    updateNovelChapter,
    finalizeNovelChapter,
    restoreChapterVersion,
    regenerateChapterScript,
    updateChapterScript,
    recordNovelAiDecision,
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
