import type { RouteLocationRaw } from 'vue-router';

/**
 * 同一天按章节和单集去重后的活动计数
 */
export interface DailyActivity {
  /**
   * 当日编辑过的不同小说章节数
   */
  chapters: number;
  /**
   * 当日编辑过的不同单集数
   */
  episodes: number;
}

/**
 * 创作入口，drama 新建剧目，novel-original 原创，novel-remix 同人改编
 */
export type EntryCardId = 'drama' | 'novel-original' | 'novel-remix';

/**
 * 创作平台入口的文案与插画
 */
export interface EntryCardItem {
  /**
   * 用于查找与关联的稳定标识
   */
  id: EntryCardId;
  /**
   * 入口插画的资源地址
   */
  art: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 创作入口的辅助说明
   */
  desc: string;
  /**
   * 入口操作文案
   */
  cta: string;
}

/**
 * 最近创作的展示信息，区分作品入口和继续编辑入口
 */
export interface RecentWorkCard {
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * drama 继续制作有声剧，novel 继续写作小说
   */
  type: 'drama' | 'novel';
  /**
   * 作品类型的展示名称
   */
  kind: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 封面地址，缺省时使用内置图像
   */
  coverUrl?: string;
  /**
   * 最近编辑时间文案
   */
  updatedAt: string;
  /**
   * 上次编辑的章节或单集名称
   */
  latestUnit: string;
  /**
   * 点击作品主体时的目标路由
   */
  route: RouteLocationRaw;
  /**
   * 继续创作按钮对应的编辑位置
   */
  quickRoute: RouteLocationRaw;
  /**
   * 继续操作的按钮文案
   */
  quickLabel: string;
}

/**
 * 侧栏最近编辑记录，按剧目和单集定位导演台
 */
export interface RecentEpisodeNav {
  /**
   * 所属剧目标识
   */
  dramaId: string;
  /**
   * 所属剧目名称
   */
  dramaTitle: string;
  /**
   * 封面地址，缺省时使用内置图像
   */
  coverUrl?: string;
  /**
   * 要定位的单集标识
   */
  episodeId: string;
  /**
   * 用于显示集数的序号
   */
  episodeIndex: number;
  /**
   * 当前单集标题
   */
  episodeTitle: string;
  /**
   * 展示用的时长文本
   */
  durationText: string;
}

/**
 * 创作足迹中的一个本地自然日
 */
export interface ActivityDay {
  /**
   * 本地日历日期键
   */
  key: string;
  /**
   * 包含星期的日期文案
   */
  date: string;
  /**
   * 以周一为零的行号
   */
  row: number;
  /**
   * 从左至右的周列索引
   */
  column: number;
  /**
   * 从零到四的着色强度
   */
  level: number;
  /**
   * 当天创作数量的提示文案
   */
  detail: string;
}
/**
 * 截至选中日期的连续一年创作分布
 */
export interface ActivityCalendar {
  /**
   * 稀疏排列的月份标注及起始列
   */
  months: {
    /**
     * 从左至右的周列索引
     */
    column: number;
    /**
     * 界面显示的短标签
     */
    label: string;
  }[];
  /**
   * 按本地日期排序的连续日记录
   */
  days: ActivityDay[];
  /**
   * 存在创作活动的天数
   */
  activeDays: number;
}
