<template>
  <div class="voice-actions">
    <base-button variant="icon" size="sm" :aria-label="`「${props.voice.label}」更多操作`" :popovertarget="menuId">
      <base-icon class="voice-actions__more" icon="Ellipsis" :size="18" aria-hidden="true" />
    </base-button>

    <div :id="menuId" ref="menu" class="voice-actions__menu" popover="auto">
      <button type="button" @click="handleEdit">
        <base-icon icon="Pencil" :size="14" aria-hidden="true" />编辑资料
      </button>
      <button v-if="props.voice.cloneMeta?.remoteVoiceId" type="button" @click="handleCopyVoiceId">
        <base-icon icon="Copy" :size="14" aria-hidden="true" />复制 Voice ID
      </button>
      <button type="button" @click="handleChooseCover">
        <base-icon icon="Upload" :size="14" aria-hidden="true" />更换头像
      </button>
      <button v-if="props.voice.cloneMeta?.coverUrl" type="button" @click="handleSetCover(undefined)">
        <base-icon icon="RotateCcw" :size="14" aria-hidden="true" />恢复默认头像
      </button>
      <button v-if="props.voice.cloneMeta?.activationStatus === 'expired'" type="button" @click="handleReclone">
        <base-icon icon="RefreshCw" :size="14" aria-hidden="true" />重新复刻
      </button>
      <button type="button" class="voice-actions__delete" @click="handleRemove">
        <base-icon icon="Trash2" :size="14" aria-hidden="true" />删除音色
      </button>
    </div>

    <input
      ref="fileInput"
      type="file"
      hidden
      accept="image/jpeg,image/png,image/webp"
      aria-label="选择音色头像"
      @change="handleReadCover"
    />
  </div>
</template>

<script setup lang="ts">
import { confirmDialog, toast, useAudioPlayer, useCoverImage } from '@/composables';
import { useAppStore } from '@/stores';
import type { VoiceActorOption } from '@/types';

/**
 * 父组件传入的音色操作参数
 */
interface Props {
  /**
   * 本次菜单所属的个人克隆音色
   */
  voice: VoiceActorOption;
}

const props = defineProps<Props>();

/**
 * 向上转发需要父页弹框或流程处理的动作
 */
interface Emits {
  /**
   * 打开音色详情与编辑弹窗
   */
  edit: [voice: VoiceActorOption];
  /**
   * 触发基于本地干声的重新复刻流程
   */
  reclone: [voice: VoiceActorOption];
}

const emits = defineEmits<Emits>();

const appStore = useAppStore();
const { getVoiceActorById, getVoiceBindings, updateClonedVoice, deleteClonedVoice } = appStore;
const player = useAudioPlayer();
const { loadCover, cancelCover } = useCoverImage();

const menuId = useId();
const menu = useTemplateRef<HTMLElement>('menu');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');

const handleEdit = (): void => {
  menu.value?.hidePopover();
  emits('edit', props.voice);
};

const handleReclone = (): void => {
  menu.value?.hidePopover();
  emits('reclone', props.voice);
};

const handleCopyVoiceId = async (): Promise<void> => {
  menu.value?.hidePopover();
  const remoteId = props.voice.cloneMeta?.remoteVoiceId;
  if (!remoteId) return;
  try {
    await navigator.clipboard.writeText(remoteId);
    toast.success(`已复制 Voice ID：${remoteId}`);
  } catch {
    toast.info(`Voice ID：${remoteId}`);
  }
};

const handleChooseCover = (): void => {
  menu.value?.hidePopover();
  fileInput.value?.click();
};

const handleSetCover = (coverUrl?: string): void => {
  menu.value?.hidePopover();
  cancelCover();
  updateClonedVoice(props.voice.id, { coverUrl });
};

const handleReadCover = async (): Promise<void> => {
  const input = fileInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  const target = props.voice;
  const url = await loadCover(file);
  if (!url) return;
  if (getVoiceActorById(target.id) === target && props.voice === target) handleSetCover(url);
  else URL.revokeObjectURL(url);
};

const handleRemove = async (): Promise<void> => {
  menu.value?.hidePopover();
  const target = props.voice;
  const bindings = getVoiceBindings(target.id);
  const bindingHint =
    bindings.length > 0
      ? `当前正被 ${bindings.map((item) => `《${item.dramaTitle}》·${item.characterName}`).join('、')} 使用，删除后这些角色将自动解除音色绑定。`
      : '当前尚未绑定任何有声剧角色。';
  const confirmed = await confirmDialog({
    title: '删除克隆音色',
    message: `确定删除「${target.label}」吗？${bindingHint}删除后 MiniMax 云端将同步移除且原 Voice ID 不可复用。`,
    type: 'danger',
    confirmText: '确认删除',
  });
  if (!confirmed || props.voice !== target || getVoiceActorById(target.id) !== target) return;
  if (player.isTrackActive(target.id)) player.closePlayer();
  deleteClonedVoice(target.id);
  toast.success(`已删除音色「${target.label}」`);
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
