import type { Component, Ref } from 'vue';

import type { lucideIcons } from '@/components/base/base-icon/icons';
import type { BAR_MAP } from '@/components/base/base-scrollbar/scrollbar-context';

/**
 * 已注册的字符串图标名联合类型
 */
export type LucideIconName = keyof typeof lucideIcons;

/**
 * 提示级别依次为成功、普通消息、警告与错误
 */
export type ToastTone = 'success' | 'info' | 'warning' | 'error';

/**
 * 正在显示的全局提示条目
 */
export interface ToastItem {
  /**
   * 用于查找与关联的稳定标识
   */
  id: number;
  /**
   * 提示条的视觉级别
   */
  tone: ToastTone;
  /**
   * 传达给用户的提示内容
   */
  message: string;
}

/**
 * Escape 键盘关闭栈节点
 */
export interface EscapeStackEntry {
  /**
   * 用于查找与关联的稳定标识
   */
  id: symbol;
  /**
   * 栈顶收到退出键时调用的回调
   */
  handler: () => void;
}

/**
 * 外部点击监听的可排除目标元素类型
 */
export type ClickOutsideTarget = HTMLElement | null | undefined;

/**
 * 基础滚动条触达边缘的方向，依次对应上、下、左、右
 */
export type ScrollbarDirection = 'top' | 'bottom' | 'left' | 'right';

/**
 * 基础滚动条滚动事件载荷
 */
export interface ScrollbarScrollPayload {
  /**
   * 内容距上边缘的滚动像素
   */
  scrollTop: number;
  /**
   * 内容距左边缘的滚动像素
   */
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
  /**
   * 滚动条根元素的引用
   */
  scrollbarElement: Ref<HTMLDivElement | null>;
  /**
   * 实际承载滚动的视口引用
   */
  wrapElement: Ref<HTMLDivElement | null>;
}

/**
 * 分段切换器中的单个可选项
 */
export interface SegmentedOption<Value extends string | number = string> {
  /**
   * 选中后写入模型的值
   */
  value: Value;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 补充说明文字
   */
  description?: string;
  /**
   * 已注册的图标名称或组件
   */
  icon?: string | Component;
  /**
   * 是否禁止交互
   */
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
  /**
   * 选中后写入模型的值
   */
  value: string | number;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 补充说明文字
   */
  description?: string;
  /**
   * 用于分组展示的名称
   */
  group?: string;
  /**
   * 是否禁止交互
   */
  disabled?: boolean;
}

/**
 * 抽屉滑入方向，rtl 从右、ltr 从左、ttb 从上、btt 从下
 */
export type BaseDrawerDirection = 'rtl' | 'ltr' | 'ttb' | 'btt';

/**
 * 空态插画尺寸，sm 紧凑、md 常规、lg 加大
 */
export type BaseEmptySize = 'sm' | 'md' | 'lg';

/**
 * 确认弹框级别，info 提示、warning 警告、danger 破坏性操作
 */
export type ConfirmDialogTone = 'info' | 'warning' | 'danger';

/**
 * 命令式全局二次确认弹框配置项
 */
export interface ConfirmDialogOptions {
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 传达给用户的提示内容
   */
  message: string;
  /**
   * 操作或内容的语义类型
   */
  type?: ConfirmDialogTone;
  /**
   * 确认按钮文案
   */
  confirmText?: string;
  /**
   * 取消按钮文案
   */
  cancelText?: string;
  /**
   * 是否允许点击遮罩关闭
   */
  closeOnClickModal?: boolean;
  /**
   * 提交前的校验，抛错时保持弹窗打开
   */
  beforeConfirm?: () => void | Promise<void>;
}

/**
 * 全局音频播放器曲目信息
 */
export interface AudioPlayerTrack {
  /** 播放控件已内嵌在弹框中，不再显示全局悬浮播放器。 */
  inline?: boolean;
  /**
   * 用于查找与关联的稳定标识
   */
  id: string;
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 标题下方的补充说明
   */
  subtitle?: string;
  /**
   * 音源类型角标
   */
  badge?: string;
  /**
   * 封面地址，缺省时使用内置图像
   */
  coverUrl?: string;
  /**
   * 音频时长，单位为秒
   */
  duration: number;
  /**
   * 媒体地址，未传时使用模拟试听
   */
  audioUrl?: string;
}

/**
 * 规范化后的确认弹框队列条目
 */
export interface ConfirmDialogRequest {
  /**
   * 面向用户的标题
   */
  title: string;
  /**
   * 传达给用户的提示内容
   */
  message: string;
  /**
   * 操作或内容的语义类型
   */
  type: ConfirmDialogTone;
  /**
   * 确认按钮文案
   */
  confirmText: string;
  /**
   * 取消按钮文案
   */
  cancelText: string;
  /**
   * 是否允许点击遮罩关闭
   */
  closeOnClickModal: boolean;
  /**
   * 提交前的校验，抛错时保持弹窗打开
   */
  beforeConfirm?: () => void | Promise<void>;
  /**
   * 关闭时回传本次确认结果
   */
  resolve: (confirmed: boolean) => void;
}
