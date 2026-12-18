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
      <aside class="novel-panel chapters-col">
        <header class="novel-panel__head">
          <span class="novel-panel__title">章节目录</span>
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
            :class="{ 'chapter-item--active': activeChapterId === ch.id }"
            @click="activeChapterId = ch.id"
          >
            <span class="chapter-item__title">{{ ch.title }}</span>
            <span class="chapter-item__meta u-tabular">{{ ch.content.length }} 字</span>
          </button>
        </div>
      </aside>

      <!-- 中栏：章节正文写作面 -->
      <section v-if="activeChapter" class="novel-panel writer-col">
        <header class="novel-panel__head">
          <input :value="activeChapter.title" type="text" class="writer-col__title-input" @input="handleTitleInput" />
          <span class="writer-col__hint">此处修改仅保存原小说，不影响已有声剧单集快照</span>
        </header>
        <textarea
          :value="activeChapter.content"
          class="writer-col__textarea"
          placeholder="在这里撰写或用右侧 AI 辅助续写本章小说文案……"
          @input="handleContentInput"
        />
      </section>

      <!-- 右栏：世界观 / 人物卡 / AI 写作助手大框 -->
      <aside class="novel-panel bible-col">
        <header class="novel-panel__head">
          <span class="novel-panel__title">设定与 AI 写作</span>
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
import { useNovelEditor } from './composables/use-novel-editor';

const { novel, activeChapterId, activeChapter, handleAddChapter, handleTitleInput, handleContentInput } =
  useNovelEditor();
</script>

<style lang="scss" src="./index.scss" scoped></style>
