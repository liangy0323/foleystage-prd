<template>
  <base-page editor>
    <template #header>
      <base-page-header
        :title="novel?.title ?? $route.meta.title"
        :meta="novel ? `${novel.genre} · ${novel.chapters.length} 章 · ${saveStatusText}` : undefined"
        back-label="返回小说详情"
        @back="handleBackToDetail"
      >
        <template v-if="novel" #actions>
          <base-button
            v-if="novelSaveStatus === 'error'"
            size="xs"
            variant="danger"
            :title="novelSaveError || '本地保存失败，点击重试'"
            @click="handleRetrySave"
          >
            <base-icon icon="AlertTriangle" :size="13" aria-hidden="true" />
            <span>重试保存</span>
          </base-button>

          <base-button size="sm" variant="ghost" @click="handleOpenBookDrawer">
            <base-icon icon="BookOpenText" :size="14" aria-hidden="true" />
            <span>book.md 设定</span>
          </base-button>

          <base-button
            size="sm"
            variant="icon"
            title="导出与更多操作"
            aria-label="导出与更多操作"
            :popovertarget="moreMenuId"
          >
            <base-icon icon="Ellipsis" :size="16" aria-hidden="true" />
          </base-button>

          <div :id="moreMenuId" ref="moreMenu" class="novel-more-menu" popover="auto">
            <button type="button" @click="handleMenuAction(() => handleExportNovel('md'))">
              <base-icon icon="Download" :size="14" aria-hidden="true" />
              <span>导出正文 Markdown</span>
            </button>
            <button type="button" @click="handleMenuAction(() => handleExportNovel('txt'))">
              <base-icon icon="FileText" :size="14" aria-hidden="true" />
              <span>导出纯文本 TXT</span>
            </button>
            <button type="button" @click="handleMenuAction(handleExportPlan)">
              <base-icon icon="Compass" :size="14" aria-hidden="true" />
              <span>导出 book.md 与大纲</span>
            </button>
          </div>
        </template>
      </base-page-header>
    </template>

    <div v-if="novel" class="novel-stage">
      <!-- 左栏：章节列表（清晰三态标识 + 行尾「⋯」按状态动态下拉菜单） -->
      <aside v-if="isChaptersOpen" class="novel-sidebar" aria-label="单集章节目录">
        <header class="novel-sidebar__head">
          <span class="novel-sidebar__title">单集目录</span>
          <div class="novel-sidebar__tools">
            <base-button size="xs" variant="secondary" @click="handleAddChapter">
              <base-icon icon="Plus" :size="12" aria-hidden="true" />
              <span>新章</span>
            </base-button>
            <base-button
              size="xs"
              variant="icon"
              title="收起目录"
              aria-label="收起目录"
              @click="isChaptersOpen = false"
            >
              <base-icon icon="PanelLeftClose" :size="14" aria-hidden="true" />
            </base-button>
          </div>
        </header>

        <div class="novel-sidebar__list">
          <div
            v-for="chapter in novel.chapters"
            :key="chapter.id"
            class="novel-ch"
            :class="{ 'novel-ch--active': activeChapterId === chapter.id }"
          >
            <button type="button" class="novel-ch__btn" @click="handleSelectChapter(chapter.id)">
              <span class="novel-ch__title">{{ formatChapterHeading(chapter.index, chapter.title) }}</span>
              <span class="novel-ch__meta u-tabular">
                <span>{{ countNovelChars(chapter.content).toLocaleString('zh-CN') }} 字</span>
                <span class="novel-ch__status" :class="`novel-ch__status--${getChapterDisplayStatus(chapter).code}`">
                  {{ getChapterDisplayStatus(chapter).label }}
                </span>
              </span>
            </button>

            <button
              type="button"
              class="novel-ch__more"
              :aria-label="`${formatChapterHeading(chapter.index, chapter.title)}更多操作`"
              :popovertarget="`ch-menu-${chapter.id}`"
            >
              <base-icon icon="Ellipsis" :size="14" aria-hidden="true" />
            </button>

            <div :id="`ch-menu-${chapter.id}`" class="novel-ch-menu" popover="auto">
              <!-- 未开始：AI 帮写 · 删除 -->
              <template v-if="getChapterDisplayStatus(chapter).code === 'empty'">
                <button type="button" @click="handleRowMenuAction(chapter.id, () => handleAiWriteChapter(chapter))">
                  <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
                  <span>AI 帮写</span>
                </button>
              </template>

              <!-- 草稿：定稿 · AI 重写 · 删除 -->
              <template v-else-if="getChapterDisplayStatus(chapter).code === 'draft'">
                <button type="button" @click="handleRowMenuAction(chapter.id, () => handleFinalizeChapter(chapter))">
                  <base-icon icon="CheckCircle2" :size="13" aria-hidden="true" />
                  <span>定稿</span>
                </button>
                <button type="button" @click="handleRowMenuAction(chapter.id, () => handleAiRewriteChapter(chapter))">
                  <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
                  <span>AI 重写</span>
                </button>
              </template>

              <!-- 定稿（含定稿后修改）：重写剧本 · 删除 -->
              <template v-else>
                <button type="button" @click="handleRowMenuAction(chapter.id, () => handleRewriteScript(chapter))">
                  <base-icon icon="AudioLines" :size="13" aria-hidden="true" />
                  <span>重写剧本</span>
                </button>
              </template>

              <button
                type="button"
                class="novel-ch-menu__danger"
                :disabled="novel.chapters.length <= 1"
                @click="handleRowMenuAction(chapter.id, () => handleDeleteChapter(chapter))"
              >
                <base-icon icon="Trash2" :size="13" aria-hidden="true" />
                <span>删除</span>
              </button>
            </div>
          </div>
        </div>

        <footer class="novel-sidebar__foot u-tabular">
          <span>全书 {{ formatNovelWordCount(totalBookWords) }}</span>
        </footer>
      </aside>

      <!-- 中央 700px 稿纸 / 剧本双 Tab 区 -->
      <main v-if="activeChapter" class="novel-paper">
        <header class="novel-paper__top">
          <div class="novel-paper__top-left">
            <base-button
              v-if="!isChaptersOpen"
              size="xs"
              variant="icon"
              title="展开单集目录"
              aria-label="展开单集目录"
              @click="isChaptersOpen = true"
            >
              <base-icon icon="PanelLeftOpen" :size="14" aria-hidden="true" />
            </base-button>

            <!-- 定稿生成剧本后出现「原文 / 剧本」切换 Tab -->
            <div v-if="hasScriptTab" class="novel-tab-switch" role="tablist" aria-label="原文与剧本切换">
              <button
                type="button"
                role="tab"
                class="novel-tab-switch__btn"
                :class="{ 'novel-tab-switch__btn--active': activeTab === 'prose' }"
                :aria-selected="activeTab === 'prose'"
                @click="activeTab = 'prose'"
              >
                <base-icon icon="Feather" :size="13" aria-hidden="true" />
                <span>原文</span>
              </button>
              <button
                type="button"
                role="tab"
                class="novel-tab-switch__btn"
                :class="{ 'novel-tab-switch__btn--active': activeTab === 'script' }"
                :aria-selected="activeTab === 'script'"
                @click="activeTab = 'script'"
              >
                <base-icon icon="AudioLines" :size="13" aria-hidden="true" />
                <span>剧本（{{ activeChapter.script?.cues.length ?? 0 }} 条）</span>
              </button>
            </div>

            <span class="novel-paper__state" :class="`novel-paper__state--${activeChapterState.code}`">
              {{ activeChapterState.label }}
            </span>

            <span v-if="isWritingStream" class="novel-paper__streaming">
              <base-spark-loading :size="14" :label="streamStatusLabel" />
              <span>{{ streamStatusLabel }}</span>
              <base-button size="xs" variant="ghost" @click="stopStreamTimer">停止</base-button>
            </span>
          </div>

          <div class="novel-paper__top-right">
            <base-select
              v-if="versionOptions.length > 0 && activeTab === 'prose'"
              :model-value="null"
              class="novel-history-select"
              size="sm"
              :options="versionOptions"
              :dropdown-min-width="260"
              placeholder="历史版本"
              aria-label="选择历史版本回退"
              @update:model-value="handlePickVersion"
            >
              <template #selected>
                <span class="novel-history-trigger">
                  <base-icon icon="History" :size="13" aria-hidden="true" />
                  <span>历史版本（{{ versionOptions.length }}）</span>
                </span>
              </template>
            </base-select>

            <base-button v-if="!isPartnerOpen" size="xs" variant="secondary" @click="isPartnerOpen = true">
              <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
              <span>打开 AI 搭档</span>
            </base-button>
          </div>
        </header>

        <div class="novel-paper__scroll">
          <div class="novel-sheet">
            <div class="novel-sheet__head">
              <span class="novel-sheet__idx u-tabular">第 {{ activeChapter.index }} 章 ·</span>
              <input
                :value="activeChapter.title"
                type="text"
                class="novel-sheet__title"
                aria-label="章节标题"
                placeholder="输入本章标题"
                @input="handleTitleInput"
              />
            </div>

            <!-- Tab A：原文视图（未开始引导卡 / 草稿与定稿直写区，无采纳中间流） -->
            <template v-if="activeTab === 'prose'">
              <div v-if="activeChapterState.code === 'final-edited'" class="novel-edited-banner" role="status">
                <div class="novel-edited-banner__copy">
                  <base-icon icon="AlertTriangle" :size="14" aria-hidden="true" />
                  <span>本章原文在定稿后已有改动，点击底部「再次定稿」确认后将按最新原文重生成剧本。</span>
                </div>
                <base-button size="xs" variant="primary" @click="handleFinalizeChapter()">再次定稿</base-button>
              </div>

              <!-- 未开始态：与正式仓库一致的极简 AI 帮写引导卡 -->
              <section
                v-if="activeChapterState.code === 'empty' && !isWritingStream"
                class="novel-blank-guide"
                aria-label="空章起草引导"
              >
                <div class="novel-blank-guide__copy">
                  <strong>这一集还没开始动笔</strong>
                  <span
                    >可以直接在下方手写，或点击右侧按钮由 AI 结合 book.md
                    直接起草初稿（无繁琐采纳步骤，历史版本全程留痕）。</span
                  >
                </div>
                <base-button variant="primary" size="sm" @click="handleAiWriteChapter()">
                  <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
                  <span>让 AI 帮我写这一章</span>
                </base-button>
              </section>

              <textarea
                :value="activeChapter.content"
                class="novel-sheet__body"
                aria-label="章节原文"
                placeholder="直接在这里开始写作，或在右侧与 AI 编剧搭档对话共创……"
                @input="handleContentInput"
              />
            </template>

            <!-- Tab B：有声剧剧本视图（仅定稿生成剧本后可见，严格单向保护原文） -->
            <novel-script-view
              v-else-if="activeChapter.script"
              :script="activeChapter.script"
              :characters="novel.characters"
              @update-cue="handleUpdateCueField"
              @rewrite-script="handleRewriteScript()"
            />
          </div>
        </div>

        <footer class="novel-paper__foot">
          <span class="novel-paper__stat u-tabular">
            本章 {{ activeChapterWordCount.toLocaleString('zh-CN') }} 字 · 版本 v{{ activeChapter.revision ?? 1 }}
          </span>

          <div class="novel-paper__actions">
            <template v-if="activeTab === 'prose'">
              <!-- 未开始：AI 帮写 -->
              <base-button
                v-if="activeChapterState.code === 'empty'"
                size="sm"
                variant="primary"
                :disabled="isWritingStream"
                @click="handleAiWriteChapter()"
              >
                <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
                <span>AI 帮我写</span>
              </base-button>

              <!-- 草稿 / 定稿原文：重写 + 定稿（或再次定稿） -->
              <template v-else>
                <base-button
                  size="sm"
                  variant="secondary"
                  :disabled="isWritingStream"
                  @click="handleAiRewriteChapter()"
                >
                  <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
                  <span>重写</span>
                </base-button>
                <base-button size="sm" variant="primary" :disabled="isWritingStream" @click="handleFinalizeChapter()">
                  <base-icon icon="CheckCircle2" :size="13" aria-hidden="true" />
                  <span>{{ hasScriptTab ? '再次定稿' : '定稿' }}</span>
                </base-button>
              </template>
            </template>

            <template v-else>
              <base-button size="sm" variant="secondary" @click="handleRewriteScript()">
                <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
                <span>重写剧本</span>
              </base-button>
            </template>
          </div>
        </footer>
      </main>

      <!-- 右栏：双作用域硬隔离的 AI 搭档面板 -->
      <novel-partner-panel
        v-if="isPartnerOpen && activeChapter"
        v-model:input="activePartnerInput"
        :scope="activeTab"
        :messages="activePartnerMessages"
        :typing="isPartnerTyping"
        :thinking-label="thinkingLabel"
        @send="handleSendPartnerMessage"
        @clear="handleClearPartnerChat"
        @close="isPartnerOpen = false"
      />
    </div>

    <base-empty v-else title="未找到这部原创小说" description="可能已被移除或链接失效，请返回原创小说列表重新选择。">
      <base-button variant="primary" @click="$router.push({ name: 'novels' })">返回原创小说</base-button>
    </base-empty>

    <markdown-drawer
      v-model="isBookDrawerOpen"
      v-model:content="notesDraft"
      :title="novel ? `《${novel.title}》自由设定与笔记（同步至 book.md）` : 'book.md 档案'"
      @save="handleSaveNotesDrawer"
    />
  </base-page>
</template>

<script setup lang="ts">
import MarkdownDrawer from '@/components/business/markdown-drawer/index.vue';
import type { SelectValue } from '@/types';
import NovelPartnerPanel from './components/novel-partner-panel/index.vue';
import NovelScriptView from './components/novel-script-view/index.vue';
import { useNovelEditor } from './composables/use-novel-editor';

const moreMenuId = useId();
const moreMenu = useTemplateRef<HTMLElement>('moreMenu');

const {
  novel,
  activeChapterId,
  activeChapter,
  activeChapterState,
  activeTab,
  hasScriptTab,
  activeChapterWordCount,
  totalBookWords,
  novelSaveStatus,
  novelSaveError,
  saveStatusText,
  isChaptersOpen,
  isPartnerOpen,
  isBookDrawerOpen,
  notesDraft,
  isWritingStream,
  streamStatusLabel,
  versionOptions,
  activePartnerMessages,
  activePartnerInput,
  isPartnerTyping,
  thinkingLabel,
  formatChapterHeading,
  formatNovelWordCount,
  getChapterDisplayStatus,
  countNovelChars,
  stopStreamTimer,
  handleSelectChapter,
  handleAddChapter,
  handleDeleteChapter,
  handleTitleInput,
  handleContentInput,
  handleAiWriteChapter,
  handleAiRewriteChapter,
  handleFinalizeChapter,
  handleRewriteScript,
  handleRestoreHistoryVersion,
  handleUpdateCueField,
  handleSendPartnerMessage,
  handleClearPartnerChat,
  handleOpenBookDrawer,
  handleSaveNotesDrawer,
  handleExportNovel,
  handleExportPlan,
  handleBackToDetail,
  handleRetrySave,
} = useNovelEditor();

const handleMenuAction = (action: () => void): void => {
  moreMenu.value?.hidePopover();
  action();
};

const handleRowMenuAction = (chapterId: string, action: () => void | Promise<void>): void => {
  const el = document.getElementById(`ch-menu-${chapterId}`) as HTMLElement | null;
  el?.hidePopover?.();
  void action();
};

const handlePickVersion = (val: SelectValue): void => {
  if (typeof val === 'string') {
    void handleRestoreHistoryVersion(val);
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
