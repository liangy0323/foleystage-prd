/**
 * 原稿保留一个完整字符串，目录位置是半开区间，不把候选章节当作已制作单集。
 */
export interface Manuscript {
  /** 跳过分集时保留文件名和已调整的目录。 */
  fileName?: string;
  pendingReview?: boolean;
  body: string;
  parts: ReadingPart[];
}

/**
 * 消费后保留原区间与去向，供后续查阅。
 */
export interface ReadingPart {
  start: number;
  end: number;
  title: string;
  excluded?: boolean;
  episodeId?: string;
}

/**
 * 场内演法独立于角色的跨集偏好。空角色表示需要作者判断。
 */
export interface StudioLine {
  text: string;
  roleId: string;
  delivery: string;
  /** 作者已就地确认的演播指导，后续提案需提醒覆盖。 */
  manualDelivery?: boolean;
  sound: string;
  speaker?: string;
  scene: number;
  /** 手动拆段保留到下一次排版。 */
  breakBefore?: boolean;
  /** 随人声录制的场景描述，独立音效和配乐存入 cues。 */
  soundscape?: string;
  /** 独立混音的声音安排，缺省从原稿标签读取。 */
  cues?: MixCue[];
}

/**
 * 每次生成保留当时的阅读稿和实际使用的声音，便于回听而不改当前配戏。
 */
export interface StudioTake {
  draft: string;
  lines: StudioLine[];
  voices: string[];
  duration: number;
  exported?: boolean;
}

/**
 * 作者稿在单集上单独存放，派生内容只在这里演进。
 */
export interface Production {
  /** 只供已试制段复用，不等同于整集可导出。 */
  trials?: SegmentTrial[];
  draft: string;
  lines: StudioLine[];
  takes: StudioTake[];
  messages: { author: string; reply: string }[];
  selected: number;
}

/** 连录时维持台词顺序和声线，混音调整不改变段的身份。 */
export interface PerformanceBlock {
  start: number;
  end: number;
  duration: number;
  key: string;
}

/** 离线试制快照。 */
export interface SegmentTrial {
  key: string;
  voices: string[];
}

/** 一处独立音效或一段连续音乐。 */
export interface MixCue {
  kind: 'sfx' | 'bgm';
  name: string;
  action: string;
  assetId?: string;
  length?: number;
  exit?: string;
  level?: string;
}
