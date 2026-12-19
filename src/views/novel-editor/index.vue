<template>
  <base-page editor>
    <template #header>
      <base-page-header
        :title="novel?.title ?? $route.meta.title"
        :meta="novel ? `${novel.genre} · ${novel.chapters.length} 章 · ${saveStatusText}` : undefined"
        back-label="返回小说创作"
        @back="$router.push({ name: 'novels' })"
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

          <base-button
            size="sm"
            variant="ghost"
            :aria-pressed="isReadingAloud"
            title="使用本机中文语音朗读本章，听出书面腔"
            @click="handleToggleReadAloud"
          >
            <base-icon :icon="isReadingAloud ? 'Square' : 'Volume2'" :size="14" aria-hidden="true" />
            <span>{{ isReadingAloud ? '停止朗读' : '朗读本章' }}</span>
          </base-button>

          <label class="novel-director-toggle" title="关闭时默认整章流式生成；开启后切换为逐段共写模式">
            <base-switch v-model="isDirectorMode" aria-label="开启导演模式" />
            <span>导演模式</span>
          </label>

          <base-button
            size="sm"
            variant="secondary"
            :aria-pressed="isAssistantOpen"
            @click="isAssistantOpen = !isAssistantOpen"
          >
            <base-icon :icon="isAssistantOpen ? 'PanelRightClose' : 'PanelRightOpen'" :size="14" aria-hidden="true" />
            <span>设定与体检</span>
            <span v-if="warningCount > 0" class="novel-header-badge u-tabular">{{ warningCount }}</span>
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
              <span>导出 Markdown</span>
            </button>
            <button type="button" @click="handleMenuAction(() => handleExportNovel('txt'))">
              <base-icon icon="FileText" :size="14" aria-hidden="true" />
              <span>导出纯文本 TXT</span>
            </button>
            <button type="button" @click="handleMenuAction(handleExportPlan)">
              <base-icon icon="Compass" :size="14" aria-hidden="true" />
              <span>导出全书大纲规划</span>
            </button>
            <button type="button" @click="handleMenuAction(handleOpenBookDrawer)">
              <base-icon icon="BookOpenText" :size="14" aria-hidden="true" />
              <span>编辑自由设定笔记</span>
            </button>
            <button type="button" @click="handleMenuAction(handleSaveManualSnapshot)">
              <base-icon icon="History" :size="14" aria-hidden="true" />
              <span>保存当前版本快照</span>
            </button>
            <button v-if="linkedDramas.length > 0" type="button" @click="handleMenuAction(handleOpenLinkedDrama)">
              <base-icon icon="ArrowUpRight" :size="14" aria-hidden="true" />
              <span>打开关联有声剧（{{ linkedDramas.length }}）</span>
            </button>
          </div>

          <base-button size="sm" variant="primary" @click="handleConvertToDrama">
            <base-icon icon="Headphones" :size="14" aria-hidden="true" />
            <span>转为有声剧</span>
          </base-button>
        </template>
      </base-page-header>
    </template>

    <div v-if="novel" class="novel-stage">
      <!-- 左栏：顶部「全书大纲」入口 + 下方纯线性章节目录 -->
      <aside v-if="isChaptersOpen" class="novel-chapters" aria-label="大纲与章节目录">
        <header class="novel-chapters__head">
          <span class="novel-chapters__title">大纲与章节</span>
          <div class="novel-chapters__tools">
            <base-button size="xs" variant="secondary" @click="handleAddChapter">
              <base-icon icon="Plus" :size="12" aria-hidden="true" />
              <span>新章</span>
            </base-button>
            <base-button
              size="xs"
              variant="icon"
              title="收起章节目录"
              aria-label="收起章节目录"
              @click="isChaptersOpen = false"
            >
              <base-icon icon="PanelLeftClose" :size="14" aria-hidden="true" />
            </base-button>
          </div>
        </header>

        <div class="novel-chapters__outline-wrap">
          <button
            type="button"
            class="novel-outline-entry"
            :class="{ 'novel-outline-entry--active': viewMode === 'outline' }"
            @click="handleSwitchViewMode('outline')"
          >
            <base-icon icon="Compass" :size="14" aria-hidden="true" />
            <span>全书大纲</span>
            <span v-if="outlineAlertCount > 0" class="novel-outline-entry__alert u-tabular">
              {{ outlineAlertCount }}
            </span>
            <span v-else class="novel-outline-entry__count u-tabular">{{ novel.chapters.length }} 章</span>
          </button>
        </div>

        <div class="novel-chapters__list">
          <div
            v-for="chapter in novel.chapters"
            :key="chapter.id"
            class="novel-chapter-row"
            :class="{ 'novel-chapter-row--active': viewMode === 'editor' && activeChapterId === chapter.id }"
          >
            <button type="button" class="novel-chapter-row__btn" @click="handleSelectChapter(chapter.id)">
              <span class="novel-chapter-row__title">{{ formatChapterHeading(chapter.index, chapter.title) }}</span>
              <span class="novel-chapter-row__meta u-tabular">
                <span>{{ countNovelChars(chapter.content).toLocaleString('zh-CN') }} 字</span>
                <span
                  class="novel-chapter-row__status"
                  :class="`novel-chapter-row__status--${getChapterDisplayStatus(chapter).code}`"
                >
                  {{ getChapterDisplayStatus(chapter).label }}
                </span>
                <span
                  v-if="driftMap[chapter.id] || chapter.outlineStale"
                  class="novel-chapter-row__dot"
                  title="本章正文与大纲存在差异"
                />
              </span>
            </button>
            <button
              v-if="novel.chapters.length > 1"
              type="button"
              class="novel-chapter-row__delete"
              :title="`删除 ${formatChapterHeading(chapter.index, chapter.title)}`"
              :aria-label="`删除 ${formatChapterHeading(chapter.index, chapter.title)}`"
              @click.stop="handleDeleteChapter(chapter)"
            >
              <base-icon icon="Trash2" :size="13" aria-hidden="true" />
            </button>
          </div>
        </div>

        <footer class="novel-chapters__foot u-tabular">
          <span>全书 {{ formatNovelWordCount(totalBookWords) }}</span>
          <button type="button" class="novel-chapters__book-link" @click="handleOpenAssistant('book')">
            <span>book.md</span>
            <base-icon icon="ArrowUpRight" :size="12" aria-hidden="true" />
          </button>
        </footer>
      </aside>

      <!-- 中栏：全书大纲 / 章节正文 无损双透镜 -->
      <section class="novel-canvas" :aria-label="viewMode === 'outline' ? '全书大纲视图' : '章节正文写作区'">
        <header class="novel-canvas__top">
          <div class="novel-canvas__top-left">
            <base-button
              v-if="!isChaptersOpen"
              size="xs"
              variant="icon"
              title="展开章节目录"
              aria-label="展开章节目录"
              @click="isChaptersOpen = true"
            >
              <base-icon icon="PanelLeftOpen" :size="14" aria-hidden="true" />
            </base-button>

            <div class="novel-lens-switch" role="tablist" aria-label="主画布视图切换">
              <button
                type="button"
                role="tab"
                class="novel-lens-switch__btn"
                :class="{ 'novel-lens-switch__btn--active': viewMode === 'editor' }"
                :aria-selected="viewMode === 'editor'"
                @click="handleSwitchViewMode('editor')"
              >
                <base-icon icon="Feather" :size="13" aria-hidden="true" />
                <span>章节正文</span>
              </button>
              <button
                type="button"
                role="tab"
                class="novel-lens-switch__btn"
                :class="{ 'novel-lens-switch__btn--active': viewMode === 'outline' }"
                :aria-selected="viewMode === 'outline'"
                @click="handleSwitchViewMode('outline')"
              >
                <base-icon icon="Compass" :size="13" aria-hidden="true" />
                <span>全书大纲</span>
                <span v-if="outlineAlertCount > 0" class="novel-lens-switch__dot" />
              </button>
            </div>

            <span v-if="viewMode === 'editor' && activeChapter" class="novel-canvas__rev u-tabular">
              v{{ activeChapter.revision ?? 1 }}
            </span>
            <span class="novel-canvas__hint">
              {{
                viewMode === 'outline'
                  ? '与章节目录同源；改纲不覆写已有正文，仅作复核提示'
                  : '修改仅存本地原稿，不影响已建有声剧快照'
              }}
            </span>
          </div>

          <div class="novel-canvas__top-right">
            <template v-if="viewMode === 'editor'">
              <button
                v-if="selectionRewrite && !selectionRewrite.expanded"
                type="button"
                class="novel-rewrite-pill"
                @click="handleOpenRewritePanel"
              >
                <base-icon icon="WandSparkles" :size="13" aria-hidden="true" />
                <span>改写选中片段（{{ selectionRewrite.originalText.length }} 字）</span>
              </button>
              <span v-else class="novel-canvas__tip">选中任意正文字句可唤起轻量改写</span>
            </template>
            <template v-else>
              <base-button size="xs" variant="secondary" @click="handleRequestRealignOutline">
                <base-icon icon="Sparkles" :size="12" aria-hidden="true" />
                <span>按已写正文重整后续大纲</span>
              </base-button>
              <base-button v-if="lastRealignUndo" size="xs" variant="ghost" @click="handleUndoLastRealign">
                <base-icon icon="Undo2" :size="12" aria-hidden="true" />
                <span>撤销上次重整</span>
              </base-button>
            </template>
          </div>
        </header>

        <!-- 透镜 A：全书大纲视图 -->
        <div v-if="viewMode === 'outline'" class="novel-canvas__scroll">
          <div class="novel-outline-sheet">
            <section class="novel-outline-meta">
              <div class="novel-outline-meta__head">
                <div>
                  <h2>《{{ novel.title }}》全书大纲</h2>
                  <p>故事核、主角代价与暂定结局均实时同步到 book.md；大纲仅存规划，不混入导出正文。</p>
                </div>
                <base-button size="xs" variant="secondary" @click="handleOpenBookDrawer">
                  <base-icon icon="BookOpenText" :size="12" aria-hidden="true" />
                  <span>编辑自由笔记</span>
                </base-button>
              </div>

              <div class="novel-outline-meta__grid">
                <label class="novel-outline-meta__field">
                  <span>故事核主线</span>
                  <input
                    :value="novel.premise ?? ''"
                    type="text"
                    placeholder="一句话说清核心冲突"
                    @input="handleUpdateNovelMeta({ premise: ($event.target as HTMLInputElement).value })"
                  />
                </label>
                <label class="novel-outline-meta__field">
                  <span>主角核心代价</span>
                  <input
                    :value="novel.cost ?? ''"
                    type="text"
                    placeholder="主角必须付出什么代价"
                    @input="handleUpdateNovelMeta({ cost: ($event.target as HTMLInputElement).value })"
                  />
                </label>
                <label class="novel-outline-meta__field">
                  <span>暂定结局（转剧默认隐藏防剧透）</span>
                  <input
                    :value="novel.endingAnchor ?? ''"
                    type="text"
                    placeholder="故事最终落在哪"
                    @input="handleUpdateNovelMeta({ endingAnchor: ($event.target as HTMLInputElement).value })"
                  />
                </label>
              </div>
            </section>

            <!-- 显式「按已写正文重整后续大纲」逐章 diff 确认面板 -->
            <section v-if="realignDiffItems" class="novel-realign-panel" aria-label="按已写正文重整后续大纲确认">
              <div class="novel-realign-panel__head">
                <div>
                  <strong>后续大纲重整建议（仅未写空章可应用；已写/定稿章仅列人工提示，取消不改任何数据）</strong>
                </div>
                <div class="novel-realign-panel__actions">
                  <base-button size="xs" variant="ghost" @click="handleDismissRealignDiff">取消</base-button>
                  <base-button size="xs" variant="primary" @click="handleApplyRealignOutline()">
                    应用全部未写章
                  </base-button>
                </div>
              </div>

              <ul class="novel-realign-panel__list">
                <li v-for="item in realignDiffItems" :key="item.chapterId" class="novel-realign-panel__item">
                  <div class="novel-realign-panel__main">
                    <div class="novel-realign-panel__title">
                      <span class="u-tabular">第 {{ item.chapterIndex }} 章</span>
                      <strong>{{ item.prevTitle }} → {{ item.nextTitle }}</strong>
                      <span v-if="!item.canApply" class="novel-realign-panel__lock">已有正文 · 仅提示</span>
                    </div>
                    <p class="novel-realign-panel__reason">{{ item.reason }}</p>
                    <p class="novel-realign-panel__diff">原转折：{{ item.prevSceneCard.turn || '（空）' }}</p>
                    <p class="novel-realign-panel__next">建议新转折：{{ item.nextSceneCard.turn }}</p>
                  </div>
                  <base-button
                    v-if="item.canApply"
                    size="xs"
                    variant="secondary"
                    @click="handleApplyRealignOutline(item.chapterId)"
                  >
                    采纳本章
                  </base-button>
                </li>
              </ul>
            </section>

            <novel-outline-board
              mode="editor"
              :chapters="novel.chapters"
              :active-chapter-id="activeChapterId"
              :drift-map="driftMap"
              :threads="novel.threads"
              @update="handleOutlineUpdate"
              @move="handleMoveChapter"
              @remove="handleRemoveChapterById"
              @add="handleAddChapter"
              @write="handleSelectChapter"
              @clear-stale="handleClearOutlineStale"
              @rewrite-from-outline="handleRewriteChapterFromOutline"
            >
              <template #footer-extra>
                <base-button size="sm" variant="primary" @click="handleSwitchViewMode('editor')">
                  <span>回到当前章正文</span>
                  <base-icon icon="ArrowRight" :size="13" aria-hidden="true" />
                </base-button>
              </template>
            </novel-outline-board>
          </div>
        </div>

        <!-- 透镜 B：720px 舒适行宽正文主画布 -->
        <template v-else-if="activeChapter">
          <div ref="scrollContainer" class="novel-canvas__scroll">
            <div class="novel-sheet">
              <div class="novel-sheet__title-row">
                <span class="novel-sheet__index u-tabular">第 {{ activeChapter.index }} 章 ·</span>
                <input
                  :value="activeChapter.title"
                  type="text"
                  class="novel-sheet__title-input"
                  aria-label="纯章名"
                  placeholder="输入简短章名，如：两枚铜钱"
                  @input="handleTitleInput"
                />
                <span
                  class="novel-sheet__state"
                  :class="`novel-sheet__state--${getChapterDisplayStatus(activeChapter).code}`"
                >
                  {{ getChapterDisplayStatus(activeChapter).label }}
                </span>
              </div>

              <!-- 刚采纳第 1 章试写后提供一键撤销条 -->
              <div
                v-if="openingTryUndoBackup && openingTryUndoBackup.chapterId === activeChapter.id"
                class="novel-banner novel-banner--info"
              >
                <span>已按试写预览逐字写入第 1 章开头。</span>
                <base-button size="xs" variant="ghost" @click="handleUndoOpeningTry">
                  <base-icon icon="Undo2" :size="12" aria-hidden="true" />
                  <span>撤销采纳</span>
                </base-button>
              </div>

              <!-- 正文偏离原章纲第一提示条 -->
              <div v-if="activeChapterDrift" class="novel-banner novel-banner--warning">
                <div class="novel-banner__text">
                  <base-icon icon="AlertTriangle" :size="14" aria-hidden="true" />
                  <span>{{ activeChapterDrift.reason }}</span>
                </div>
                <div class="novel-banner__actions">
                  <base-button size="xs" variant="secondary" @click="handleApplyActiveChapterDrift">
                    按正文更新本章纲
                  </base-button>
                  <base-button size="xs" variant="ghost" @click="handleSwitchViewMode('outline')">
                    去全书大纲查看
                  </base-button>
                </div>
              </div>

              <!-- 改纲后正文待复核提示条 -->
              <div v-else-if="activeChapter.outlineStale" class="novel-banner novel-banner--warning">
                <div class="novel-banner__text">
                  <base-icon icon="AlertTriangle" :size="14" aria-hidden="true" />
                  <span>本章大纲已修改，当前正文保持不变。</span>
                </div>
                <div class="novel-banner__actions">
                  <base-button size="xs" variant="ghost" @click="handleClearOutlineStale(activeChapter.id)">
                    我已复核
                  </base-button>
                  <base-button size="xs" variant="secondary" @click="handleGenerateDraft(1)">
                    按新纲写重写草稿
                  </base-button>
                </div>
              </div>

              <!-- 定稿后非阻塞提示：按需前往大纲检查后续 -->
              <div v-else-if="postFinalizeHintVisible" class="novel-banner novel-banner--info">
                <span>本章已定稿。如前文走向有调整，可随时去全书大纲按已写正文重整后续未写章。</span>
                <base-button size="xs" variant="secondary" @click="handleSwitchViewMode('outline')">
                  前往全书大纲
                </base-button>
              </div>

              <!-- 顶部默认折叠的 4 字段章纲卡 -->
              <details class="novel-scene-card" :open="isSceneCardOpen" @toggle="handleSceneCardToggle">
                <summary class="novel-scene-card__summary">
                  <span class="novel-scene-card__label">
                    <base-icon icon="Compass" :size="14" aria-hidden="true" />
                    <span>本章章纲卡（目标 · 阻力 · 转折 · 离场钩子）</span>
                  </span>
                  <span class="novel-scene-card__meta">
                    <span>{{ hasSceneCardContent ? '已填纲要' : '可选折叠' }}</span>
                    <base-icon icon="ChevronDown" :size="14" aria-hidden="true" />
                  </span>
                </summary>
                <div class="novel-scene-card__grid">
                  <label class="novel-scene-card__field">
                    <span>本场目标</span>
                    <input
                      :value="activeSceneCard.goal"
                      type="text"
                      placeholder="视角人物本章当场可判定的具体目标"
                      @input="handleSceneCardInput('goal', ($event.target as HTMLInputElement).value)"
                    />
                  </label>
                  <label class="novel-scene-card__field">
                    <span>具体阻力</span>
                    <input
                      :value="activeSceneCard.obstacle"
                      type="text"
                      placeholder="挡住目标的具体人、物或规则阻力"
                      @input="handleSceneCardInput('obstacle', ($event.target as HTMLInputElement).value)"
                    />
                  </label>
                  <label class="novel-scene-card__field">
                    <span>变化与转折</span>
                    <input
                      :value="activeSceneCard.turn"
                      type="text"
                      placeholder="本章的意外发现、信息暴露或反将一军"
                      @input="handleSceneCardInput('turn', ($event.target as HTMLInputElement).value)"
                    />
                  </label>
                  <label class="novel-scene-card__field">
                    <span>离场钩子</span>
                    <input
                      :value="activeSceneCard.exitHook"
                      type="text"
                      placeholder="留在章末逼人点下一章的具体声音或事件"
                      @input="handleSceneCardInput('exitHook', ($event.target as HTMLInputElement).value)"
                    />
                  </label>
                </div>
              </details>

              <!-- 第 1 章空态破冰试写卡（方案 A：试写归位到第 1 章正文入口，预览即所写） -->
              <section
                v-if="showOpeningTryCard && openingTryPack"
                class="novel-opening-try"
                aria-label="第 1 章开场试写"
              >
                <header class="novel-opening-try__head">
                  <div class="novel-opening-try__title">
                    <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
                    <strong>第 1 章开场试写</strong>
                    <span class="novel-opening-try__badge">预览与写入逐字一致</span>
                  </div>
                  <div class="novel-opening-try__tools">
                    <label class="novel-opening-try__toggle">
                      <span>倒叙冷开场</span>
                      <base-switch v-model="openingTryUseColdOpen" aria-label="开启倒叙冷开场" />
                    </label>
                    <base-button size="xs" variant="ghost" @click="handleSkipOpeningTry">跳过，直接手写</base-button>
                  </div>
                </header>

                <textarea
                  v-model="openingTryText"
                  rows="5"
                  class="novel-opening-try__editor"
                  aria-label="开场试写可编辑预览"
                />

                <div class="novel-opening-try__choices">
                  <p class="novel-opening-try__prompt">{{ openingTryPack.choicePrompt }}</p>
                  <div class="novel-opening-try__list">
                    <button
                      v-for="item in openingTryPack.choices"
                      :key="item.id"
                      type="button"
                      class="novel-opening-try__option"
                      :class="{ 'novel-opening-try__option--active': openingTrySelectedChoiceId === item.id }"
                      @click="handlePickOpeningChoice(item.id)"
                    >
                      <strong>{{ item.line }}</strong>
                      <span>暴露：{{ item.reveals }} → 后果：{{ item.consequence }}</span>
                    </button>
                  </div>
                  <div class="novel-opening-try__custom">
                    <base-input
                      v-model="openingTryCustomLine"
                      size="sm"
                      clearable
                      placeholder="或者自己写一句台词/行动，看对手怎么接……"
                      @keydown.enter.prevent="handleApplyOpeningCustomLine"
                    />
                    <base-button
                      size="sm"
                      variant="secondary"
                      :disabled="!openingTryCustomLine.trim()"
                      @click="handleApplyOpeningCustomLine"
                    >
                      按这句接续
                    </base-button>
                  </div>
                </div>

                <div v-if="openingTryConsequence" class="novel-opening-try__follow">
                  <span>选中后的接续后果（采纳时一并逐字写入第 1 章）：</span>
                  <p>{{ openingTryConsequence }}</p>
                </div>

                <footer class="novel-opening-try__foot">
                  <span>也可直接在下方空白处打字手写，试写卡会自动收起</span>
                  <base-button size="sm" variant="primary" @click="handleAcceptOpeningTry">
                    <base-icon icon="Check" :size="13" aria-hidden="true" />
                    <span>采纳为第 1 章开头</span>
                  </base-button>
                </footer>
              </section>

              <!-- 划词局部最小 diff 改写微面板 -->
              <section v-if="selectionRewrite?.expanded" class="novel-rewrite-box" aria-label="划词局部改写">
                <div class="novel-rewrite-box__head">
                  <span class="novel-rewrite-box__title">
                    <base-icon icon="WandSparkles" :size="14" aria-hidden="true" />
                    <span>局部最小 diff 改写</span>
                  </span>
                  <div class="novel-rewrite-box__intents">
                    <button
                      v-for="item in rewriteIntents"
                      :key="item.value"
                      type="button"
                      class="novel-rewrite-box__intent"
                      :class="{ 'novel-rewrite-box__intent--active': selectionRewrite.intent === item.value }"
                      @click="handleSelectRewriteIntent(item.value)"
                    >
                      {{ item.label }}
                    </button>
                  </div>
                  <base-button size="xs" variant="icon" aria-label="关闭局部改写" @click="handleCloseRewrite">
                    <base-icon icon="X" :size="14" aria-hidden="true" />
                  </base-button>
                </div>

                <base-input
                  v-if="selectionRewrite.intent === 'custom'"
                  :model-value="selectionRewrite.customPrompt"
                  size="sm"
                  placeholder="输入一句具体改写指令，例如：压短句子、补一声门轴轻响"
                  @update:model-value="handleCustomRewritePromptInput"
                />

                <div class="novel-rewrite-box__diff">
                  <div class="novel-rewrite-box__line novel-rewrite-box__line--old">
                    <span class="novel-rewrite-box__tag">原句</span>
                    <p>{{ selectionRewrite.originalText }}</p>
                  </div>
                  <div class="novel-rewrite-box__line novel-rewrite-box__line--new">
                    <span class="novel-rewrite-box__tag">建议</span>
                    <p>{{ selectionRewrite.suggestedText }}</p>
                  </div>
                </div>

                <div class="novel-rewrite-box__foot">
                  <base-button size="xs" variant="ghost" @click="handleCloseRewrite">取消</base-button>
                  <base-button size="xs" variant="primary" @click="handleApplyRewrite">替换原文</base-button>
                </div>
              </section>

              <!-- 沉浸式正文输入区 -->
              <textarea
                ref="editorTextarea"
                :value="activeChapter.content"
                class="novel-sheet__textarea"
                aria-label="章节正文"
                placeholder="直接在此写作（无需配置模型 Key 也可完整手写与自动保存），或点击底部「生成本章草稿」体验低决策流式共写……"
                @input="handleContentInput"
                @select="handleTextSelect"
                @mouseup="handleTextSelect"
                @keyup="handleTextSelect"
              />

              <!-- 未采纳 AI 草稿独立虚线容器 -->
              <section v-if="pendingDraft" class="novel-draft-box" aria-label="未采纳 AI 草稿">
                <header class="novel-draft-box__head">
                  <div class="novel-draft-box__title">
                    <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
                    <span>
                      {{ pendingDraft.mode === 'paragraph' ? '导演模式 · 待采纳段落' : '待采纳章节草稿' }}
                    </span>
                    <span class="novel-draft-box__tag">未写入正文 · 第 {{ pendingDraft.takeIndex }} 版</span>
                  </div>
                  <span v-if="pendingDraft.phase === 'streaming'" class="novel-draft-box__streaming"
                    >正在流式生成…</span
                  >
                </header>

                <p class="novel-draft-box__body">{{ pendingDraft.previewText }}</p>

                <div v-if="pendingDraft.phase === 'pivot'" class="novel-pivot">
                  <p class="novel-pivot__prompt">{{ pendingDraft.pivotPrompt }}</p>
                  <div class="novel-pivot__options">
                    <button
                      v-for="option in pendingDraft.pivotOptions"
                      :key="option.id"
                      type="button"
                      class="novel-pivot__card"
                      @click="handleResolvePivot(option.id)"
                    >
                      <strong>{{ option.label }}</strong>
                      <span>后果：{{ option.consequence }}</span>
                    </button>
                  </div>
                  <div class="novel-pivot__custom">
                    <base-input
                      v-model="pendingDraft.customPivotLine"
                      size="sm"
                      placeholder="或自己写一句主角此刻说的话 / 做的动作……"
                      @keydown.enter.prevent="handleResolvePivot()"
                    />
                    <base-button
                      size="sm"
                      variant="secondary"
                      :disabled="!pendingDraft.customPivotLine.trim()"
                      @click="handleResolvePivot()"
                    >
                      按这句接着写
                    </base-button>
                    <base-button
                      size="sm"
                      variant="ghost"
                      @click="handleResolvePivot(pendingDraft.pivotOptions?.[0]?.id)"
                    >
                      跳过直接写完
                    </base-button>
                  </div>
                </div>

                <footer v-if="pendingDraft.phase === 'ready'" class="novel-draft-box__foot">
                  <span class="novel-draft-box__notice">采纳后将追加写入本章正文并自动保存版本快照</span>
                  <div class="novel-draft-box__actions">
                    <base-button size="sm" variant="ghost" @click="handleDiscardDraft">丢弃</base-button>
                    <base-button size="sm" variant="secondary" @click="handleRetryDraft">
                      <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
                      <span>换一版</span>
                    </base-button>
                    <base-button size="sm" variant="primary" @click="handleAcceptDraft">
                      <base-icon icon="Check" :size="13" aria-hidden="true" />
                      <span>采纳写入</span>
                    </base-button>
                  </div>
                </footer>
              </section>
            </div>
          </div>

          <footer class="novel-canvas__bar">
            <div class="novel-canvas__bar-left">
              <base-button
                v-if="pendingDraft?.phase === 'streaming'"
                size="sm"
                variant="secondary"
                @click="handleStopGenerating"
              >
                <base-icon icon="Square" :size="13" aria-hidden="true" />
                <span>停止生成</span>
              </base-button>
              <base-button v-else size="sm" variant="secondary" @click="handleGenerateDraft(1)">
                <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
                <span>{{ isDirectorMode ? '续写下一段' : '生成本章草稿' }}</span>
              </base-button>
              <base-button size="sm" variant="ghost" @click="handleRunNarrativeReview">
                <base-icon icon="ShieldCheck" :size="13" aria-hidden="true" />
                <span>章末体检</span>
              </base-button>
            </div>

            <div class="novel-canvas__bar-right">
              <span class="novel-canvas__stat u-tabular">
                本章 {{ lintReport.wordCount.toLocaleString('zh-CN') }} 字 · 对白 {{ lintReport.dialogueRatio }}%
              </span>
              <base-button size="sm" variant="primary" @click="handleOpenFinalizeDialog">
                <base-icon icon="CheckCircle2" :size="13" aria-hidden="true" />
                <span>{{ activeChapter.status === 'final' ? '更新定稿与事实' : '定稿并归档' }}</span>
              </base-button>
            </div>
          </footer>
        </template>
      </section>

      <!-- 右栏：按需展开的设定档案与体检面板 -->
      <novel-assistant-panel
        v-if="isAssistantOpen"
        v-model:tab="assistantTab"
        :novel="novel"
        :chapter="activeChapter"
        :lint-report="lintReport"
        :narrative-reviews="narrativeReviews"
        :has-run-narrative-review="hasRunNarrativeReview"
        :full-book-audit="fullBookAudit"
        @close="isAssistantOpen = false"
        @focus-issue="handleFocusLintIssue"
        @run-narrative-review="handleRunNarrativeReview"
        @run-full-audit="handleRunFullBookAudit"
        @restore-version="handleRestoreVersion"
        @open-book-drawer="handleOpenBookDrawer"
        @open-outline="handleSwitchViewMode('outline')"
      />
    </div>

    <base-empty v-else title="未找到这部原创小说" description="可能已被移除或链接已失效，请返回小说列表重新选择。">
      <base-button variant="primary" @click="$router.push({ name: 'novels' })">返回小说创作</base-button>
    </base-empty>

    <!-- 定稿弹窗：从正文摘录原句依据，允许留空仅标定稿，绝不拿旧计划冒充事实 -->
    <base-dialog
      v-if="isFinalizeDialogOpen"
      v-model="isFinalizeDialogOpen"
      title="章节定稿与已定事实归档"
      :width="540"
      align-center
    >
      <div class="novel-finalize">
        <p class="novel-finalize__desc">
          定稿后会自动留存版本快照。以下事实记录为<strong>选填</strong>（基于本章正文原句，不从旧计划预填；同章重复定稿仅更新原条，不会重复追加）。
        </p>

        <div v-if="finalizeExcerpt" class="novel-finalize__evidence">
          <span>本章正文依据原句</span>
          <p>“{{ finalizeExcerpt }}”</p>
        </div>

        <label class="novel-finalize__field">
          <span>已定事实一句话摘要（选填，留空则仅标记定稿）</span>
          <base-input v-model="finalizeSummary" placeholder="例如：姐姐报出岁数，老周掏出官府失踪孩童名册要求指认" />
        </label>

        <label class="novel-finalize__field">
          <span>人物认知边界括注（选填）</span>
          <base-input
            v-model="finalizeKnowledgeNote"
            placeholder="例如：仅姐姐与弟弟知情；差役以为棺中是死人；老周存疑"
          />
        </label>
      </div>
      <template #footer>
        <base-button @click="isFinalizeDialogOpen = false">取消</base-button>
        <base-button variant="primary" @click="handleConfirmFinalize">确认定稿</base-button>
      </template>
    </base-dialog>

    <!-- 通用 Markdown 抽屉仅编辑自由设定与笔记（与结构化字段单一真源不冲突） -->
    <markdown-drawer
      v-model="isBookDrawerOpen"
      v-model:content="notesDraft"
      :title="novel ? `《${novel.title}》自由设定与笔记（同步至 book.md）` : '自由设定与笔记'"
      @save="handleSaveNotesDrawer"
    />
  </base-page>
</template>

<script setup lang="ts">
import MarkdownDrawer from '@/components/business/markdown-drawer/index.vue';
import NovelOutlineBoard from '@/components/business/novel-outline-board/index.vue';
import type { NovelRewriteIntent } from '@/types';
import NovelAssistantPanel from './components/novel-assistant-panel/index.vue';
import { useNovelEditor } from './composables/use-novel-editor';

const moreMenuId = useId();
const moreMenu = useTemplateRef<HTMLElement>('moreMenu');
const scrollContainer = useTemplateRef<HTMLElement>('scrollContainer');
const editorTextarea = useTemplateRef<HTMLTextAreaElement>('editorTextarea');

const {
  novel,
  linkedDramas,
  activeChapterId,
  activeChapter,
  viewMode,
  activeSceneCard,
  hasSceneCardContent,
  driftMap,
  activeChapterDrift,
  outlineAlertCount,
  lintReport,
  warningCount,
  totalBookWords,
  novelSaveStatus,
  novelSaveError,
  saveStatusText,
  isChaptersOpen,
  isAssistantOpen,
  assistantTab,
  isDirectorMode,
  isSceneCardOpen,
  postFinalizeHintVisible,
  isBookDrawerOpen,
  notesDraft,
  isFinalizeDialogOpen,
  finalizeExcerpt,
  finalizeSummary,
  finalizeKnowledgeNote,
  pendingDraft,
  selectionRewrite,
  narrativeReviews,
  hasRunNarrativeReview,
  fullBookAudit,
  isReadingAloud,
  showOpeningTryCard,
  openingTryPack,
  openingTryUseColdOpen,
  openingTryText,
  openingTrySelectedChoiceId,
  openingTryCustomLine,
  openingTryConsequence,
  openingTryUndoBackup,
  realignDiffItems,
  lastRealignUndo,
  canvasScrollEl,
  textareaEl,
  formatChapterHeading,
  formatNovelWordCount,
  getChapterDisplayStatus,
  countNovelChars,
  handleSwitchViewMode,
  handleSelectChapter,
  handleAddChapter,
  handleDeleteChapter,
  handleMoveChapter,
  handleRemoveChapterById,
  handleOutlineUpdate,
  handleClearOutlineStale,
  handleRewriteChapterFromOutline,
  handleApplyActiveChapterDrift,
  handleRequestRealignOutline,
  handleApplyRealignOutline,
  handleUndoLastRealign,
  handleDismissRealignDiff,
  handlePickOpeningChoice,
  handleApplyOpeningCustomLine,
  handleAcceptOpeningTry,
  handleUndoOpeningTry,
  handleSkipOpeningTry,
  handleTitleInput,
  handleContentInput,
  handleSceneCardInput,
  handleSaveManualSnapshot,
  handleGenerateDraft,
  handleResolvePivot,
  handleStopGenerating,
  handleAcceptDraft,
  handleRetryDraft,
  handleDiscardDraft,
  handleTextSelect,
  handleOpenRewritePanel,
  handleSelectRewriteIntent,
  handleCustomRewritePromptInput,
  handleApplyRewrite,
  handleCloseRewrite,
  handleFocusLintIssue,
  handleRunNarrativeReview,
  handleRunFullBookAudit,
  handleToggleReadAloud,
  handleOpenFinalizeDialog,
  handleConfirmFinalize,
  handleRestoreVersion,
  handleOpenBookDrawer,
  handleSaveNotesDrawer,
  handleUpdateNovelMeta,
  handleExportNovel,
  handleExportPlan,
  handleConvertToDrama,
  handleOpenLinkedDrama,
  handleOpenAssistant,
  handleRetrySave,
} = useNovelEditor();

watch(
  editorTextarea,
  (el) => {
    textareaEl.value = el ?? null;
  },
  { immediate: true }
);

watch(
  scrollContainer,
  (el) => {
    canvasScrollEl.value = el ?? null;
  },
  { immediate: true }
);

const rewriteIntents: ReadonlyArray<{ value: NovelRewriteIntent; label: string }> = [
  { value: 'de_cliche', label: '去 AI 味精修' },
  { value: 'sensory', label: '补画面与声景' },
  { value: 'dialogue', label: '增强对白张力' },
  { value: 'custom', label: '自定义' },
];

const handleSceneCardToggle = (event: Event): void => {
  isSceneCardOpen.value = (event.target as HTMLDetailsElement).open;
};

const handleMenuAction = (action: () => void): void => {
  moreMenu.value?.hidePopover();
  action();
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
