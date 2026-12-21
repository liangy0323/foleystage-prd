<template>
  <base-page>
    <template #header>
      <base-page-header title="小说详情" back-label="返回原创小说" @back="router.push({ name: 'novels' })" />
    </template>

    <div class="novel-detail" :class="{ 'novel-detail--with-player': currentTrack }">
      <div v-if="!novel" class="novel-detail__missing">
        <base-empty title="未找到这部原创小说" description="该作品可能已被删除或链接失效">
          <base-button variant="secondary" @click="router.push({ name: 'novels' })">返回原创小说列表</base-button>
        </base-empty>
      </div>

      <template v-else>
        <novel-hero
          :key="novel.id"
          :novel="novel"
          :word-count-label="totalWordsLabel"
          :final-count="finalChapterCount"
          @write="handleContinueWriting"
          @export="handleExportNovel"
        />

        <section class="novel-body">
          <header class="novel-bar">
            <div class="novel-bar__tabs" role="tablist" aria-label="小说详情分区" @keydown="handleOptionNavigation">
              <button
                v-for="tab in tabOptions"
                :id="'novel-tab-' + tab.value"
                :key="tab.value"
                class="novel-bar__tab"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.value"
                aria-controls="novel-content"
                :tabindex="activeTab === tab.value ? 0 : -1"
                @click="activeTab = tab.value"
              >
                {{ tab.label
                }}<span v-if="tab.count !== undefined" class="novel-bar__count u-tabular">{{ tab.count }}</span>
              </button>
            </div>

            <base-button v-if="activeTab === 'chapters'" variant="primary" size="sm" @click="handleAddChapter">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />
              <span>新建章节</span>
            </base-button>
            <base-button v-else-if="activeTab === 'book'" variant="secondary" size="sm" @click="handleExportPlan">
              <base-icon icon="Download" :size="14" aria-hidden="true" />
              <span>导出 book.md 与大纲</span>
            </base-button>
          </header>

          <div id="novel-content" class="novel-body__panel" role="tabpanel" :aria-labelledby="'novel-tab-' + activeTab">
            <!-- Tab 1：章节列表（按钮与操作对齐正式项目） -->
            <template v-if="activeTab === 'chapters'">
              <base-empty
                v-if="chapterRows.length === 0"
                class="novel-body__empty"
                title="还没有章节"
                description="新建第一章，进入三栏单集编写台开始与 AI 共创正文与有声剧剧本"
              >
                <base-button variant="primary" @click="handleAddChapter">
                  <base-icon icon="Plus" :size="15" aria-hidden="true" />
                  <span>新建第一章</span>
                </base-button>
              </base-empty>

              <ul v-else class="novel-ch-list">
                <li
                  v-for="{ chapter, heading, status, wordCount, hasScript, hint } in chapterRows"
                  :key="chapter.id"
                  class="novel-ch-row"
                >
                  <div class="novel-ch-row__main" @click="handleOpenChapter(chapter.id)">
                    <div class="novel-ch-row__top">
                      <strong class="novel-ch-row__title">{{ heading }}</strong>
                      <span class="novel-ch-row__status" :class="`novel-ch-row__status--${status.code}`">
                        {{ status.label }}
                      </span>
                      <span v-if="hasScript" class="novel-ch-row__script-tag">已生成剧本</span>
                    </div>
                    <p class="novel-ch-row__hint">{{ hint }}</p>
                    <div class="novel-ch-row__meta u-tabular">
                      <span>{{ wordCount.toLocaleString('zh-CN') }} 字</span>
                      <span>{{ chapter.updatedAt }}</span>
                    </div>
                  </div>

                  <div class="novel-ch-row__actions">
                    <button type="button" class="novel-ch-row__enter" @click="handleOpenChapter(chapter.id)">
                      <span>{{ status.code === 'empty' ? '开始写作' : '继续写作' }}</span>
                      <base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
                    </button>
                    <base-button
                      size="xs"
                      variant="icon"
                      title="导出本章 Markdown"
                      aria-label="导出本章 Markdown"
                      @click="handleExportChapter(chapter)"
                    >
                      <base-icon icon="Download" :size="14" aria-hidden="true" />
                    </base-button>
                    <base-button
                      size="xs"
                      variant="icon"
                      :disabled="novel.chapters.length <= 1"
                      title="删除章节"
                      aria-label="删除章节"
                      @click="handleDeleteChapter(chapter)"
                    >
                      <base-icon icon="Trash2" :size="14" aria-hidden="true" />
                    </base-button>
                  </div>
                </li>
              </ul>
            </template>

            <!-- Tab 2：角色与音色绑定（设计或从统一三 Tab 声库选用，转有声剧自动继承） -->
            <div v-else-if="activeTab === 'cast'" class="novel-cast-pane">
              <p class="novel-cast-pane__tip">
                <base-icon icon="Info" :size="14" aria-hidden="true" />
                <span>
                  在此为角色设计或选定的音色会自动落库「音色设计」全局声库，并在后续新建有声剧关联《{{
                    novel.title
                  }}》时自动带出。
                </span>
              </p>

              <ul class="novel-cast-list">
                <li v-for="ch in novel.characters" :key="ch.id" class="novel-cast-row">
                  <div class="novel-cast-row__info">
                    <div class="novel-cast-row__head">
                      <span class="novel-cast-row__dot" :style="{ backgroundColor: ch.color }" aria-hidden="true" />
                      <strong>{{ ch.name }}</strong>
                      <span v-if="ch.relations" class="novel-cast-row__rel">{{ ch.relations }}</span>
                    </div>
                    <p class="novel-cast-row__persona">
                      {{ ch.persona }}{{ ch.voiceHabits ? ` · 口癖与声线：${ch.voiceHabits}` : '' }}
                    </p>
                  </div>

                  <div class="novel-cast-row__voice">
                    <voice-trigger :label="getBoundVoice(ch.voiceId)?.label" @click="handleOpenVoicePicker(ch)" />
                    <base-button
                      variant="secondary"
                      size="sm"
                      :disabled="!getBoundVoice(ch.voiceId)"
                      :aria-label="isCharVoicePlaying(ch) ? '暂停试听' : '试听已绑音色'"
                      @click="handlePreviewCharVoice(ch)"
                    >
                      <base-icon :icon="isCharVoicePlaying(ch) ? 'Pause' : 'Play'" :size="14" aria-hidden="true" />
                    </base-button>
                    <base-button variant="secondary" size="sm" @click="handleOpenVoiceDesign(ch)">
                      <base-icon icon="AudioLines" :size="13" aria-hidden="true" />
                      <span>设计声音</span>
                    </base-button>
                  </div>
                </li>
              </ul>
            </div>

            <!-- Tab 3：作品大纲（book.md 预览与原文） -->
            <div v-else class="novel-book-pane">
              <div class="novel-book-pane__head">
                <div class="novel-book-pane__meta">
                  <base-icon icon="BookOpenText" :size="16" aria-hidden="true" />
                  <strong>book.md</strong>
                  <span class="novel-book-pane__path">{{ novel.bookMdPath }}</span>
                </div>

                <div class="novel-book-pane__controls">
                  <template v-if="isBookSourceDirty">
                    <base-button variant="ghost" size="sm" @click="handleResetBookSource">还原</base-button>
                    <base-button variant="primary" size="sm" @click="handleSaveBookSource">保存修改</base-button>
                  </template>
                  <base-segmented
                    v-model="bookViewMode"
                    size="sm"
                    :options="bookViewOptions"
                    aria-label="book.md 视图切换"
                  />
                </div>
              </div>

              <div v-if="bookViewMode === 'preview'" class="novel-book-pane__preview">
                <markdown-preview :content="bookSourceDraft" />
              </div>
              <textarea
                v-else
                v-model="bookSourceDraft"
                rows="22"
                class="novel-book-pane__editor"
                spellcheck="false"
                aria-label="book.md 原文编辑"
              />
            </div>
          </div>
        </section>

        <voice-picker-dialog
          v-model="isVoicePickerOpen"
          :selected-voice-id="activeChar?.voiceId"
          :character-name="activeChar?.name"
          @select="handleVoiceSelected"
        />

        <voice-design-dialog
          v-model="isVoiceDesignOpen"
          :initial-label="activeChar ? `${activeChar.name} · 定制声线` : ''"
          :initial-prompt="activeChar ? buildSuggestedVoicePrompt(activeChar, novel.genre) : ''"
          :initial-gender="activeChar ? inferGender(activeChar) : 'female'"
          :initial-age-group="activeChar ? inferAge(activeChar) : 'young'"
          :novel-id="novel.id"
          :novel-title="novel.title"
          :character-id="activeChar?.id"
          :character-name="activeChar?.name"
        />
      </template>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import MarkdownPreview from '@/components/business/markdown-preview/index.vue';
import VoiceDesignDialog from '@/components/business/voice-design-dialog/index.vue';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import VoiceTrigger from '@/components/business/voice-trigger/index.vue';
import { handleOptionNavigation } from '@/utils';
import NovelHero from './components/novel-hero/index.vue';
import { useNovelDetail } from './composables/use-novel-detail';

const {
  router,
  novel,
  currentTrack,
  activeTab,
  tabOptions,
  bookViewMode,
  bookViewOptions,
  bookSourceDraft,
  isBookSourceDirty,
  totalWordsLabel,
  finalChapterCount,
  chapterRows,
  isVoicePickerOpen,
  isVoiceDesignOpen,
  activeChar,
  inferGender,
  inferAge,
  buildSuggestedVoicePrompt,
  getBoundVoice,
  isCharVoicePlaying,
  handleContinueWriting,
  handleOpenChapter,
  handleAddChapter,
  handleDeleteChapter,
  handleExportChapter,
  handleExportNovel,
  handleExportPlan,
  handleOpenVoicePicker,
  handleOpenVoiceDesign,
  handleVoiceSelected,
  handlePreviewCharVoice,
  handleSaveBookSource,
  handleResetBookSource,
} = useNovelDetail();
</script>

<style lang="scss" src="./index.scss" scoped></style>
