<template>
  <div class="drama-actions">
    <base-button variant="icon" size="sm" :aria-label="`《${props.drama.title}》更多操作`" :popovertarget="menuId">
      <base-icon class="drama-actions__more" icon="Ellipsis" :size="18" aria-hidden="true" />
    </base-button>
    <div :id="menuId" ref="menu" class="drama-actions__menu" popover="auto">
      <button v-if="!props.detail" type="button" @click="handleOpenRename">
        <base-icon icon="Pencil" :size="14" />重命名
      </button>
      <button type="button" @click="handleChooseCover"><base-icon icon="Upload" :size="14" />更换封面</button>
      <button v-if="props.drama.coverUrl" type="button" @click="handleSetCover(undefined)">
        <base-icon icon="RotateCcw" :size="14" />恢复默认封面
      </button>
      <button type="button" class="drama-actions__delete" @click="handleRemove">
        <base-icon icon="Trash2" :size="14" />删除有声剧
      </button>
    </div>
    <input
      ref="fileInput"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp"
      aria-label="选择剧目封面"
      @change="handleReadCover"
    />
    <base-dialog v-if="isRenaming" v-model="isRenaming" title="重命名有声剧" :width="400" align-center>
      <base-input
        v-model="title"
        aria-label="剧名"
        placeholder="请输入剧名"
        autofocus
        @keydown.enter.prevent="handleSaveTitle"
      />
      <template #footer>
        <base-button @click="isRenaming = false">取消</base-button>
        <base-button variant="primary" :disabled="!title.trim()" @click="handleSaveTitle">保存</base-button>
      </template>
    </base-dialog>
  </div>
</template>

<script setup lang="ts">
import { useCoverImage, confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { DramaProject } from '@/types';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 本次操作所属的剧目
   */
  drama: DramaProject;
  /**
   * 详情页提供独立的编辑入口
   */
  detail?: boolean;
}

const props = defineProps<Props>();

/**
 * 剧目移除后由调用页处理导航
 */
interface Emits {
  /**
   * 已确认并移除当前剧目
   */
  removed: [];
}
const emits = defineEmits<Emits>();

const appStore = useAppStore();
const { updateDramaInfo, getDramaById, deleteDrama } = appStore;
const player = useAudioPlayer();
const menuId = useId();
const menu = useTemplateRef<HTMLElement>('menu');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const isRenaming = ref(false);
const title = ref('');

const { loadCover, cancelCover } = useCoverImage();

const handleOpenRename = () => {
  menu.value?.hidePopover();
  title.value = props.drama.title;
  isRenaming.value = true;
};

const handleSaveTitle = (event: Event) => {
  if ((event instanceof KeyboardEvent && event.isComposing) || !title.value.trim()) return;
  if (title.value.trim() !== props.drama.title) updateDramaInfo(props.drama.id, { title: title.value.trim() });
  isRenaming.value = false;
};

const handleChooseCover = () => {
  menu.value?.hidePopover();
  fileInput.value?.click();
};

const handleSetCover = (coverUrl?: string) => {
  menu.value?.hidePopover();
  cancelCover();
  updateDramaInfo(props.drama.id, { coverUrl });
};
const handleReadCover = async () => {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  const drama = props.drama;
  const url = await loadCover(file);
  if (!url) return;
  if (getDramaById(drama.id) === drama && props.drama === drama) handleSetCover(url);
  else URL.revokeObjectURL(url);
};

const handleRemove = async () => {
  menu.value?.hidePopover();
  const targetDrama = props.drama;
  const count = targetDrama.episodes.length;
  const scope = count ? `原稿、故事档案、角色及 ${count} 集的剧本和录音` : '原稿、故事档案和角色';
  const confirmed = await confirmDialog({
    type: 'danger',
    title: '删除有声剧',
    message: `确定删除《${targetDrama.title}》吗？本剧的${scope}将永久删除，无法恢复。音色库、素材库和已导出的文件不受影响。`,
    confirmText: '确认删除',
  });
  if (!confirmed || props.drama !== targetDrama || getDramaById(targetDrama.id) !== targetDrama) return;
  if (!deleteDrama(targetDrama.id)) {
    toast.error('删除失败，请检查本地存储后重试');
    return;
  }
  if (targetDrama.episodes.some((ep) => player.isTrackActive('drama-preview-' + ep.id))) player.closePlayer();
  emits('removed');
  toast.success(`已删除《${targetDrama.title}》`);
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
