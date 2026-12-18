/**
 * 小说来源，original 为原创，remix 为同人改编
 */
export type NovelMode = 'original' | 'remix';

/**
 * 小说人物档案，供创建有声剧时复制角色设定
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
   * 角色性格与演绎提示
   */
  persona: string;
  /**
   * 与其他角色的关系
   */
  relations: string;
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
   * 从一开始的排列序号
   */
  index: number;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 可展示的正文内容
   */
  content: string;
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
}

/**
 * 小说项目及其人物、世界观和有序章节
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
   * 供后续写作与拆解参考的世界观设定
   */
  worldBible: string;
  /**
   * 当前作品可用的角色列表
   */
  characters: NovelCharacter[];
  /**
   * 按阅读顺序排列的章节
   */
  chapters: NovelChapter[];
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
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
 * 配音选择器共用的预置声线和克隆声线摘要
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
   * 声线来源，preset 为预置，clone 为本地克隆
   */
  source: 'preset' | 'clone';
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
