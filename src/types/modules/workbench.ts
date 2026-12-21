import type { LucideIconName } from './ui';

/**
 * 单句审听结论，未标记时为待审听
 */
export type ReviewStatus = 'approved' | 'rework';
export type LineFilter = 'all' | 'pending' | 'review' | 'approved' | 'rework' | 'flagged' | 'failed' | 'unapproved';
export type AuditionMode = 'single' | 'context' | 'continuous' | 'review';
export type LinePatch = Partial<
  Pick<ScriptLine, 'speakerId' | 'emotion' | 'text' | 'speed' | 'gapSec' | 'volume' | 'review' | 'note'>
>;

export interface ScriptLineTake {
  /**
   * 合成时绑定的台词和声线，用于识别过期版本
   */
  signature?: string;
  /**
   * 同一句台词内的版本号
   */
  version: number;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 预计或实测的持续秒数
   */
  durationSec: number;
  /**
   * 生成时的时间文案
   */
  createdAt: string;
}

/**
 * 跟随台词移动的单个音效锚点
 */
export interface ScriptSfxPin {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 已注册的图标名称或组件
   */
  icon: LucideIconName;
  /**
   * 相对于本句起点的偏移（秒）
   */
  offsetSec: number;
  /**
   * 音效时长估算（秒）
   */
  durationSec: number;
  /**
   * 混音音量系数
   */
  volume: number;
  /**
   * 已命中的本地素材库音效标识，缺失时为空
   */
  assetId?: string;
  /**
   * 未命中素材库时的英文检索提示（Freesound.org）
   */
  enKeyword?: string;
}

/**
 * 配音状态，ready 可播放，stale 需重算，pending 等待合成
 */
export type ScriptLineAudioState = 'ready' | 'stale' | 'pending' | 'failed';

/**
 * 画本与时间轴共享的单句台词及演绎参数
 */
export interface ScriptLine {
  /**
   * 仅对当前有效的音频版本生效
   */
  review?: ReviewStatus;
  /**
   * 随台词保留的审听备注
   */
  note?: string;
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 画本中从一开始的句序
   */
  order: number;
  /**
   * 发言角色标识
   */
  speakerId: string;
  /**
   * 配音的情绪提示
   */
  emotion: string;
  /**
   * 用于合成的台词正文
   */
  text: string;
  /**
   * 当前播放速度倍率（0.75 ~ 1.35）
   */
  speed: number;
  /**
   * 单句监听增益，缺省为原音量
   */
  volume?: number;
  /**
   * 基础语速下的估算或实测时长（秒）
   */
  baseDurationSec: number;
  /**
   * 实际时间轴时长 = baseDurationSec / speed
   */
  durationSec: number;
  /**
   * 句后气口停顿（秒）
   */
  gapSec: number;
  /**
   * 在整集时间轴上的起点（秒，自动重算）
   */
  startSec: number;
  /**
   * 归属置信度（低于 0.8 时标黄待快速核对，确认后置空）
   */
  confidence?: number;
  /**
   * 多 Take 列表（保留历史便于 A/B 对比）
   */
  takes: ScriptLineTake[];
  /**
   * 当前采用的配音版本号
   */
  activeTakeVersion: number;
  /**
   * 当前合成结果是否仍可使用
   */
  audioState: ScriptLineAudioState;
  /**
   * 相对于本句起点的音效列表
   */
  sfxPins: ScriptSfxPin[];
}

/**
 * 贯穿整集的环境底噪配置
 */
export interface EpisodeAmbientTrack {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 已注册的图标名称或组件
   */
  icon: LucideIconName;
  /**
   * 混音音量系数
   */
  volume: number;
  /**
   * 是否参与播放和混音
   */
  enabled: boolean;
}

/**
 * 通过台词序号确定起止位置的配乐片段
 */
export interface EpisodeBgmSegment {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 展示名称
   */
  name: string;
  /**
   * 配乐对应的情绪氛围
   */
  mood: string;
  /**
   * 起始台词序号
   */
  fromLineOrder: number;
  /**
   * 末句序号，为空表示延续至片尾
   */
  toLineOrder: number | null;
  /**
   * 用于辨认归属的颜色
   */
  color: string;
  /**
   * 混音音量系数
   */
  volume: number;
  /**
   * 关联的本地素材库背景音乐标识
   */
  assetId?: string;
}

/**
 * 导演助手向用户展示的一步操作摘要
 */
export interface DirectorTraceStep {
  /**
   * 执行这一步骤的工具名
   */
  tool: string;
  /**
   * 向用户展示的操作结果
   */
  summary: string;
}

/**
 * 应用导演草稿时的一项可预览变更
 */
export interface DirectorDiffChange {
  /**
   * emotion 调情绪、sfx_add 加音效、gap 调气口、speed 调语速、speaker 改归属
   */
  kind: 'emotion' | 'sfx_add' | 'gap' | 'speed' | 'speaker';
  /**
   * 修改目标的台词序号
   */
  lineOrder?: number;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 修改前的预览文本
   */
  before?: string;
  /**
   * 修改后的预览文本
   */
  after: string;
  /**
   * 确认采纳后写入画本的参数
   */
  payload: {
    /**
     * 修改目标的台词序号
     */
    lineOrder?: number;
    /**
     * 配音的情绪提示
     */
    emotion?: string;
    /**
     * 相对原停顿的调整比例
     */
    gapDeltaRatio?: number;
    /**
     * 句后停顿秒数
     */
    gapSec?: number;
    /**
     * 本句关联的音效配置
     */
    sfx?: Omit<ScriptSfxPin, 'id'>;
    /**
     * 发言角色标识
     */
    speakerId?: string;
  };
}

/**
 * 用户确认前独立于画本的修改建议
 */
export interface DirectorDraftDiff {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * pending 待确认，adopted 已采纳，discarded 已丢弃
   */
  status: 'pending' | 'adopted' | 'discarded';
  /**
   * 按顺序应用的差异项
   */
  changes: DirectorDiffChange[];
}

/**
 * 导演面板中的一轮发言，可附带工具摘要和修改草稿
 */
export interface DirectorChatMessage {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 消息发送者，user 为创作者，assistant 为导演助手
   */
  role: 'user' | 'assistant';
  /**
   * 可展示的正文内容
   */
  content: string;
  /**
   * 本轮操作摘要
   */
  traces?: DirectorTraceStep[];
  /**
   * 本轮提出的可审阅变更
   */
  diff?: DirectorDraftDiff;
  /**
   * 生成时的时间文案
   */
  createdAt: string;
}

/**
 * 供版本切换恢复的台词快照
 */
export interface EpisodeVersionSnapshot {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 创建版本的原因
   */
  note: string;
  /**
   * 生成时的时间文案
   */
  createdAt: string;
  /**
   * 按时间顺序排列的台词
   */
  lines: ScriptLine[];
}

/**
 * 单集工作区缓存，切换章节时按单集标识隔离
 */
export interface EpisodeWorkbenchState {
  /**
   * 本集模拟合成成功的累计字符数，撤销不返还消耗
   */
  billedChars?: number;
  /**
   * 正文是否已拆解为画本
   */
  isParsed: boolean;
  /**
   * 按时间顺序排列的台词
   */
  lines: ScriptLine[];
  /**
   * 整集共享的环境底噪
   */
  ambient: EpisodeAmbientTrack;
  /**
   * 随画本对齐的配乐分段
   */
  bgmSegments: EpisodeBgmSegment[];
  /**
   * 当前单集的导演对话记录
   */
  messages: DirectorChatMessage[];
  /**
   * 可恢复的画本版本列表
   */
  versions: EpisodeVersionSnapshot[];
  /**
   * 当前选中的快照标识
   */
  activeVersionId: string;
}

/**
 * 精修面板可插入的内置音效
 */
export interface SfxPresetItem {
  /**
   * 展示名称
   */
  name: string;
  /**
   * 已注册的图标名称或组件
   */
  icon: LucideIconName;
  /**
   * 预计或实测的持续秒数
   */
  durationSec: number;
  /**
   * 音效分类
   */
  category: string;
}

/**
 * 示例剧本的初始化参数，创建画本时解析为正式台词
 */
export interface RawSeedLine {
  /**
   * 示例角色代号，依次映射旁白、沈青梧、陆昭和老板娘
   */
  speakerKey: 'narrator' | 'shen' | 'lu' | 'boss';
  /**
   * 配音的情绪提示
   */
  emotion: string;
  /**
   * 界面显示的文本
   */
  text: string;
  /**
   * 初始配音时长，单位为秒
   */
  dur: number;
  /**
   * 句后停顿秒数
   */
  gap: number;
  /**
   * 自动分配角色的置信度
   */
  confidence?: number;
  /**
   * 供试听比较的配音版本
   */
  takes?: {
    /**
     * 界面显示的短标签
     */
    label: string;
    /**
     * 预计或实测的持续秒数
     */
    durationSec: number;
  }[];
  /**
   * 默认采用的版本序号
   */
  activeTake?: number;
  /**
   * 本句关联的音效配置
   */
  sfx?: {
    /**
     * 展示名称
     */
    name: string;
    /**
     * 已注册的图标名称或组件
     */
    icon: LucideIconName;
    /**
     * 相对台词起点的偏移秒数
     */
    offsetSec: number;
    /**
     * 预计或实测的持续秒数
     */
    durationSec: number;
  }[];
}

/**
 * wav 无损母带、mp3 发行、flac 无损压缩、stems 分轨打包
 */
export type ExportFormat = 'wav' | 'mp3' | 'flac' | 'stems';

/**
 * 响度目标，-16 适合播客，-14 适合视频，raw 保持原电平
 */
export type LoudnessTarget = '-16' | '-14' | 'raw';

/**
 * 时间轴波形与混音监听轨道类型：人声、音效、配乐
 */
export type WaveKind = 'voice' | 'sfx' | 'bgm';
