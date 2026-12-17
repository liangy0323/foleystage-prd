import type { Component, Ref } from 'vue';

import type { lucideIcons } from '@/components/base/base-icon/icons';
import type { BAR_MAP } from '@/components/base/base-scrollbar/scrollbar-context';

/**
 * 已注册的字符串图标名联合类型
 */
export type LucideIconName = keyof typeof lucideIcons;

/**
 * 全局提示级别
 */
export type ToastTone = 'success' | 'info' | 'warning' | 'error';

/**
 * 正在显示的全局提示条目
 */
export interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

/**
 * Escape 键盘关闭栈节点
 */
export interface EscapeStackEntry {
  id: symbol;
  handler: () => void;
}

/**
 * 外部点击监听的可排除目标元素类型
 */
export type ClickOutsideTarget = HTMLElement | null | undefined;

/**
 * 基础滚动条触达边缘的方向标识
 */
export type ScrollbarDirection = 'top' | 'bottom' | 'left' | 'right';

/**
 * 基础滚动条滚动事件载荷
 */
export interface ScrollbarScrollPayload {
  scrollTop: number;
  scrollLeft: number;
}

/**
 * 单轴滚动条映射定义类型
 */
export type ScrollbarBarConfig = (typeof BAR_MAP)[keyof typeof BAR_MAP];

/**
 * 滚动容器注入给滑块子组件的上下文契约
 */
export interface ScrollbarContext {
  scrollbarElement: Ref<HTMLDivElement | null>;
  wrapElement: Ref<HTMLDivElement | null>;
}

/**
 * 分段切换器中的单个可选项
 */
export interface SegmentedOption<Value extends string | number = string> {
  value: Value;
  label: string;
  description?: string;
  icon?: string | Component;
  disabled?: boolean;
}

/**
 * 下拉选择器支持的原始值类型
 */
export type SelectValue = string | number | null;

/**
 * 下拉选择器单条选项定义
 */
export interface SelectOption {
  value: string | number;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
}

/**
 * 抽屉滑出方向
 */
export type BaseDrawerDirection = 'rtl' | 'ltr' | 'ttb' | 'btt';

/**
 * 通用空态尺寸档位
 */
export type BaseEmptySize = 'sm' | 'md' | 'lg';

/**
 * 确认弹框语义级别
 */
export type ConfirmDialogTone = 'info' | 'warning' | 'danger';

/**
 * 命令式全局二次确认弹框配置项
 */
export interface ConfirmDialogOptions {
  title: string;
  message: string;
  type?: ConfirmDialogTone;
  confirmText?: string;
  cancelText?: string;
  closeOnClickModal?: boolean;
  beforeConfirm?: () => void | Promise<void>;
}

/**
 * 全局音频播放器曲目信息
 */
export interface AudioPlayerTrack {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  coverUrl?: string;
  duration: number;
  audioUrl?: string;
}

/**
 * 规范化后的确认弹框队列条目
 */
export interface ConfirmDialogRequest {
  title: string;
  message: string;
  type: ConfirmDialogTone;
  confirmText: string;
  cancelText: string;
  closeOnClickModal: boolean;
  beforeConfirm?: () => void | Promise<void>;
  resolve: (confirmed: boolean) => void;
}
