<template>
  <div class="markdown-preview" :class="{ 'markdown-preview--compact': props.compact }">
    <md-preview
      :id="previewId"
      :model-value="props.content"
      theme="dark"
      language="zh-CN"
      :sanitize="sanitizePreview"
      no-mermaid
      no-katex
      no-echarts
      no-highlight
      no-img-zoom-in
    />
  </div>
</template>

<script setup lang="ts">
import { MdPreview } from 'md-editor-v3';
import 'md-editor-v3/lib/preview.css';
import { sanitizePreview } from '@/components/business/markdown-drawer/options';

/**
 * 统一的深色 Markdown 只读渲染组件，用于 book.md 预览与 AI 对话气泡。
 */
interface Props {
  /**
   * 待渲染的 Markdown 原文。
   */
  content: string;
  /**
   * 紧凑模式：用于对话气泡等窄容器，收紧段距与排版节奏。
   */
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), { compact: false });
const previewId = 'md-preview-' + useId();
</script>
