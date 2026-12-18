import { toast } from './use-toast';

/**
 * 校验本地封面并等待图片解码。只交付最近一次选择的有效地址。
 * 成功时调用方接管临时地址，取消、失败和组件卸载时在此释放。
 */
export const useCoverImage = (): {
  /**
   * 最新选择的图片是否仍在解码
   */
  isCoverLoading: import('vue').Ref<boolean>;

  /**
   * 校验图片并移交临时地址，失败或取消时返回空值
   */
  loadCover: (file: File) => Promise<string | undefined>;

  /**
   * 撤销尚未完成的解码并释放其临时地址
   */
  cancelCover: () => void;
} => {
  const isCoverLoading = ref(false);
  let pendingUrl: string | undefined;
  const cancelCover = (): void => {
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    pendingUrl = undefined;
    isCoverLoading.value = false;
  };
  const loadCover = async (file: File): Promise<string | undefined> => {
    cancelCover();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('请选择 JPG、PNG 或 WebP 图片');
      return;
    }
    isCoverLoading.value = true;
    let url: string | undefined;
    try {
      url = URL.createObjectURL(file);
      pendingUrl = url;
      const image = new Image();
      image.src = url;
      await image.decode();
      if (pendingUrl !== url) return;
      pendingUrl = undefined;
      return url;
    } catch {
      if (pendingUrl === url) {
        cancelCover();
        toast.error('无法读取这张图片，请重新选择');
      }
    } finally {
      if (!pendingUrl) isCoverLoading.value = false;
    }
  };
  onBeforeUnmount(cancelCover);
  return { isCoverLoading, loadCover, cancelCover };
};
