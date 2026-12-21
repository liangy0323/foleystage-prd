import type { LucideIconName } from './ui';

/**
 * 标准化 11 大类音效分类（对齐 FoleyStage 本地音效目录规范）
 */
export type SfxCategory =
  | '环境'
  | '天气'
  | '动物'
  | '脚步'
  | '门窗'
  | '日常'
  | '打斗'
  | '人物'
  | '转场'
  | '交通'
  | '衣料';

/**
 * 标准化 12 类背景音乐情绪分类
 */
export type BgmMood =
  | '平静'
  | '欢快'
  | '抒情'
  | '治愈'
  | '紧张'
  | '悬疑'
  | '悲伤'
  | '悲壮'
  | '宏伟'
  | '励志'
  | '动感'
  | '幽默';

/**
 * 素材来源层级：L1 安装包轻内置基础包 / L2 用户本地导入库
 */
export type AssetSourceKind = 'builtin' | 'local';

/**
 * 素材工坊激活页签
 */
export type AssetLibraryTab = 'sfx' | 'bgm';

/**
 * 单条音效资产（48kHz Ogg Opus 或本地导入音频）
 */
export interface SfxAssetItem {
  /**
   * 稳定标识
   */
  id: string;
  /**
   * 展示名称（如「木门 · 缓慢吱响」）
   */
  name: string;
  /**
   * 归属 11 大类之一
   */
  category: SfxCategory;
  /**
   * 声音主体对象
   */
  object: string;
  /**
   * 声音动作或形态
   */
  action: string;
  /**
   * 供剧本自动匹配与检索的中文关键词
   */
  keywords: string[];
  /**
   * 英文参考词（用于 Freesound.org 检索）
   */
  enKeyword?: string;
  /**
   * 是否支持无缝循环
   */
  loop: boolean;
  /**
   * 音频时长（秒）
   */
  durationSec: number;
  /**
   * 声道数（1 单声道 / 2 立体声）
   */
  channels: 1 | 2;
  /**
   * 关联图标名
   */
  icon: LucideIconName;
  /**
   * 资产来源层级
   */
  source: AssetSourceKind;
  /**
   * 文件名（本地相对名）
   */
  fileName: string;
  /**
   * 编码格式说明
   */
  format: string;
  /**
   * 文件体积文案
   */
  sizeLabel: string;
  /**
   * 浏览器本地导入时的 Object URL（刷新后不持久化）
   */
  audioUrl?: string;
  /**
   * 轻量可视化波形采样（0-100）
   */
  wave: number[];
  /**
   * 入库时间文案
   */
  addedAt: string;
}

/**
 * 单条背景音乐资产
 */
export interface BgmAssetItem {
  /**
   * 稳定标识
   */
  id: string;
  /**
   * 曲名
   */
  name: string;
  /**
   * 归属 12 情绪分类之一
   */
  mood: BgmMood;
  /**
   * 音频时长（秒）
   */
  durationSec: number;
  /**
   * 是否适合循环铺底
   */
  loop: boolean;
  /**
   * 适用剧情场景说明
   */
  sceneHint: string;
  /**
   * 检索与自动匹配关键词
   */
  keywords: string[];
  /**
   * 资产来源层级
   */
  source: AssetSourceKind;
  /**
   * 文件名
   */
  fileName: string;
  /**
   * 编码格式说明
   */
  format: string;
  /**
   * 文件体积文案
   */
  sizeLabel: string;
  /**
   * 浏览器本地导入时的 Object URL
   */
  audioUrl?: string;
  /**
   * 入库时间文案
   */
  addedAt: string;
}

/**
 * 导入本地音效入参
 */
export interface ImportSfxInput {
  name: string;
  category: SfxCategory;
  keywords: string[];
  loop: boolean;
  durationSec?: number;
  fileName: string;
  format?: string;
  sizeLabel?: string;
  audioUrl?: string;
  icon?: LucideIconName;
  enKeyword?: string;
}

/**
 * 导入本地背景音乐入参
 */
export interface ImportBgmInput {
  name: string;
  mood: BgmMood;
  sceneHint: string;
  keywords: string[];
  loop: boolean;
  durationSec?: number;
  fileName: string;
  format?: string;
  sizeLabel?: string;
  audioUrl?: string;
}

/**
 * 外部找素材检索引导链接
 */
export interface ExternalAssetSearchLinks {
  zhKeyword: string;
  enKeyword: string;
  aigeiUrl: string;
  freesoundUrl: string;
  pixabayMusicUrl: string;
}
