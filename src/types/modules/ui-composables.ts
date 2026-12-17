import type { Ref } from 'vue';

import type { ConfirmDialogRequest, ToastItem } from './ui';

/**
 * 全局确认对话框的只读状态与操作
 */
export interface ConfirmHost {
  activeRequest: Readonly<Ref<Readonly<ConfirmDialogRequest> | null>>;
  isConfirmPending: Readonly<Ref<boolean>>;
  confirmError: Readonly<Ref<string>>;
  handleCancel: () => void;
  handleConfirm: () => Promise<void>;
}

/**
 * 限制鼠标按下和释放位置的点击处理器
 */
export interface SameTargetHandlers {
  onClick: (event: MouseEvent) => void;
  onMousedown: (event: MouseEvent) => void;
  onMouseup: (event: MouseEvent) => void;
}

/**
 * 弹层打开期间的页面滚动控制
 */
export interface ScrollLock {
  lock: () => void;
  unlock: () => void;
}

/**
 * 全局轻提示队列
 */
export interface ToastHost {
  items: Readonly<Ref<readonly Readonly<ToastItem>[]>>;
  dismissToast: (id: number) => void;
}

/**
 * 浮层的层叠顺序管理
 */
export interface ZIndexController {
  nextZIndex: () => number;
  getCurrentZIndex: () => number;
}
