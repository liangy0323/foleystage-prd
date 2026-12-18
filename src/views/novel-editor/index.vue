<template>
  <base-page editor>
    <template #header>
      <base-page-header
        :title="novel?.title ?? $route.meta.title"
        :meta="novel ? `${novel.genre} · ${novel.chapters.length} 章` : undefined"
        back-label="返回小说创作"
        @back="$router.push({ name: 'novels' })"
      />
    </template>

    <div v-if="novel" class="novel-editor">
      <!-- 左栏：章节目录 -->
      <aside class="panel chapters-col">
        <header class="panel__head">
          <span class="panel__title">章节目录</span>
          <button type="button" class="subtle-btn" @click="handleAddChapter">
            <plus :size="13" />
            <span>新章</span>
          </button>
        </header>
        <div class="chapters-col__list">
          <button
            v-for="ch in novel.chapters"
            :key="ch.id"
            type="button"
            class="chapter-item"
            :class="{ 'is-active': activeChapterId === ch.id }"
            @click="activeChapterId = ch.id"
          >
            <span class="chapter-item__title">{{ ch.title }}</span>
            <span class="chapter-item__meta u-tabular">{{ ch.content.length }} 字</span>
          </button>
        </div>
      </aside>

      <!-- 中栏：章节正文写作面 -->
      <section v-if="activeChapter" class="panel writer-col">
        <header class="panel__head">
          <input :value="activeChapter.title" type="text" class="writer-col__title-input" @input="onTitleInput" />
          <span class="writer-col__hint">此处修改仅保存原小说，不影响已有声剧单集快照</span>
        </header>
        <textarea
          :value="activeChapter.content"
          class="writer-col__textarea"
          placeholder="在这里撰写或用右侧 AI 辅助续写本章小说文案……"
          @input="onContentInput"
        />
      </section>

      <!-- 右栏：世界观 / 人物卡 / AI 写作助手大框 -->
      <aside class="panel bible-col">
        <header class="panel__head">
          <span class="panel__title">设定与 AI 写作</span>
          <span class="meta-pill">Gemini / Qwen</span>
        </header>
        <div class="bible-col__body">
          <div class="bible-block">
            <strong>世界观设定</strong>
            <p>{{ novel.worldBible || '暂无世界观说明。' }}</p>
          </div>
          <div class="bible-block">
            <strong>人物卡（{{ novel.characters.length }}）</strong>
            <div v-for="ch in novel.characters" :key="ch.id" class="char-mini">
              <span class="char-mini__dot" :style="{ backgroundColor: ch.color }" />
              <span>{{ ch.name }} · {{ ch.persona }}</span>
            </div>
          </div>
          <div class="bible-block">
            <strong>AI 续写 / 同人魔改助手</strong>
            <p>大框占位：支持大纲生成、按防 OOC 人物卡续写本章或将原著桥段魔改为强冲突对话。</p>
          </div>
        </div>
      </aside>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import { Plus } from '@lucide/vue';

import { useAppStore } from '@/stores/app';

const route = useRoute();
const appStore = useAppStore();

const novelId = computed(() => String(route.params.novelId ?? ''));
const novel = computed(() => appStore.getNovelById(novelId.value));
const activeChapterId = ref('');

watch(
  [novel, () => route.query.chapter],
  ([project, chapterId]) => {
    const chapters = project?.chapters ?? [];
    activeChapterId.value = chapters.find((ch) => ch.id === chapterId)?.id ?? chapters[0]?.id ?? '';
  },
  { immediate: true }
);

const activeChapter = computed(() => novel.value?.chapters.find((item) => item.id === activeChapterId.value));

const handleAddChapter = (): void => {
  if (!novel.value) return;
  const created = appStore.addNovelChapter(novel.value.id);
  if (created) activeChapterId.value = created.id;
};

const onTitleInput = (event: Event): void => {
  if (!novel.value || !activeChapter.value) return;
  appStore.updateNovelChapter(novel.value.id, activeChapter.value.id, {
    title: (event.target as HTMLInputElement).value,
  });
};

const onContentInput = (event: Event): void => {
  if (!novel.value || !activeChapter.value) return;
  appStore.updateNovelChapter(novel.value.id, activeChapter.value.id, {
    content: (event.target as HTMLTextAreaElement).value,
  });
};
</script>

<style lang="scss" scoped>
.novel-editor {
  display: flex;
  flex: 1;
  width: 100%;
  min-width: 0;
  min-height: 0;
  gap: 8px;
}

.panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-radius: var(--radius-md);
  background-color: var(--bg-panel);
  border: 1px solid var(--border-subtle);
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 11px 14px;
    border-bottom: 1px solid var(--border-subtle);
    flex-shrink: 0;
  }

  &__title {
    font-size: var(--font-size-base);
    font-weight: 600;
  }
}

.chapters-col {
  width: 232px;
  flex-shrink: 0;

  &__list {
    flex: 1;
    overflow-y: auto;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
}

.chapter-item {
  width: 100%;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--text-secondary);

  &:hover {
    background-color: var(--bg-nav-hover);
    color: var(--text-primary);
  }

  &.is-active {
    background-color: var(--bg-nav-active);
    color: var(--text-primary);
    font-weight: 600;
  }

  &__title {
    font-size: var(--font-size-md);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__meta {
    font-size: var(--font-size-xs);
    color: var(--text-muted);
  }
}

.writer-col {
  flex: 1;

  &__title-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: var(--font-size-lg);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__hint {
    font-size: var(--font-size-xs);
    color: var(--text-muted);
    white-space: nowrap;
  }

  &__textarea {
    flex: 1;
    width: 100%;
    padding: 18px 22px;
    border: none;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 15px;
    line-height: 1.8;
  }
}

.bible-col {
  width: 310px;
  flex-shrink: 0;

  &__body {
    flex: 1;
    overflow-y: auto;
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
}

.bible-block {
  padding: 12px;
  border-radius: var(--radius-md);
  background-color: var(--bg-field);
  border: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;

  strong {
    font-size: var(--font-size-sm);
  }

  p {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
    line-height: 1.55;
  }
}

.char-mini {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: var(--font-size-xs);
  color: var(--text-secondary);

  &__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
}

.subtle-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border-radius: var(--radius-xs);
  background-color: var(--bg-subtle);
  border: 1px solid var(--border-subtle);
  font-size: var(--font-size-xs);
  color: var(--btn-text);

  &:hover {
    background-color: var(--bg-hover);
    color: var(--btn-text);
  }
}

.meta-pill {
  padding: 2px 7px;
  border-radius: var(--radius-pill);
  background-color: var(--bg-subtle);
  font-size: var(--font-size-xs);
  color: var(--text-muted);
}
</style>
