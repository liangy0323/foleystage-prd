<template>
  <div class="novel-actions">
    <base-button variant="icon" size="sm" :aria-label="`《${props.novel.title}》更多操作`" :popovertarget="menuId">
      <base-icon class="novel-actions__more" icon="Ellipsis" :size="18" aria-hidden="true" />
    </base-button>

    <div :id="menuId" ref="menu" class="novel-actions__menu" popover="auto">
      <button type="button" @click="handleConvertToDrama">
        <base-icon icon="Headphones" :size="14" aria-hidden="true" />
        {{ linkedDramas.length > 0 ? '再建一部有声剧' : '转为有声剧' }}
      </button>
      <button v-if="linkedDramas[0]" type="button" @click="handleOpenLinkedDrama">
        <base-icon icon="ArrowUpRight" :size="14" aria-hidden="true" />打开关联有声剧
      </button>
      <button type="button" @click="handleExport('md')">
        <base-icon icon="Download" :size="14" aria-hidden="true" />导出 Markdown
      </button>
      <button type="button" @click="handleExport('txt')">
        <base-icon icon="FileText" :size="14" aria-hidden="true" />导出纯文本 TXT
      </button>
      <button type="button" @click="handleOpenRename">
        <base-icon icon="Pencil" :size="14" aria-hidden="true" />重命名
      </button>
      <button type="button" @click="handleChooseCover">
        <base-icon icon="Upload" :size="14" aria-hidden="true" />更换封面
      </button>
      <button v-if="props.novel.coverUrl" type="button" @click="handleSetCover(undefined)">
        <base-icon icon="RotateCcw" :size="14" aria-hidden="true" />恢复默认封面
      </button>
      <button type="button" class="novel-actions__delete" @click="handleRemove">
        <base-icon icon="Trash2" :size="14" aria-hidden="true" />删除小说
      </button>
    </div>

    <input
      ref="fileInput"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp"
      aria-label="选择小说封面"
      @change="handleReadCover"
    />

    <base-dialog v-if="isRenaming" v-model="isRenaming" title="重命名原创小说" :width="400" align-center>
      <base-input
        v-model="draftTitle"
        aria-label="书名"
        placeholder="请输入小说名称"
        autofocus
        @keydown.enter.prevent="handleSaveTitle"
      />
      <template #footer>
        <base-button @click="isRenaming = false">取消</base-button>
        <base-button variant="primary" :disabled="!draftTitle.trim()" @click="handleSaveTitle">保存</base-button>
      </template>
    </base-dialog>
  </div>
</template>

<script setup lang="ts">
import { confirmDialog, toast, useCoverImage } from '@/composables';
import { useAppStore } from '@/stores';
import type { NovelProject } from '@/types';

/**
 * 父组件传入的当前小说操作上下文
 */
interface Props {
  /**
   * 所属原创小说
   */
  novel: NovelProject;
}

/**
 * 向上通知的导出动作
 */
interface Emits {
  /**
   * 触发本地稿件导出
   */
  export: [novel: NovelProject, format: 'txt' | 'md'];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const router = useRouter();
const appStore = useAppStore();
const { getNovelById, getDramasLinkedToNovel, updateNovelInfo, deleteNovel } = appStore;
const { loadCover, cancelCover } = useCoverImage();

const menuId = useId();
const menu = useTemplateRef<HTMLElement>('menu');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const isRenaming = ref(false);
const draftTitle = ref('');

const linkedDramas = computed(() => getDramasLinkedToNovel(props.novel.id));

const handleConvertToDrama = (): void => {
  menu.value?.hidePopover();
  void router.push({ name: 'drama-create', query: { novelId: props.novel.id } });
};

const handleOpenLinkedDrama = (): void => {
  menu.value?.hidePopover();
  const drama = linkedDramas.value[0];
  if (drama) {
    void router.push({ name: 'drama-detail', params: { dramaId: drama.id } });
  }
};

const handleExport = (format: 'txt' | 'md'): void => {
  menu.value?.hidePopover();
  emits('export', props.novel, format);
};

const handleOpenRename = (): void => {
  menu.value?.hidePopover();
  draftTitle.value = props.novel.title;
  isRenaming.value = true;
};

const handleSaveTitle = (event: Event): void => {
  if ((event instanceof KeyboardEvent && event.isComposing) || !draftTitle.value.trim()) return;
  if (draftTitle.value.trim() !== props.novel.title) {
    updateNovelInfo(props.novel.id, { title: draftTitle.value.trim() });
    toast.success('已更新小说名称');
  }
  isRenaming.value = false;
};

const handleChooseCover = (): void => {
  menu.value?.hidePopover();
  fileInput.value?.click();
};

const handleSetCover = (coverUrl?: string): void => {
  menu.value?.hidePopover();
  cancelCover();
  updateNovelInfo(props.novel.id, { coverUrl });
};

const handleReadCover = async (): Promise<void> => {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  const target = props.novel;
  const url = await loadCover(file);
  if (!url) return;
  if (getNovelById(target.id) === target && props.novel === target) handleSetCover(url);
  else URL.revokeObjectURL(url);
};

const handleRemove = async (): Promise<void> => {
  menu.value?.hidePopover();
  const target = props.novel;
  const dramaHint =
    linkedDramas.value.length > 0
      ? `已有 ${linkedDramas.value.length} 部关联有声剧，删除原小说不会影响已创建的剧集单向快照。`
      : '删除后仅移除当前本地原稿。';
  const confirmed = await confirmDialog({
    title: '删除原创小说',
    message: `确定删除《${target.title}》吗？${dramaHint}`,
    type: 'danger',
    confirmText: '确认删除',
  });
  if (!confirmed || props.novel !== target || getNovelById(target.id) !== target) return;
  deleteNovel(target.id);
  toast.success(`已删除《${target.title}》`);
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
