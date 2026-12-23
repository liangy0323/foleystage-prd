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
  sound: string;
  speaker?: string;
  scene: number;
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
  draft: string;
  lines: StudioLine[];
  takes: StudioTake[];
  messages: { author: string; reply: string }[];
  selected: number;
}
