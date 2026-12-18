<template>
  <md-editor
    :id="editorId"
    ref="editor"
    v-model="source"
    theme="dark"
    language="zh-CN"
    placeholder="输入 Markdown 正文…"
    :preview="props.mode !== 'edit'"
    :read-only="props.mode === 'preview'"
    :toolbars="props.mode === 'preview' ? [] : tools"
    :floating-toolbars="[]"
    :footers="[]"
    :sanitize="sanitizePreview"
    no-mermaid
    no-katex
    no-echarts
    no-highlight
    no-img-zoom-in
    no-upload-img
    no-prettier
    @on-save="emits('save')"
  />
</template>

<script setup lang="ts">
import { MdEditor } from 'md-editor-v3';
import type { ExposeParam, ToolbarNames } from 'md-editor-v3';
import { sanitizePreview } from './options';
import 'md-editor-v3/lib/style.css';

/**
 * 通过组件 API 切换视图，保留同一个编辑器实例的选区和撤销历史。
 */
interface Props {
  /**
   * 由抽屉标题栏控制的显示模式。
   */
  mode: 'preview' | 'edit' | 'split';
}
const props = defineProps<Props>();
const source = defineModel<string>({ required: true });

/**
 * 交由抽屉处理文档级操作。
 */
interface Emits {
  /**
   * 编辑器触发保存快捷键。
   */
  save: [];
}
const emits = defineEmits<Emits>();
const editorId = 'markdown-' + useId();
const editor = useTemplateRef<ExposeParam>('editor');
const tools: ToolbarNames[] = [
  'title',
  'bold',
  'italic',
  'strikeThrough',
  '-',
  'unorderedList',
  'orderedList',
  'quote',
  'codeRow',
  'code',
  'table',
  '=',
  'revoke',
  'next',
];

const focus = (): void => {
  if (props.mode !== 'preview') editor.value?.focus();
};

watch(
  [editor, () => props.mode],
  ([instance, mode]) => {
    if (!instance) return;
    if (mode === 'preview') {
      instance.togglePreviewOnly(true);
      return;
    }
    instance.togglePreview(mode === 'split');
    void nextTick(focus);
  },
  { flush: 'post' }
);

defineExpose({ focus });
</script>
