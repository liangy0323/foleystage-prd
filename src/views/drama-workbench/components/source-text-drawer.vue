<template>
  <base-drawer v-model="visible" title="本集原文快照" :size="480" direction="rtl">
    <div class="source-drawer">
      <div class="source-drawer__meta">
        <div class="source-drawer__meta-row">
          <span class="source-drawer__label">当前来源</span>
          <span class="source-drawer__value">
            {{
              props.episode.sourceChapterTitle
                ? `关联小说 · ${props.episode.sourceChapterTitle}`
                : '手动粘贴 / 本地导入文案'
            }}
          </span>
        </div>
        <div class="source-drawer__meta-row">
          <span class="source-drawer__label">快照字数</span>
          <span class="source-drawer__value u-tabular">{{ draftText.length }} 字</span>
        </div>
      </div>

      <p class="source-drawer__hint">
        本集正文为独立单向快照：在此修改不会反向改动上游小说；若上游小说已重写，可在下方重新拉取最新章节覆盖本集。
      </p>

      <div v-if="props.linkedNovel && props.linkedNovel.chapters.length > 0" class="source-drawer__resync">
        <div class="source-drawer__resync-head">
          <span class="source-drawer__resync-title">从《{{ props.linkedNovel.title }}》重拉最新章节</span>
        </div>
        <div class="source-drawer__resync-controls">
          <base-select v-model="resyncChapterId" :options="chapterOptions" size="sm" placeholder="选择章节" />
          <base-button variant="secondary" size="sm" :disabled="!resyncChapterId" @click="handleResync">
            <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
            重拉覆盖
          </base-button>
        </div>
      </div>

      <div class="source-drawer__editor">
        <label class="source-drawer__editor-label" for="workbench-source-textarea">章节正文内容</label>
        <textarea
          id="workbench-source-textarea"
          v-model="draftText"
          class="source-drawer__textarea"
          placeholder="在此粘贴或修订本集原文，点击下方按钮可重新拆解画本…"
        />
      </div>
    </div>

    <template #footer>
      <div class="source-drawer__footer">
        <base-button variant="secondary" size="sm" @click="visible = false">关闭</base-button>
        <base-button variant="primary" size="sm" :disabled="!draftText.trim()" @click="handleSaveAndReparse">
          <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
          保存并重新拆解画本
        </base-button>
      </div>
    </template>
  </base-drawer>
</template>

<script setup lang="ts">
import { confirmDialog } from '@/composables';
import type { DramaEpisode, NovelProject, SelectOption, SelectValue } from '@/types';

const visible = defineModel<boolean>({ required: true });

interface Props {
  episode: DramaEpisode;
  linkedNovel?: NovelProject;
}

interface Emits {
  reparse: [nextText: string];
  resyncChapter: [chapterId: string];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const draftText = ref('');
const resyncChapterId = ref<SelectValue>(null);

const chapterOptions = computed<SelectOption[]>(() =>
  (props.linkedNovel?.chapters ?? []).map((ch) => ({
    value: ch.id,
    label: ch.title,
    description: `${ch.content.length} 字 · ${ch.updatedAt}`,
  }))
);

watch(
  visible,
  (open) => {
    if (open) {
      draftText.value = props.episode.sourceText;
      resyncChapterId.value = props.episode.sourceChapterId ?? props.linkedNovel?.chapters[0]?.id ?? null;
    }
  },
  { immediate: true }
);

const handleSaveAndReparse = async (): Promise<void> => {
  const confirmed = await confirmDialog({
    title: '保存原文并重新拆解画本？',
    message: 'AI 将基于最新正文重新生成本集台词与音效锚点，并保留当前版本在历史快照中。',
    type: 'warning',
    confirmText: '重新拆解',
  });
  if (!confirmed) return;
  emits('reparse', draftText.value.trim());
  visible.value = false;
};

const handleResync = async (): Promise<void> => {
  if (typeof resyncChapterId.value !== 'string' || !resyncChapterId.value) return;
  const chapter = props.linkedNovel?.chapters.find((c) => c.id === resyncChapterId.value);
  if (!chapter) return;
  const confirmed = await confirmDialog({
    title: '重拉最新章节并重做本集？',
    message: `将从《${props.linkedNovel?.title ?? ''}》重新拉取「${chapter.title}」最新正文覆盖本集快照，并重新拆解画本。`,
    type: 'warning',
    confirmText: '确认重拉',
  });
  if (!confirmed) return;
  emits('resyncChapter', chapter.id);
  visible.value = false;
};
</script>

<style lang="scss" scoped>
.source-drawer {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;

  &__meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px 14px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }

  &__meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: var(--font-size-xs);
  }

  &__label {
    color: var(--text-muted);
  }

  &__value {
    color: var(--text-primary);
    font-weight: 500;
  }

  &__hint {
    font-size: var(--font-size-xs);
    line-height: 1.6;
    color: var(--text-secondary);
  }

  &__resync {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 12px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }

  &__resync-title {
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__resync-controls {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    align-items: center;
  }

  &__editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
    min-height: 260px;
  }

  &__editor-label {
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--text-secondary);
  }

  &__textarea {
    flex: 1;
    width: 100%;
    min-height: 240px;
    padding: 12px 14px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    color: var(--text-primary);
    font-family: inherit;
    font-size: var(--font-size-md);
    line-height: 1.75;
    resize: none;
    outline: none;
    transition: border-color var(--duration-fast) var(--ease-out);

    &:focus {
      border-color: var(--color-primary);
    }
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
}
</style>
