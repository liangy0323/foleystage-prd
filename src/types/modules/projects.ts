/**
 * 小说来源，V1 仅开放 original 原创，预留扩展联合类型
 */
export type NovelMode = 'original' | 'remix';

/**
 * 小说叙事视角，third_limited 为第三人称有限视角，first 为第一人称
 */
export type NovelPov = 'third_limited' | 'first';

/**
 * 章节在 6–8 章故事脊柱中的可选结构定位标签（仅建议，不强制四幕）
 */
export type NovelOutlineRole = 'setup' | 'escalate' | 'twist' | 'climax' | 'resolve';

/**
 * 精简 4 字段章节章纲卡（V1 一章一卡，兼作写作台顶部折叠提示与大纲透镜主数据）
 */
export interface NovelSceneCard {
  /**
   * 视角人物本章当场可判定的具体目标
   */
  goal: string;
  /**
   * 阻止目标的具体人、物或规则阻力
   */
  obstacle: string;
  /**
   * 本章的意外、信息暴露、局势变化或关键决定（大纲总览主文案）
   */
  turn: string;
  /**
   * 离场或章末具体钩子
   */
  exitHook: string;
}

/**
 * 作者确认入档的结构化已定事实（以正文原句为依据，不拿未写计划充数）
 */
export interface NovelConfirmedFact {
  /**
   * 事实唯一标识
   */
  id: string;
  /**
   * 关联章节稳定标识
   */
  chapterId: string;
  /**
   * 确认时对应的章节修订号
   */
  chapterRevision: number;
  /**
   * 支撑该事实的正文原句摘录
   */
  excerpt: string;
  /**
   * 一句话已定事实摘要
   */
  summary: string;
  /**
   * 人物认知边界括注（例如：仅姐姐与弟弟知道；差役以为是死人）
   */
  knowledgeNote?: string;
  /**
   * 若该章后续正文变更导致原句失效，标为待核对
   */
  stale?: boolean;
  /**
   * 更新时间文案
   */
  updatedAt: string;
}

/**
 * 核心伏笔埋设与预计回收关联（大纲层轻量线索）
 */
export interface NovelThreadLink {
  /**
   * 伏笔唯一标识
   */
  id: string;
  /**
   * 伏笔简述
   */
  label: string;
  /**
   * 埋设所在章节标识
   */
  setupChapterId: string;
  /**
   * 预计或实际回收章节标识
   */
  payoffChapterId?: string;
  /**
   * 是否已在正文中回收
   */
  resolved?: boolean;
}

/**
 * 章节正文历史版本快照，用于回退对比与导出创作记录摘要
 */
export interface NovelChapterVersion {
  /**
   * 版本唯一标识
   */
  id: string;
  /**
   * 递增修订号
   */
  revision: number;
  /**
   * 本次变更来源
   */
  source: 'human' | 'ai_generate' | 'ai_rewrite';
  /**
   * 本次变更简述
   */
  summary: string;
  /**
   * 完整正文快照
   */
  content: string;
  /**
   * 保存时间文案
   */
  createdAt: string;
}

/**
 * 小说人物档案，供写作约束与创建有声剧时直接继承
 */
export interface NovelCharacter {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 用于辨认归属的颜色
   */
  color: string;
  /**
   * 角色性格、核心欲望与弱点提示
   */
  persona: string;
  /**
   * 说话风格、口癖或声线区分特征
   */
  voiceHabits?: string;
  /**
   * 与其他角色的关系
   */
  relations: string;
  /**
   * 预绑定的专属或系统音色标识（新建有声剧关联小说时自动继承）
   */
  voiceId?: string;
  /**
   * 预绑定音色的展示名称快照
   */
  voiceLabel?: string;
}

/**
 * MiniMax Speech 2.8 实测验证的 9 个合法情绪枚举（不含 whisper）
 */
export type MiniMaxScriptEmotion =
  | 'calm'
  | 'happy'
  | 'sad'
  | 'angry'
  | 'fearful'
  | 'disgusted'
  | 'surprised'
  | 'fluent'
  | 'neutral';

/**
 * 单集有声剧表演剧本中的单条演播 Cue（定稿后自动生成，供「原文 / 剧本」双 Tab 共创）
 */
export interface NovelChapterScriptCue {
  /**
   * Cue 稳定标识
   */
  id: string;
  /**
   * 说话人展示名（如「旁白」「沈青梧」「陆昭」）
   */
  speakerName: string;
  /**
   * 关联小说角色标识（旁白或未登记角色可为空）
   */
  characterId?: string;
  /**
   * 演播台词正文（可含 MiniMax 行内语气词与 <#0.4#> 停顿标记）
   */
  text: string;
  /**
   * 表演情绪（限定 MiniMax Speech 2.8 合法 9 枚举）
   */
  emotion: MiniMaxScriptEmotion;
  /**
   * 表演与音色力度微调提示（例如：语速放缓、发声压低、保持 pitch=0）
   */
  deliveryNote?: string;
  /**
   * 此刻背景音乐氛围（例如：暗夜孤庙古琴低音 · -22dB）
   */
  bgmMood?: string;
  /**
   * 该句踩点音效提示（例如：檐角滴水声、刀鞘出鞘三寸轻响）
   */
  sfxCue?: string;
  /**
   * 可选空间音效（MiniMax 4 种原生空间特效之一）
   */
  soundEffect?: 'spacious_echo' | 'auditorium_echo' | 'lofi_telephone' | 'robotic';
}

/**
 * 单集章节定稿后生成的结构化有声剧剧本（严格派生自原文，聊剧本不可反向改原文）
 */
export interface NovelChapterScript {
  /**
   * 生成或修订时间文案
   */
  updatedAt: string;
  /**
   * 全集整体配乐基调说明
   */
  overallBgm: string;
  /**
   * 遵循的本地语音剧本规范版本标识
   */
  specVersion: string;
  /**
   * 按演播顺序排列的台词 Cue 清单
   */
  cues: NovelChapterScriptCue[];
}

/**
 * 可编辑的小说章节，与已导入的有声剧快照相互独立
 */
export interface NovelChapter {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 从一开始的排列序号（仅由数组位置决定，UI 渲染时拼装「第 N 章」）
   */
  index: number;
  /**
   * 纯章名（不含「第 N 章」前缀，增删调序时序号自动跟随重算）
   */
  title: string;
  /**
   * 可展示的正文内容
   */
  content: string;
  /**
   * 章节当前完成态，draft 为草稿，final 为已定稿
   */
  status?: 'draft' | 'final';
  /**
   * 章节修订号，供建剧单向快照与版本回退追踪
   */
  revision?: number;
  /**
   * 定稿当时的正文内容指纹，用于检测「定稿后有修改」
   */
  finalizedContent?: string;
  /**
   * 在故事脊柱中的可选结构定位标签
   */
  role?: NovelOutlineRole;
  /**
   * 是否标记为全书核心反转章
   */
  isKeyTurn?: boolean;
  /**
   * 修改已有正文章节的大纲后标为 true，提示正文仍按旧纲、可复核或重写
   */
  outlineStale?: boolean;
  /**
   * 本章精简 4 字段章纲卡
   */
  sceneCard?: NovelSceneCard;
  /**
   * 历史版本快照列表（按新到旧排列）
   */
  versions?: NovelChapterVersion[];
  /**
   * 章节定稿后自动生成的结构化有声剧剧本
   */
  script?: NovelChapterScript;
  /**
   * 生成当前剧本时所对应的原文内容指纹，用于判断原文变更后需二次确认重生成剧本
   */
  scriptGeneratedFromContent?: string;
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
}

/**
 * 小说项目及其单一真源结构化档案、自由笔记与纯线性章节
 */
export interface NovelProject {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 封面地址，缺省时使用内置图像
   */
  coverUrl?: string;
  /**
   * 题材分类
   */
  genre: string;
  /**
   * 创建作品时选用的模式
   */
  mode: NovelMode;
  /**
   * 叙事视角
   */
  pov?: NovelPov;
  /**
   * 作品当前所处阶段：ideating 为构思中草稿，writing 为正式书架作品（缺省按 writing 处理）
   */
  stage?: 'ideating' | 'writing';
  /**
   * 1. 核心立意（一句话核心表达，避免写成流水账）
   */
  theme?: string;
  /**
   * 2. 故事主线（主角核心目标、最大阻碍与阶段推进）
   */
  premise?: string;
  /**
   * 3. 故事暗线（表面事件背后的真相、隐藏动机或双线交汇点）
   */
  subplot?: string;
  /**
   * 9. 文风设计（基调、句式长短、描写密度、禁忌词）
   */
  styleGuide?: string;
  /**
   * 主角核心代价（回答「她会失去什么」，与暂定结局分离）
   */
  cost?: string;
  /**
   * 暂定结局（回答「故事最终落在哪」，转有声剧时默认不发送防剧透）
   */
  endingAnchor?: string;
  /**
   * 作者提供的独有生活或行业细节素材
   */
  uniqueDetails?: string[];
  /**
   * 作者自由手写的世界观与创作笔记（book.md 中可自由编辑的唯一区域）
   */
  authorNotes?: string;
  /**
   * 经作者确认入档的结构化已定事实列表（附正文原句依据与人物认知括注）
   */
  confirmedFacts?: NovelConfirmedFact[];
  /**
   * 核心伏笔埋设与回收关联
   */
  threads?: NovelThreadLink[];
  /**
   * 是否开启倒叙冷开场（高潮截句置顶首章）
   */
  coldOpenEnabled?: boolean;
  /**
   * 首章空态破冰试写是否已完成或已跳过（刷新后不再重复弹出）
   */
  openingTryDone?: boolean;
  /**
   * 本地工程目录展示路径
   */
  workspaceDir?: string;
  /**
   * book.md 档案展示路径
   */
  bookMdPath?: string;
  /**
   * 由结构化字段 + 自由笔记单向投影生成的可读 book.md 档案
   */
  worldBible: string;
  /**
   * 当前作品可用的角色列表
   */
  characters: NovelCharacter[];
  /**
   * 按阅读顺序排列的纯线性章节（大纲与正文共用此唯一真源）
   */
  chapters: NovelChapter[];
  /**
   * 创作记录统计：作者人工改写或手写估算字数
   */
  humanEditedChars?: number;
  /**
   * 创作记录统计：已采纳的 AI 草稿次数
   */
  acceptedAiTakes?: number;
  /**
   * 创作记录统计：主动放弃或换版的 AI 草稿次数
   */
  discardedAiTakes?: number;
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
}

/**
 * 建书时传入的章节骨架输入项
 */
export interface CreateNovelChapterInput {
  /**
   * 稳定标识（若开书阶段已分配则沿用）
   */
  id?: string;
  /**
   * 纯章名
   */
  title: string;
  /**
   * 初始正文（可为空字符串表示仅规划大纲）
   */
  content: string;
  /**
   * 初始完成态
   */
  status?: 'draft' | 'final';
  /**
   * 可选结构定位标签
   */
  role?: NovelOutlineRole;
  /**
   * 是否核心反转章
   */
  isKeyTurn?: boolean;
  /**
   * 4 字段章纲卡
   */
  sceneCard?: NovelSceneCard;
}

/**
 * 新建原创小说提交参数（同时向后兼容极简入参）
 */
export interface CreateNovelInput {
  /**
   * 作品书名
   */
  title: string;
  /**
   * 题材分类
   */
  genre: string;
  /**
   * 创建模式，默认 original
   */
  mode?: NovelMode;
  /**
   * 叙事视角
   */
  pov?: NovelPov;
  /**
   * 作品当前阶段（默认 writing，设为 ideating 可作为构思中草稿暂存）
   */
  stage?: 'ideating' | 'writing';
  /**
   * 1. 核心立意
   */
  theme?: string;
  /**
   * 2. 故事主线
   */
  premise?: string;
  /**
   * 3. 故事暗线
   */
  subplot?: string;
  /**
   * 9. 文风设计
   */
  styleGuide?: string;
  /**
   * 主角核心代价
   */
  cost?: string;
  /**
   * 暂定结局
   */
  endingAnchor?: string;
  /**
   * 作者提供的独有细节素材
   */
  uniqueDetails?: string[];
  /**
   * 作者自由设定与创作笔记
   */
  authorNotes?: string;
  /**
   * 初始核心伏笔链接
   */
  threads?: NovelThreadLink[];
  /**
   * 是否启用倒叙冷开场
   */
  coldOpenEnabled?: boolean;
  /**
   * 是否跳过第 1 章空态试写卡（如粘贴现稿导入时设为 true）
   */
  openingTryDone?: boolean;
  /**
   * 封面地址
   */
  coverUrl?: string;
  /**
   * 兼容旧入参的 book.md 文本（若未传 authorNotes 且非空则自动保留）
   */
  worldBible: string;
  /**
   * 初始核心人物卡
   */
  characters?: NovelCharacter[];
  /**
   * 初始章节列表（含纯规划大纲或已导入首章）
   */
  chapters?: CreateNovelChapterInput[];
  /**
   * 初始人类改写与选择留痕次数
   */
  acceptedAiTakes?: number;
  /**
   * 初始放弃草稿次数
   */
  discardedAiTakes?: number;
}

/**
 * 更新小说结构化基础资料与自由笔记参数
 */
export interface UpdateNovelInput {
  /**
   * 新书名
   */
  title?: string;
  /**
   * 新题材
   */
  genre?: string;
  /**
   * 新视角
   */
  pov?: NovelPov;
  /**
   * 新封面，传 undefined 恢复默认头像
   */
  coverUrl?: string;
  /**
   * 更新后的阶段
   */
  stage?: 'ideating' | 'writing';
  /**
   * 更新后的立意
   */
  theme?: string;
  /**
   * 更新后的故事主线
   */
  premise?: string;
  /**
   * 更新后的暗线
   */
  subplot?: string;
  /**
   * 更新后的文风设计
   */
  styleGuide?: string;
  /**
   * 更新后的主角核心代价
   */
  cost?: string;
  /**
   * 更新后的暂定结局
   */
  endingAnchor?: string;
  /**
   * 更新后的作者自由设定与笔记
   */
  authorNotes?: string;
  /**
   * 更新后的结构化已定事实
   */
  confirmedFacts?: NovelConfirmedFact[];
  /**
   * 更新后的伏笔线索
   */
  threads?: NovelThreadLink[];
  /**
   * 更新后的倒叙冷开场开关
   */
  coldOpenEnabled?: boolean;
  /**
   * 标记首章空态试写是否已处理
   */
  openingTryDone?: boolean;
  /**
   * 兼容直接写入自由笔记（优先使用 authorNotes）
   */
  worldBible?: string;
  /**
   * 更新后的核心人物卡
   */
  characters?: NovelCharacter[];
  /**
   * 更新后的独有素材清单
   */
  uniqueDetails?: string[];
}

/**
 * 剧目来源，manual 使用自带文案，novel 从本地小说取稿
 */
export type DramaSource = 'manual' | 'novel';

/**
 * 戏份分工，narrator 为旁白，lead 为主角，supporting 为配角
 */
export type DramaRole = 'narrator' | 'lead' | 'supporting';

/**
 * 声线筛选条件，male 为男声，female 为女声，neutral 为中性
 */
export type CharacterGender = 'male' | 'female' | 'neutral';

/**
 * 声音年龄段，youth 为少年，young 为青年，middle 为中年，elder 为老年
 */
export type CharacterAgeGroup = 'youth' | 'young' | 'middle' | 'elder';

/**
 * MiniMax 声音克隆支持的语音合成模型档位，hd 偏演播质感，turbo 偏速度与性价比
 */
export type MiniMaxSpeechModel = 'speech-2.8-hd' | 'speech-2.8-turbo';

/**
 * 克隆音色在 MiniMax 云端的留存状态，draft_trial 为 7 天临时试听，activated 为首次正式配音后长期保留，expired 为超时清理但本地留存原音
 */
export type VoiceCloneActivationStatus = 'draft_trial' | 'activated' | 'expired';

/**
 * 个人克隆音色的本地干声、MiniMax 复刻参数与云端留存状态元数据
 */
export interface VoiceCloneProfile {
  /**
   * 对应 MiniMax 开放平台的唯一 voice_id
   */
  remoteVoiceId: string;
  /**
   * 复刻与合成使用的 MiniMax 模型档位
   */
  model: MiniMaxSpeechModel;
  /**
   * 云端留存状态
   */
  activationStatus: VoiceCloneActivationStatus;
  /**
   * 7 天临时试听过期时间戳（毫秒），转为长期保留后为空
   */
  expiresAtMs?: number;
  /**
   * 上传的原始参考干声文件名
   */
  sourceAudioName: string;
  /**
   * 原始参考干声在本地工作目录的展示路径
   */
  sourceAudioPath: string;
  /**
   * 原始参考干声时长（秒）
   */
  sourceDurationSec: number;
  /**
   * 原始参考干声文件体积（字节）
   */
  sourceSizeBytes: number;
  /**
   * 试听预览文本
   */
  previewText: string;
  /**
   * 试听音频时长（秒）
   */
  previewDurationSec: number;
  /**
   * 本地试听或参考音频的临时播放地址
   */
  previewAudioUrl?: string;
  /**
   * 是否开启智能降噪（need_noise_reduction）
   */
  needNoiseReduction: boolean;
  /**
   * 是否开启音量归一化（need_volume_normalization）
   */
  needVolumeNormalization: boolean;
  /**
   * 是否写入 AIGC 合规标识（aigc_watermark）
   */
  aigcWatermark: boolean;
  /**
   * 可选增强示例音频文件名（clone_prompt.prompt_audio）
   */
  promptAudioName?: string;
  /**
   * 可选增强示例音频对应逐字稿（clone_prompt.prompt_text）
   */
  promptText?: string;
  /**
   * 自定义头像地址，缺省时按标识映射内置水彩头像
   */
  coverUrl?: string;
  /**
   * 最近更新时间文案
   */
  updatedAt: string;
}

/**
 * 文生音色设计（MiniMax POST /v1/voice_design）产物的本地元数据与 7 天留存状态
 */
export interface VoiceDesignProfile {
  /**
   * 对应 MiniMax 开放平台的唯一 voice_id（如 ttv-voice-... 或自定义标识）
   */
  remoteVoiceId: string;
  /**
   * 正向声学人设描述 Prompt（本地永久保留，过期后可一键原 Prompt 重建）
   */
  prompt: string;
  /**
   * 试镜台词文本（上限 500 字符，用于生成 trial_audio）
   */
  previewText: string;
  /**
   * 试听音频时长（秒）
   */
  previewDurationSec: number;
  /**
   * 试听音频地址（直接播放接口返回的 trial_audio，不误调 t2a_v2）
   */
  previewAudioUrl?: string;
  /**
   * 是否开启 AIGC 隐性水印（aigc_watermark）
   */
  aigcWatermark: boolean;
  /**
   * 云端留存状态：draft_trial 7 天临时试听，activated 首次正式合成后长期保留，expired 已过期
   */
  activationStatus: VoiceCloneActivationStatus;
  /**
   * 7 天临时试听过期时间戳（毫秒），转为长期保留后为空
   */
  expiresAtMs?: number;
  /**
   * 若在小说阶段或详情页创建，记录关联的小说与角色信息
   */
  linkedNovelId?: string;
  /**
   * 关联小说书名快照
   */
  linkedNovelTitle?: string;
  /**
   * 关联小说角色标识
   */
  linkedCharacterId?: string;
  /**
   * 关联小说角色名称快照
   */
  linkedCharacterName?: string;
  /**
   * 自定义头像地址
   */
  coverUrl?: string;
  /**
   * 最近更新时间文案
   */
  updatedAt: string;
}

/**
 * 配音选择器共用的文生设计音色、MiniMax 内置系统音色与个人克隆音色摘要
 */
export interface VoiceActorOption {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 合成声线的引擎名称
   */
  provider: string;
  /**
   * 角色或声线的性别分类
   */
  gender: CharacterGender;
  /**
   * 匹配配音时使用的年龄段
   */
  ageGroup: CharacterAgeGroup;
  /**
   * 音色风格和适合的使用场景
   */
  style: string;
  /**
   * 声线来源：design 为我的设计音色，preset 为 MiniMax 内置系统音色，clone 为参考干声克隆
   */
  source: 'design' | 'preset' | 'clone';
  /**
   * 语种分类（用于「内置声音」默认优先展示中文自然演播声线）
   */
  language?: 'zh' | 'en';
  /**
   * 演播定位（natural 为自然演播声线，broadcast 为传统播报腔）
   */
  voiceCategory?: 'natural' | 'broadcast';
  /**
   * MiniMax 内置系统音色对应的远端 voice_id（来自 /v1/get_voice）
   */
  remoteVoiceId?: string;
  /**
   * 文生音色设计专属元数据（source === 'design'）
   */
  designMeta?: VoiceDesignProfile;
  /**
   * 个人克隆音色专属元数据（source === 'clone'）
   */
  cloneMeta?: VoiceCloneProfile;
}

/**
 * 新建文生音色设计表单提交载荷（严格对齐 MiniMax POST /v1/voice_design）
 */
export interface CreateDesignedVoiceInput {
  /**
   * 音色展示名称（仅本地入库）
   */
  label: string;
  /**
   * 正向声学人设描述（对应 API 参数 prompt）
   */
  prompt: string;
  /**
   * 试镜台词文本（对应 API 参数 preview_text，上限 500 字符）
   */
  previewText: string;
  /**
   * 可选自定义 voice_id（留空时由 MiniMax 自动生成 ttv-voice-...）
   */
  customVoiceId?: string;
  /**
   * 是否写入 AIGC 隐性水印（aigc_watermark，默认 false）
   */
  aigcWatermark?: boolean;
  /**
   * 声线性别（本地分类标签）
   */
  gender: CharacterGender;
  /**
   * 声线年龄段（本地分类标签）
   */
  ageGroup: CharacterAgeGroup;
  /**
   * 试听时长（秒）
   */
  previewDurationSec?: number;
  /**
   * 可选关联的小说与角色（建书阶段或小说详情页创建时自动回填并建立绑定）
   */
  linkedNovelId?: string;
  /**
   * 关联小说书名
   */
  linkedNovelTitle?: string;
  /**
   * 关联小说角色标识
   */
  linkedCharacterId?: string;
  /**
   * 关联小说角色名
   */
  linkedCharacterName?: string;
}

/**
 * 编辑已设计的音色档案可更新字段
 */
export interface UpdateDesignedVoiceInput {
  /**
   * 更新后的音色名称
   */
  label?: string;
  /**
   * 更新后的性别
   */
  gender?: CharacterGender;
  /**
   * 更新后的年龄段
   */
  ageGroup?: CharacterAgeGroup;
  /**
   * 更新后的风格摘要
   */
  style?: string;
  /**
   * 更新后的声学人设 Prompt
   */
  prompt?: string;
  /**
   * 更新后的头像
   */
  coverUrl?: string;
}

/**
 * 某个个人音色在本地剧目或小说中的角色绑定引用
 */
export interface VoiceBindingRef {
  /**
   * 引用方类型（默认 drama，向下兼容）
   */
  targetType?: 'drama' | 'novel';
  /**
   * 引用该音色的剧目或小说标识
   */
  dramaId: string;
  /**
   * 引用该音色的剧目或小说名称
   */
  dramaTitle: string;
  /**
   * 角色标识
   */
  characterId: string;
  /**
   * 角色名称
   */
  characterName: string;
}

/**
 * 新建个人克隆音色表单提交载荷
 */
export interface CreateClonedVoiceInput {
  /**
   * 音色展示名称
   */
  label: string;
  /**
   * 声线性别
   */
  gender: CharacterGender;
  /**
   * 声线年龄段
   */
  ageGroup: CharacterAgeGroup;
  /**
   * 音色气质与适用角色描述
   */
  style: string;
  /**
   * 自动生成的 MiniMax 云端 voice_id
   */
  remoteVoiceId: string;
  /**
   * 合成模型档位
   */
  model: MiniMaxSpeechModel;
  /**
   * 入库时的留存状态，新建复刻默认为 draft_trial（7 天临时音色，首次正式合成后自动长期保留）
   */
  activationStatus?: Exclude<VoiceCloneActivationStatus, 'expired'>;
  /**
   * 参考干声文件名
   */
  sourceAudioName: string;
  /**
   * 参考干声时长（秒）
   */
  sourceDurationSec: number;
  /**
   * 参考干声体积（字节）
   */
  sourceSizeBytes: number;
  /**
   * 复刻试听文本
   */
  previewText: string;
  /**
   * 试听音频时长（秒）
   */
  previewDurationSec: number;
  /**
   * 浏览器会话内的本地音频播放地址
   */
  previewAudioUrl?: string;
  /**
   * 是否开启智能降噪
   */
  needNoiseReduction: boolean;
  /**
   * 是否开启音量归一化
   */
  needVolumeNormalization: boolean;
  /**
   * 是否开启 AIGC 合规水印
   */
  aigcWatermark: boolean;
  /**
   * 可选增强示例音频文件名
   */
  promptAudioName?: string;
  /**
   * 可选增强示例音频逐字稿
   */
  promptText?: string;
}

/**
 * 编辑个人克隆音色档案的可更新字段
 */
export interface UpdateClonedVoiceInput {
  /**
   * 更新后的音色名称
   */
  label?: string;
  /**
   * 更新后的声线性别
   */
  gender?: CharacterGender;
  /**
   * 更新后的年龄段
   */
  ageGroup?: CharacterAgeGroup;
  /**
   * 更新后的风格描述
   */
  style?: string;
  /**
   * 更新后的头像封面地址，传 undefined 恢复内置头像
   */
  coverUrl?: string;
}

/**
 * 剧目内的角色及其当前声音绑定
 */
export interface DramaCharacter {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 角色在剧中的戏份分类
   */
  roleType: DramaRole;
  /**
   * 角色或声线的性别分类
   */
  gender: CharacterGender;
  /**
   * 匹配配音时使用的年龄段
   */
  ageGroup: CharacterAgeGroup;
  /**
   * 用于辨认归属的颜色
   */
  color: string;
  /**
   * 角色性格与演绎提示
   */
  persona: string;
  /**
   * 与其他角色的关系
   */
  relations: string;
  /**
   * 绑定声线的标识，空字符串表示未绑定
   */
  voiceId: string;
  /**
   * 当前配音所用的语音合成引擎
   */
  ttsEngine: string;
  /**
   * 当前声线在界面上的名称
   */
  voiceLabel: string;
}

/**
 * 尚未提交的角色设置，确认后再解析声线信息
 */
export interface DramaCharacterDraft {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 角色在剧中的戏份分类
   */
  roleType: DramaRole;
  /**
   * 角色或声线的性别分类
   */
  gender: CharacterGender;
  /**
   * 匹配配音时使用的年龄段
   */
  ageGroup: CharacterAgeGroup;
  /**
   * 用于辨认归属的颜色
   */
  color: string;
  /**
   * 角色性格与演绎提示
   */
  persona: string;
  /**
   * 绑定声线的标识，空字符串表示未绑定
   */
  voiceId: string;
}

/**
 * 供剧目列表和导航读取的单集制作摘要
 */
export interface DramaEpisode {
  /**
   * 上次在制作页选中的台词，重新进入时恢复定位。
   */
  lastLineId?: string;
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 所属剧目标识
   */
  dramaId: string;
  /**
   * 从一开始的排列序号
   */
  index: number;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 最初导入的章节标识，用于主动重拉
   */
  sourceChapterId?: string;
  /**
   * 导入时的章节标题快照
   */
  sourceChapterTitle?: string;
  /**
   * 单集拆解所用的独立原文副本
   */
  sourceText: string;
  /**
   * 展示用的时长文本
   */
  durationText: string;
  /**
   * 当前画本台词总数
   */
  lineCount: number;
  /**
   * 等待核对归属的台词数
   */
  flaggedCount: number;
  /**
   * 合成费用的估算文案
   */
  estimatedCost: string;
  /**
   * draft 待拆解，reviewing 待核对，ready 可交付
   */
  status: 'draft' | 'reviewing' | 'ready';
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
}

/**
 * 本地剧目档案，包含独立的角色与章节快照
 */
export interface DramaProject {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 原作作者
   */
  author: string;
  /**
   * 封面地址，缺省时使用内置图像
   */
  coverUrl?: string;
  /**
   * 补充说明文字
   */
  description: string;
  /**
   * 剧目的文案来源
   */
  sourceType: DramaSource;
  /**
   * 关联小说标识，自带文案时可为空
   */
  linkedNovelId?: string;
  /**
   * 是否启用创作背景检索
   */
  enableWebResearch: boolean;
  /**
   * 当前工程使用的本地工作目录
   */
  workspaceDir: string;
  /**
   * 归档作品设定的文档路径
   */
  bibleMdPath: string;
  /**
   * 供后续写作与拆解参考的世界观设定
   */
  worldBible: string;
  /**
   * 当前作品可用的角色列表
   */
  characters: DramaCharacter[];
  /**
   * 按制作顺序排列的单集
   */
  episodes: DramaEpisode[];
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
}

/**
 * 新建剧目只接收向导可编辑的字段，目录、编号和单集由仓库生成。
 */
export interface CreateDramaInput extends Pick<
  DramaProject,
  'title' | 'author' | 'worldBible' | 'linkedNovelId' | 'coverUrl'
> {
  /**
   * 独立建剧时是否从检索结果初始化作品档案
   */
  enableWebResearch: boolean;
  /**
   * 可选的剧目简介，独立于导演档案维护
   */
  description?: string;
  /**
   * 保存时按当前顺序建立角色并保留所选声线
   */
  characters: readonly DramaCharacterDraft[];
}
