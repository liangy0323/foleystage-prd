import type { Ref } from 'vue';

import type { ConfirmDialogRequest, ToastItem } from './ui';

/**
 * 全局确认对话框的只读状态与操作
 */
export interface ConfirmHost {
  /**
   * 队首等待处理的确认请求
   */
  activeRequest: Readonly<Ref<Readonly<ConfirmDialogRequest> | null>>;
  /**
   * 是否正在等待提交前校验
   */
  isConfirmPending: Readonly<Ref<boolean>>;
  /**
   * 提交失败时展示的可读原因
   */
  confirmError: Readonly<Ref<string>>;
  /**
   * 取消当前请求并推进队列
   */
  handleCancel: () => void;
  /**
   * 执行校验并提交当前确认结果
   */
  handleConfirm: () => Promise<void>;
}

/**
 * 限制鼠标按下和释放位置的点击处理器
 */
export interface SameTargetHandlers {
  /**
   * 按下与抬起目标相同时才执行点击
   */
  onClick: (event: MouseEvent) => void;
  /**
   * 记录按下时的目标节点
   */
  onMousedown: (event: MouseEvent) => void;
  /**
   * 记录释放时的目标节点
   */
  onMouseup: (event: MouseEvent) => void;
}

/**
 * 弹层打开期间的页面滚动控制
 */
export interface ScrollLock {
  /**
   * 锁定外层页面滚动
   */
  lock: () => void;
  /**
   * 释放当前实例持有的滚动锁
   */
  unlock: () => void;
}

/**
 * 全局轻提示队列
 */
export interface ToastHost {
  /**
   * 当前显示的通知队列
   */
  items: Readonly<Ref<readonly Readonly<ToastItem>[]>>;
  /**
   * 按标识关闭对应提示
   */
  dismissToast: (id: number) => void;
}

/**
 * 浮层的层叠顺序管理
 */
export interface ZIndexController {
  /**
   * 分配新的浮层层级
   */
  nextZIndex: () => number;
  /**
   * 读取当前最高层级而不递增
   */
  getCurrentZIndex: () => number;
}
