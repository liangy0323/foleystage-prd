<template>
  <div class="drama-actions">
    <base-button variant="icon" size="sm" :aria-label="`《${drama.title}》更多操作`" :popovertarget="menuId">
      <base-icon class="drama-actions__more" icon="Ellipsis" :size="18" aria-hidden="true" />
    </base-button>
    <div :id="menuId" ref="menu" class="drama-actions__menu" popover="auto">
      <button type="button" @click="openRename"><base-icon icon="Pencil" :size="14" />重命名</button>
      <button type="button" @click="chooseCover"><base-icon icon="Upload" :size="14" />更换封面</button>
      <button v-if="drama.coverUrl" type="button" @click="setCover(undefined)">
        <base-icon icon="RotateCcw" :size="14" />恢复默认封面
      </button>
      <button type="button" class="drama-actions__delete" @click="remove">
        <base-icon icon="Trash2" :size="14" />删除有声剧
      </button>
    </div>
    <input
      ref="fileInput"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp"
      aria-label="选择剧目封面"
      @change="readCover"
    />
    <base-dialog v-if="renaming" v-model="renaming" title="重命名有声剧" :width="400" align-center>
      <base-input
        v-model="title"
        aria-label="剧名"
        placeholder="请输入剧名"
        autofocus
        @keydown.enter.prevent="saveTitle"
      />
      <template #footer>
        <base-button @click="renaming = false">取消</base-button>
        <base-button variant="primary" :disabled="!title.trim()" @click="saveTitle">保存</base-button>
      </template>
    </base-dialog>
  </div>
</template>

<script setup lang="ts">
import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores/app';
import type { DramaProject } from '@/types';

const { drama } = defineProps<{ drama: DramaProject }>();
const store = useAppStore();
const player = useAudioPlayer();
const menuId = useId();
const menu = useTemplateRef<HTMLElement>('menu');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const renaming = ref(false);
const title = ref('');

const openRename = () => {
  menu.value?.hidePopover();
  title.value = drama.title;
  renaming.value = true;
};

const saveTitle = (event: Event) => {
  if ((event instanceof KeyboardEvent && event.isComposing) || !title.value.trim()) return;
  if (title.value.trim() !== drama.title) store.updateDramaInfo(drama.id, { title: title.value.trim() });
  renaming.value = false;
};

const chooseCover = () => {
  menu.value?.hidePopover();
  fileInput.value?.click();
};

const setCover = (coverUrl?: string) => {
  menu.value?.hidePopover();
  store.updateDramaInfo(drama.id, { coverUrl });
};

const readCover = async () => {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.error('请选择 JPG、PNG 或 WebP 图片');
    return;
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (store.getDramaById(drama.id) === drama) setCover(url);
    else URL.revokeObjectURL(url);
  } catch {
    URL.revokeObjectURL(url);
    toast.error('无法读取这张图片，请重新选择');
  }
};

const remove = async () => {
  menu.value?.hidePopover();
  const confirmed = await confirmDialog({
    title: '删除有声剧',
    message: `确定删除《${drama.title}》吗？该操作仅移除当前原型中的剧目。`,
    type: 'danger',
    confirmText: '删除',
  });
  if (!confirmed) return;
  if (drama.episodes.some((ep) => player.isTrackActive('drama-preview-' + ep.id))) player.closePlayer();
  store.deleteDrama(drama.id);
  toast.success(`已删除《${drama.title}》`);
};
</script>

<style lang="scss" scoped>
.drama-actions {
  position: relative;
  &__more {
    transform: rotate(90deg);
  }
  &__menu {
    position: fixed;
    position-area: bottom span-left;
    position-try-fallbacks: flip-block;
    justify-self: end;
    inset: auto;
    margin: 4px 0;
    padding: 4px;
    width: 150px;
    background: var(--bg-panel);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-popover);
    color: var(--text-primary);
    button {
      display: flex;
      gap: 9px;
      align-items: center;
      width: 100%;
      padding: 8px 10px;
      border-radius: var(--radius-sm);
      font-size: var(--font-size-md);
      &:hover,
      &:focus-visible {
        background: var(--bg-hover);
      }
    }
  }
  &__delete {
    color: var(--color-danger);
  }
}
</style>
