import type {
  NovelChapter,
  NovelCharacter,
  NovelPov,
  NovelOutlineRole,
  NovelSceneCard,
  NovelThreadLink,
} from './projects';

/**
 * 共享可编辑分章大纲板的数据项，同时兼容开书草稿章与已落库章节
 */
export type OutlineBoardChapter = Pick<
  NovelChapter,
  | 'id'
  | 'index'
  | 'title'
  | 'content'
  | 'status'
  | 'finalizedContent'
  | 'role'
  | 'isKeyTurn'
  | 'outlineStale'
  | 'sceneCard'
>;

/**
 * 单条本地确定性体检告警条目
 */
export interface NovelLintIssue {
  /**
   * 稳定定位标识
   */
  id: string;
  /**
   * 归属治理层级：cliche 套话预算，audio 为耳朵写作，narration 叙述解释句
   */
  category: 'cliche' | 'audio' | 'narration';
  /**
   * 严重级别，warning 标黄建议处理，info 轻提示
   */
  severity: 'warning' | 'info';
  /**
   * 简明问题标题
   */
  title: string;
  /**
   * 具体修改建议
   */
  suggestion: string;
  /**
   * 命中的原文片段（供定位与高亮）
   */
  excerpt: string;
  /**
   * 所在段落序号（从 1 开始）
   */
  paragraphIndex: number;
  /**
   * 可一键应用的局部替换句（若适用）
   */
  replacement?: string;
}

/**
 * 章节确定性本地体检报告（零模型调用成本）
 */
export interface NovelChapterLintReport {
  /**
   * 本章有效字数（去除空白）
   */
  wordCount: number;
  /**
   * 对白占比（0–100）
   */
  dialogueRatio: number;
  /**
   * 每千字高频套话命中率
   */
  clichePerThousand: number;
  /**
   * 是否检测到可听环境声或动作声景
   */
  hasSoundCue: boolean;
  /**
   * 独有素材已命中条数
   */
  uniqueDetailsUsed: number;
  /**
   * 独有素材总条数
   */
  uniqueDetailsTotal: number;
  /**
   * 逐条定位告警列表
   */
  issues: NovelLintIssue[];
}

/**
 * 正文已偏离原章纲的差异对比结构（反向偏离检测）
 */
export interface ChapterOutlineDriftReport {
  /**
   * 差异说明标题
   */
  reason: string;
  /**
   * 原本的章纲转折或钩子
   */
  originalPlan: string;
  /**
   * 触发偏离的正文原句证据
   */
  evidenceExcerpt: string;
  /**
   * 建议更新后的章纲转折
   */
  suggestedTurn: string;
  /**
   * 建议更新后的离场钩子
   */
  suggestedExitHook: string;
}

/**
 * 显式「按已写正文重整后续大纲」生成的单章 diff 建议项
 */
export interface OutlineRealignDiffItem {
  /**
   * 目标章节稳定标识
   */
  chapterId: string;
  /**
   * 目标章节当前序号
   */
  chapterIndex: number;
  /**
   * 该章是否为空章（仅未写空章允许一键应用，已写/定稿章仅列人工提示）
   */
  canApply: boolean;
  /**
   * 该章是否已有正文
   */
  hasContent: boolean;
  /**
   * 是否处于定稿态
   */
  isFinal: boolean;
  /**
   * 原纯章名
   */
  prevTitle: string;
  /**
   * 建议新纯章名
   */
  nextTitle: string;
  /**
   * 原 4 字段章纲
   */
  prevSceneCard: NovelSceneCard;
  /**
   * 建议新 4 字段章纲
   */
  nextSceneCard: NovelSceneCard;
  /**
   * 调整理由
   */
  reason: string;
  /**
   * 依据的前文原句摘录
   */
  evidence: string;
}

/**
 * 第 1 章空态破冰试写的单条有后果台词/行动选择
 */
export interface OpeningTryChoice {
  /**
   * 选项唯一标识
   */
  id: string;
  /**
   * 主角说出的台词或采取的行动
   */
  line: string;
  /**
   * 该选择当场暴露的性格、立场或信息
   */
  reveals: string;
  /**
   * 触发的即时剧情后果
   */
  consequence: string;
  /**
   * 选中后紧接在开场正文之后的续写段落
   */
  followUp: string;
}

/**
 * 供写作台第 1 章空态使用的试写包（普通开场 + 倒叙冷开场 + 3 条有后果选择）
 */
export interface OpeningTryPack {
  /**
   * 普通开场试写正文
   */
  openingScene: string;
  /**
   * 倒叙冷开场模式下置顶的高潮抓人截句（60–100 字，适配抖音前 15 秒）
   */
  coldOpenExcerpt: string;
  /**
   * 倒叙冷开场完整试写稿（预览与采纳逐字一致，彻底避免手改丢失）
   */
  coldOpenCombinedScene: string;
  /**
   * 关键冲突处的提问提示
   */
  choicePrompt: string;
  /**
   * 3 条不同代价的台词/行动选择
   */
  choices: OpeningTryChoice[];
}

/**
 * 小说本地持久化保存状态枚举，避免中英文文案比较失配导致报错静默
 */
export type NovelSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/**
 * 开书草稿章节（带稳定标识，确保编辑纯章名与调序时不丢焦点）
 */
export interface DraftOutlineChapter {
  /**
   * 稳定标识
   */
  id: string;
  /**
   * 从 1 开始的动态顺序
   */
  index: number;
  /**
   * 纯章名（不含「第 N 章」前缀）
   */
  title: string;
  /**
   * 初始正文（开书大纲阶段为空字符串）
   */
  content: string;
  /**
   * 可选结构定位标签
   */
  role?: NovelOutlineRole;
  /**
   * 是否标记为全书核心反转章
   */
  isKeyTurn?: boolean;
  /**
   * 4 字段章纲卡
   */
  sceneCard: NovelSceneCard;
}

/**
 * 反平均过滤后的单个故事核候选（严格分离代价与暂定结局）
 */
export interface StoryCoreCandidate {
  /**
   * 候选唯一标识
   */
  id: string;
  /**
   * 暂定书名
   */
  title: string;
  /**
   * 核心卖点与一句话冲突
   */
  tagline: string;
  /**
   * 主角核心代价（回答「会失去什么」）
   */
  cost: string;
  /**
   * 暂定结局（回答「故事最终落在哪」）
   */
  endingAnchor: string;
  /**
   * 反平均说明（指出避开了哪类套路）
   */
  antiClichéNote: string;
  /**
   * 核心人物卡（3 位左右）
   */
  characters: NovelCharacter[];
  /**
   * 默认 6 章故事脊柱草稿
   */
  chapters: DraftOutlineChapter[];
  /**
   * 可选初始伏笔链接
   */
  threads: NovelThreadLink[];
}

/**
 * 按故事核 ID 缓存的 Step 2 独立编辑态，保证返回 Step 1 浏览换核后再切回不丢手改
 */
export interface CachedCoreDraft {
  /**
   * 当前暂定书名
   */
  title: string;
  /**
   * 当前故事主线
   */
  premise: string;
  /**
   * 当前主角代价
   */
  cost: string;
  /**
   * 当前暂定结局
   */
  endingAnchor: string;
  /**
   * 核心人物草稿列表
   */
  characters: NovelCharacter[];
  /**
   * 分章大纲草稿列表
   */
  chapters: DraftOutlineChapter[];
  /**
   * 伏笔关联草稿列表
   */
  threads: NovelThreadLink[];
  /**
   * 已由作者手改的章节标识集合（重推演时默认锁定）
   */
  editedChapterIds: Set<string>;
}

/**
 * Step 2「AI 重新推演大纲」的逐章 diff 预览项
 */
export interface RegenerateOutlineDiffItem {
  /**
   * 目标章节标识
   */
  chapterId: string;
  /**
   * 当前章节序号
   */
  index: number;
  /**
   * 是否因作者手改而默认锁定
   */
  lockedByUserEdit: boolean;
  /**
   * 原纯章名
   */
  prevTitle: string;
  /**
   * 建议新纯章名
   */
  nextTitle: string;
  /**
   * 原变化与转折
   */
  prevTurn: string;
  /**
   * 建议新变化与转折
   */
  nextTurn: string;
  /**
   * 建议新 4 字段章纲
   */
  nextSceneCard: NovelSceneCard;
  /**
   * 推演调整理由
   */
  reason: string;
}

/**
 * 开书页内置一键体验的灵感示例条目
 */
export interface IdeaSample {
  /**
   * 示例按钮短标题
   */
  label: string;
  /**
   * 对应题材名称
   */
  genre: string;
  /**
   * 对应叙事视角
   */
  pov: NovelPov;
  /**
   * 核心脑洞正文
   */
  idea: string;
  /**
   * 独有细节一
   */
  detailOne: string;
  /**
   * 独有细节二
   */
  detailTwo: string;
}

/**
 * 划词微操支持的目标改写方向
 */
export type NovelRewriteIntent = 'sensory' | 'dialogue' | 'de_cliche' | 'custom';

/**
 * 写作台主画布双透镜模式：editor 为章节正文，outline 为全书大纲脊柱
 */
export type NovelEditorViewMode = 'editor' | 'outline';

/**
 * 关键转折停顿时的反平均候选走向
 */
export interface NovelPivotOption {
  /**
   * 候选唯一标识
   */
  id: string;
  /**
   * 简明走向标题
   */
  label: string;
  /**
   * 该选择触发的即时代价或后果
   */
  consequence: string;
  /**
   * 选中后接续写完的下半段正文
   */
  continuation: string;
}

/**
 * 与正文定稿严格隔离的未采纳 AI 草稿容器状态
 */
export interface PendingNovelDraft {
  /**
   * 生成模式：chapter 为整章流式（含转折停顿），paragraph 为导演模式逐段共写
   */
  mode: 'chapter' | 'paragraph';
  /**
   * 当前阶段：streaming 流式输出中，pivot 关键转折等待选择，ready 待作者采纳/换版/丢弃
   */
  phase: 'streaming' | 'pivot' | 'ready';
  /**
   * 已输出到独立草稿区的正文
   */
  previewText: string;
  /**
   * 关键转折停顿提问
   */
  pivotPrompt?: string;
  /**
   * 2–3 条有后果的转折选项
   */
  pivotOptions?: NovelPivotOption[];
  /**
   * 用户选中的转折标识
   */
  selectedPivotId?: string;
  /**
   * 自定义转折台词或动作
   */
  customPivotLine: string;
  /**
   * 第几次候选生成（换一版时递增）
   */
  takeIndex: number;
}

/**
 * 划词选中区间与原句最小 diff 改写建议
 */
export interface NovelSelectionRewrite {
  /**
   * 选区起始字符偏移
   */
  start: number;
  /**
   * 选区结束字符偏移
   */
  end: number;
  /**
   * 原文选中片段
   */
  originalText: string;
  /**
   * 当前选中的改写意图
   */
  intent: NovelRewriteIntent;
  /**
   * 自定义改写要求
   */
  customPrompt: string;
  /**
   * 是否已展开意图与 diff 对比面板
   */
  expanded: boolean;
  /**
   * 最小编辑后的建议句
   */
  suggestedText: string;
}

/**
 * 叙述层独立审校单条建议（只报问题句与替换建议，不自动篡改原文）
 */
export interface NarrativeReviewItem {
  /**
   * 条目唯一标识
   */
  id: string;
  /**
   * 审校维度标签
   */
  ruleLabel: string;
  /**
   * 命中原句摘录
   */
  excerpt: string;
  /**
   * 诊断说明与局部改法
   */
  advice: string;
}

/**
 * 按需全文一致性体检结果（基于真实章节偏离、失效事实与素材统计，并明确标明原型规则核查）
 */
export interface FullBookAuditReport {
  /**
   * 当前全书估算占模型可用窗口百分比（参考 128k 级窗口）
   */
  windowUsagePercent: number;
  /**
   * 当前记忆模式说明
   */
  memoryModeLabel: string;
  /**
   * 检查时间文案
   */
  checkedAt: string;
  /**
   * 检查结论清单
   */
  findings: Array<{
    /**
     * 结论条目唯一标识
     */
    id: string;
    /**
     * 检查级别：ok 通过，warning 需人工复核
     */
    severity: 'ok' | 'warning';
    /**
     * 简明标题
     */
    title: string;
    /**
     * 详细说明
     */
    detail: string;
  }>;
}

/**
 * PRD 2.0 底层 book.md 固定维护的 10 个核心维度标识
 */
export type NovelBookDimensionKey =
  | 'theme'
  | 'premise'
  | 'subplot'
  | 'povEnding'
  | 'characters'
  | 'characterVoice'
  | 'chapters'
  | 'threads'
  | 'styleGuide'
  | 'audioAnchors';

/**
 * 维度完整度第一层本地确定性检查结果
 */
export type NovelDimensionCheckStatus = 'ready' | 'thin' | 'missing';

/**
 * 单个维度的本地完整度检查条目（供阶段 2 → 阶段 3 软提醒弹框使用）
 */
export interface NovelDimensionCheckItem {
  /**
   * 维度稳定标识
   */
  key: NovelBookDimensionKey;
  /**
   * 维度中文名
   */
  label: string;
  /**
   * 归属层次
   */
  group: '核心骨架' | '人物与声线' | '节奏与质感' | '有声剧衔接';
  /**
   * 当前检查状态
   */
  status: NovelDimensionCheckStatus;
  /**
   * 缺失或偏单薄时的一句话创作影响提示
   */
  impact: string;
}

/**
 * 新建小说阶段 2（左聊右 book.md 预览）中的单条对话消息
 */
export interface NovelIdeationMessage {
  /**
   * 消息唯一标识
   */
  id: string;
  /**
   * 角色：user 为创作者，assistant 为通用 Agent
   */
  role: 'user' | 'assistant';
  /**
   * 消息正文
   */
  content: string;
  /**
   * 若本轮触发原生工具调用（如联网文风检索、更新 book.md），展示轻量工具徽标
   */
  toolBadges?: string[];
  /**
   * 可选快捷回应按钮（例如明确确认「没问题，继续下一组」）
   */
  quickReplies?: Array<{
    /**
     * 快捷项标识
     */
    id: string;
    /**
     * 按钮显示文案
     */
    label: string;
    /**
     * 点击后发送的自然语言回复
     */
    replyText: string;
  }>;
}

/**
 * 单集写作台中间区双 Tab：prose 为小说原文，script 为有声剧剧本
 */
export type NovelEditorTab = 'prose' | 'script';

/**
 * 单集写作台右侧 AI 搭档对话消息（按 prose / script 严格分域隔离）
 */
export interface NovelEditorChatMessage {
  /**
   * 消息唯一标识
   */
  id: string;
  /**
   * 说话方
   */
  role: 'user' | 'assistant';
  /**
   * 所属作用域：prose 仅面向原文，script 仅面向剧本（绝不反向改原文）
   */
  scope: NovelEditorTab;
  /**
   * 消息正文
   */
  content: string;
  /**
   * 执行结果回执标签（如：已写入原文并留存快照 / 已调整第 2–3 条剧本 Cue）
   */
  effectBadge?: string;
}
