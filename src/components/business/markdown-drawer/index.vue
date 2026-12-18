<template>
  <base-drawer
    v-model="isVisible"
    :size="mode === 'split' ? 1100 : 720"
    :body-padding="false"
    :before-close="handleBeforeClose"
    offset-top="var(--layout-titlebar-height)"
    @open="handleOpen"
    @opened="handleFocus"
    @closed="handleClosed"
    @keydown="handleKeydown"
  >
    <template #header="{ titleId }">
      <div class="markdown-drawer__header">
        <h2 :id="titleId" class="markdown-drawer__title">
          <base-icon icon="FileText" :size="18" aria-hidden="true" />
          <span :title="props.title">{{ props.title }}</span>
        </h2>
        <base-segmented v-model="mode" size="sm" :options="modes" aria-label="Markdown 显示模式" />
      </div>
    </template>

    <div
      ref="body"
      class="markdown-drawer"
      :class="{
        'markdown-drawer--split': mode === 'split',
        'markdown-drawer--preview': mode === 'preview',
        'markdown-drawer--with-player': currentTrack,
      }"
      :tabindex="mode === 'preview' ? 0 : -1"
      role="region"
      :aria-label="mode === 'preview' ? 'Markdown 预览' : 'Markdown 编辑区'"
    >
      <div v-if="mode === 'preview' && !draft.trim()" class="markdown-drawer__empty">
        <base-icon icon="FileText" :size="30" aria-hidden="true" />
        <p>暂无内容</p>
        <base-button size="sm" variant="secondary" @click="mode = 'edit'">开始编辑</base-button>
      </div>
      <markdown-editor
        v-show="mode !== 'preview' || !!draft.trim()"
        ref="editor"
        v-model="draft"
        :mode="mode"
        @save="handleSave"
      />
    </div>

    <template #footer="{ close }">
      <div class="markdown-drawer__status u-tabular">
        <span>{{ draft.length }} 字符</span>
        <span v-if="isDirty" class="markdown-drawer__dirty">未保存</span>
      </div>
      <base-button variant="secondary" @click="close()">{{ isDirty ? '取消' : '关闭' }}</base-button>
      <base-button variant="primary" :disabled="!isDirty" @click="handleSave">保存修改</base-button>
    </template>
  </base-drawer>
</template>

<script setup lang="ts">
import { confirmDialog, useAudioPlayer } from '@/composables';

const { currentTrack } = useAudioPlayer();
const MarkdownEditor = defineAsyncComponent(() => import('./markdown-editor.vue'));

/**
 * 调用方提供文件标题及打开方式，抽屉只维护本次编辑草稿。
 */
interface Props {
  /**
   * 标题栏显示的文档名。
   */
  title?: string;
  /**
   * 直接进入编辑模式，适合尚未填写的文档。
   */
  startEditing?: boolean;
}
const props = withDefaults(defineProps<Props>(), { title: 'Markdown 文档', startEditing: false });
const isVisible = defineModel<boolean>({ required: true });
const content = defineModel<string>('content', { required: true });

/**
 * 确认保存时先更新内容模型，再通知调用方持久化。
 */
interface Emits {
  /**
   * 当前完整 Markdown 原文。
   */
  save: [source: string];
}
const emits = defineEmits<Emits>();

const modes = [
  { label: '预览', value: 'preview', icon: 'Eye' },
  { label: '编辑', value: 'edit', icon: 'Pencil' },
  { label: '分栏', value: 'split', icon: 'Columns2' },
] as const;
const mode = ref<(typeof modes)[number]['value']>('preview');
const editor = useTemplateRef<InstanceType<typeof MarkdownEditor>>('editor');
const body = useTemplateRef<HTMLElement>('body');
const draft = ref('');
const isDirty = computed(() => draft.value !== content.value);
let opener: HTMLElement | null = null;
let confirming = false;

const handleOpen = (): void => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  draft.value = content.value;
  mode.value = props.startEditing || !content.value.trim() ? 'edit' : 'preview';
};

const handleFocus = (): void => {
  if (!isVisible.value) return;
  if (mode.value === 'preview') body.value?.focus({ preventScroll: true });
  else editor.value?.focus();
};

const handleClosed = (): void => {
  opener?.focus({ preventScroll: true });
  opener = null;
};

const handleBeforeClose = async (done: () => void): Promise<void> => {
  if (confirming) return;
  if (isDirty.value) {
    confirming = true;
    const discard = await confirmDialog({
      title: '放弃未保存的修改？',
      message: '关闭后将保留上次保存的内容。',
      type: 'warning',
      confirmText: '放弃修改',
      cancelText: '继续编辑',
    });
    confirming = false;
    if (!discard) {
      handleFocus();
      return;
    }
  }
  done();
};

const handleSave = (): void => {
  if (!isDirty.value || confirming) return;
  content.value = draft.value;
  emits('save', draft.value);
  isVisible.value = false;
};

const handleKeydown = (event: KeyboardEvent): void => {
  if (event.isComposing || event.defaultPrevented || confirming) return;
  if (event.key === 'Tab' && event.currentTarget instanceof HTMLElement) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled):not([tabindex="-1"]), [contenteditable="true"], [tabindex="0"]'
      )
    ).filter((item) => item.getClientRects().length);
    const first = items[0];
    const last = items.at(-1);
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    handleSave();
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
