<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${isEmpty ? 0 : novels.length} 本原创小说`">
        <template #actions>
          <base-button v-if="isEmpty" variant="ghost" size="xs" @click="handleRestoreNovels">恢复示例列表</base-button>
          <template v-else>
            <base-button variant="ghost" size="xs" @click="isPreviewEmpty = true">预览空态</base-button>
            <base-button variant="primary" size="sm" @click="handleCreateNovel">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />新建原创小说
            </base-button>
          </template>
        </template>
      </base-page-header>
    </template>

    <base-empty
      v-if="isEmpty"
      class="novel-hub__empty"
      title="还没有本地原创小说"
      description="从一句灵感出发，写完一本紧凑好听的中短篇原创故事与表演剧本"
    >
      <base-button variant="primary" @click="handleCreateNovel">
        <base-icon icon="Plus" :size="15" aria-hidden="true" />新建原创小说
      </base-button>
    </base-empty>

    <section v-else class="novel-hub" aria-label="本地原创小说列表">
      <div v-if="ideatingRows.length > 0" class="novel-ideas" aria-label="构思中的灵感">
        <div class="novel-ideas__head">
          <span class="novel-ideas__title">
            <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
            <span>构思中的灵感（{{ ideatingRows.length }}）</span>
          </span>
          <span class="novel-ideas__hint">点进去接着聊大纲，建书完成后会自动进入下方正式书架</span>
        </div>

        <ul class="novel-ideas__list">
          <li v-for="item in ideatingRows" :key="item.novel.id" class="novel-idea-item">
            <div class="novel-idea-item__body">
              <div class="novel-idea-item__top">
                <strong class="novel-idea-item__title">{{ item.novel.title }}</strong>
                <span class="novel-idea-item__tag">{{ item.novel.genre }}</span>
                <span class="novel-idea-item__meta u-tabular">{{ item.metaLabel }}</span>
              </div>
              <p class="novel-idea-item__summary">{{ item.summary }}</p>
            </div>

            <div class="novel-idea-item__actions">
              <router-link class="novel-idea-item__resume" :to="item.resumeRoute">
                <span>继续聊</span>
                <base-icon icon="ArrowRight" :size="13" aria-hidden="true" />
              </router-link>
              <base-button
                size="xs"
                variant="icon"
                title="删除构思草稿"
                aria-label="删除构思草稿"
                @click="handleDeleteIdeating(item.novel)"
              >
                <base-icon icon="Trash2" :size="13" aria-hidden="true" />
              </base-button>
            </div>
          </li>
        </ul>
      </div>

      <div class="novel-hub__tools">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          aria-label="搜索原创小说"
          placeholder="搜索书名、故事核或章节标题"
        >
          <template #prefix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
        </base-input>

        <base-select v-model="genreFilter" class="novel-hub__filter" :options="genreOptions" :dropdown-min-width="136">
          <template #selected="{ option }">
            <span class="novel-hub__filter-label">
              <base-icon icon="ListFilter" :size="16" aria-hidden="true" />
              {{ option.label }}
            </span>
          </template>
        </base-select>
      </div>

      <base-empty v-if="!rows.length" class="novel-hub__empty" size="sm" title="没有找到匹配的原创小说">
        <base-button variant="secondary" size="sm" @click="handleResetFilters">查看全部小说</base-button>
      </base-empty>

      <ul v-else class="novel-hub__list">
        <li
          v-for="{
            novel,
            wordCountLabel,
            writtenCount,
            finalCount,
            latestChapterHeading,
            detailRoute,
            editorRoute,
          } in rows"
          :key="novel.id"
          class="novel-row"
        >
          <base-poster class="novel-row__cover" :src="novel.coverUrl" :fallback="projectAvatar(novel.id)" />

          <div class="novel-row__body">
            <div class="novel-row__head">
              <router-link class="novel-row__title" :to="detailRoute" :title="novel.title">
                {{ novel.title }}
              </router-link>
              <span class="novel-row__genre">{{ novel.genre }}</span>
            </div>

            <div class="novel-row__meta u-tabular">
              <span class="novel-row__chapter" :title="latestChapterHeading">
                {{ latestChapterHeading || '尚未新建章节' }}
              </span>
              <span>已写 {{ writtenCount }}/{{ novel.chapters.length }} 章（定稿 {{ finalCount }}）</span>
              <span>{{ wordCountLabel }}</span>
              <span>{{ novel.updatedAt }}</span>
            </div>
          </div>

          <router-link class="novel-row__action" :to="editorRoute">
            继续写作<base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
          </router-link>

          <novel-actions :novel="novel" @export="handleExportNovel" />
        </li>
      </ul>
    </section>
  </base-page>
</template>

<script setup lang="ts">
import NovelActions from './components/novel-actions/index.vue';
import { useNovelList } from './composables/use-novel-list';
import { projectAvatar } from '@/utils';

const {
  novels,
  ideatingRows,
  isPreviewEmpty,
  isEmpty,
  keyword,
  genreFilter,
  genreOptions,
  rows,
  handleResetFilters,
  handleRestoreNovels,
  handleCreateNovel,
  handleDeleteIdeating,
  handleExportNovel,
} = useNovelList();
</script>

<style lang="scss" src="./index.scss" scoped></style>
