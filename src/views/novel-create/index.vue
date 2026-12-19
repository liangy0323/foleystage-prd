<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" back-label="返回小说创作" @back="handleCancel" />
    </template>

    <div ref="containerRef" class="novel-create">
      <!-- 顶部全站同源两步声波进度条 -->
      <header class="create-head">
        <ol class="create-stepper" aria-label="原创小说开书步骤">
          <li class="create-stepper__item" :aria-current="step === 1 ? 'step' : undefined">
            <button
              type="button"
              class="create-stepper__step"
              :class="{ 'create-stepper__step--done': step === 2 }"
              :disabled="step === 1 || isGenerating"
              :title="step === 2 ? '返回第一步更换故事方向' : undefined"
              @click="handlePreviousStep"
            >
              <span class="create-stepper__number u-tabular">
                <base-icon v-if="step === 2" icon="Check" :size="16" :stroke-width="2.5" aria-hidden="true" />
                <template v-else>1</template>
              </span>
              灵感与故事核
            </button>
          </li>

          <li
            class="create-stepper__connector"
            :class="{ 'create-stepper__connector--done': step === 2 }"
            aria-hidden="true"
          >
            <svg
              class="create-stepper__wave"
              width="80"
              height="24"
              viewBox="0 0 80 24"
              fill="none"
              stroke-width="2"
              stroke-linecap="round"
            >
              <path stroke="currentColor" d="M2 11v2 M7 10v4 M12 8v8 M17 10v4 M22 7v10 M27 4v16 M32 8v8 M37 2v20" />
              <path
                class="create-stepper__tail"
                d="M43 6v12 M48 9v6 M53 5v14 M58 8v8 M63 10v4 M68 8v8 M73 10v4 M78 11v2"
              />
            </svg>
          </li>

          <li class="create-stepper__item" :aria-current="step === 2 ? 'step' : undefined">
            <span class="create-stepper__step">
              <span class="create-stepper__number u-tabular">2</span>
              梳理大纲与人物
            </span>
          </li>
        </ol>
      </header>

      <div class="novel-card">
        <section v-if="isGenerating" class="novel-stage" role="status">
          <base-spark-loading :size="36" label="正在执行反套路故事核筛选与分章大纲生成" />
          <h2 class="novel-stage__title">正在筛选反套路故事核</h2>
          <p class="novel-stage__desc">{{ generatingText }}</p>
        </section>

        <!-- Step 1：故事起点与故事核（主推 1 张 + 换个方向 + 粘贴现稿/大纲双旁路） -->
        <section v-else-if="step === 1" class="novel-step-one" aria-label="第一步：灵感与故事核">
          <div class="novel-step-one__intro">
            <h2 class="novel-step-one__title">
              {{ startMode === 'idea' ? '从一句灵感出发，先定好故事核与大纲' : '粘贴已有现稿或大纲，直接进入写作台' }}
            </h2>
            <p class="novel-step-one__desc">
              {{
                startMode === 'idea'
                  ? '先定故事主线与 6 章骨架，进入第 1 章后再试写开场；写完可一键转为多角色有声剧'
                  : '无需配置大模型密钥，支持按正文或按规划大纲导入，本地自动保存'
              }}
            </p>
          </div>

          <template v-if="startMode === 'idea'">
            <div class="novel-idea">
              <div class="novel-idea__head">
                <label for="novel-idea-input" class="novel-field__label">
                  核心灵感或冲突脑洞 <span class="novel-field__required">*</span>
                </label>
                <div class="novel-idea__samples">
                  <button
                    v-for="item in samples"
                    :key="item.label"
                    type="button"
                    class="novel-idea__chip"
                    @click="handleApplySample(item)"
                  >
                    {{ item.label }}
                  </button>
                </div>
              </div>

              <textarea
                id="novel-idea-input"
                v-model="idea"
                rows="3"
                class="novel-textarea"
                :class="{ 'novel-textarea--invalid': hasIdeaError }"
                placeholder="例如：渡口收钱，活人两文，死人免钱。姐姐把活着的弟弟藏进薄棺，想在雨夜混过官差盘查……"
                @input="hasIdeaError = false"
              />
              <p v-if="hasIdeaError" class="novel-error" role="alert">请先写下一句故事灵感，或点击上方示例快速体验</p>
            </div>

            <div class="novel-prefs">
              <div class="novel-field">
                <span class="novel-field__label">题材方向</span>
                <base-select v-model="genre" size="sm" :options="genreOptions" aria-label="小说题材" />
              </div>

              <div class="novel-field">
                <span class="novel-field__label">叙事视角</span>
                <base-segmented v-model="pov" size="sm" :options="povOptions" aria-label="叙事视角" />
              </div>
            </div>

            <div class="novel-details">
              <div class="novel-details__head">
                <span class="novel-field__label">
                  加 1–2 条只有你知道的细节 <span class="novel-field__optional">可选 · 防 AI 写套话</span>
                </span>
                <base-button size="xs" variant="secondary" @click="runGenerateCores(false)">
                  <base-icon icon="Sparkles" :size="12" aria-hidden="true" />
                  <span>{{ hasGeneratedCores ? '重新提炼方向' : '预览故事核方向' }}</span>
                </base-button>
              </div>
              <div class="novel-details__inputs">
                <base-input
                  v-model="detailOne"
                  size="sm"
                  clearable
                  aria-label="独有细节一"
                  placeholder="亲眼见过或亲耳听过的具体细节（例：活人两文死人免钱的渡口旧规）"
                />
                <base-input
                  v-model="detailTwo"
                  size="sm"
                  clearable
                  aria-label="独有细节二"
                  placeholder="主角营生里的行内门道或地方口头禅（选填，留空可跳过）"
                />
              </div>
            </div>

            <!-- 同页故事核主推卡（默认 1 张 + 换个方向 + 自写一句跳过候选） -->
            <div v-if="hasGeneratedCores && selectedCandidate && !isCustomDirectionMode" class="novel-core-spotlight">
              <div class="novel-core-spotlight__head">
                <div class="novel-core-spotlight__title">
                  <span class="novel-core-spotlight__pill u-tabular">
                    推荐方向 {{ activeCandidateIndex + 1 }} / {{ candidates.length }}
                  </span>
                  <strong>《{{ selectedCandidate.title }}》</strong>
                </div>
                <div class="novel-core-spotlight__actions">
                  <base-button size="xs" variant="secondary" @click="handleCycleCandidate">
                    <base-icon icon="RefreshCw" :size="12" aria-hidden="true" />
                    <span>换个方向</span>
                  </base-button>
                  <base-button size="xs" variant="ghost" @click="handleToggleCustomDirection">自写主线</base-button>
                </div>
              </div>

              <p class="novel-core-spotlight__tagline">{{ selectedCandidate.tagline }}</p>
              <div class="novel-core-spotlight__meta">
                <span><strong>主角代价：</strong>{{ selectedCandidate.cost }}</span>
                <span><strong>暂定结局：</strong>{{ selectedCandidate.endingAnchor }}</span>
              </div>
              <span class="novel-core-spotlight__note">{{ selectedCandidate.antiClichéNote }}</span>
            </div>

            <div v-else-if="isCustomDirectionMode" class="novel-core-custom">
              <div class="novel-core-spotlight__head">
                <strong>自定义故事主线（跳过候选）</strong>
                <base-button size="xs" variant="ghost" @click="handleToggleCustomDirection">返回推荐方向</base-button>
              </div>
              <div class="novel-core-custom__grid">
                <base-input v-model="customCoreTitle" size="sm" placeholder="暂定书名（选填）" aria-label="暂定书名" />
                <base-input
                  v-model="customCoreCost"
                  size="sm"
                  placeholder="主角核心代价（选填）"
                  aria-label="主角核心代价"
                />
              </div>
              <base-input
                v-model="customCorePremise"
                size="sm"
                placeholder="用一句话写清核心冲突与人物处境"
                aria-label="自定义故事主线"
              />
              <base-input
                v-model="customCoreEnding"
                size="sm"
                placeholder="暂定结局（选填，可在写作中随时修订）"
                aria-label="自定义暂定结局"
              />
            </div>
          </template>

          <template v-else>
            <div class="novel-paste">
              <div class="novel-paste__top">
                <div class="novel-field">
                  <label for="novel-paste-title" class="novel-field__label">作品名称</label>
                  <base-input
                    id="novel-paste-title"
                    v-model="pasteTitle"
                    clearable
                    placeholder="输入小说书名"
                    @input="hasPasteError = false"
                  />
                </div>
                <div class="novel-field">
                  <span class="novel-field__label">导入方式</span>
                  <base-segmented
                    v-model="pasteKind"
                    size="sm"
                    :options="pasteKindOptions"
                    aria-label="粘贴内容导入类型"
                  />
                </div>
              </div>

              <div class="novel-field">
                <label for="novel-paste-body" class="novel-field__label">
                  {{ pasteKind === 'outline' ? '粘贴大纲要点（每行拆为一章规划，不计正文统计）' : '粘贴第 1 章正文' }}
                </label>
                <textarea
                  id="novel-paste-body"
                  v-model="pasteContent"
                  rows="7"
                  class="novel-textarea"
                  :class="{ 'novel-textarea--invalid': hasPasteError }"
                  :placeholder="
                    pasteKind === 'outline'
                      ? '每行一章，例：\n两枚铜钱：姐姐反客为主把老周拖进假丧事\n错名销册：老周报出亡儿旧名引来差役怀疑'
                      : '粘贴已有正文或直接写下开篇几段，创建后立即进入写作台自动本地保存……'
                  "
                  @input="hasPasteError = false"
                />
                <p v-if="hasPasteError" class="novel-error" role="alert">请至少填写书名或粘贴一段内容</p>
              </div>
            </div>
          </template>

          <div class="novel-mode-switch">
            <button
              type="button"
              class="novel-mode-switch__btn"
              @click="startMode = startMode === 'idea' ? 'paste' : 'idea'"
            >
              <base-icon :icon="startMode === 'idea' ? 'FileText' : 'Sparkles'" :size="13" aria-hidden="true" />
              {{
                startMode === 'idea'
                  ? '已有现稿或大纲？直接粘贴进入写作台（无需模型密钥）'
                  : '返回灵感模式，由 AI 协助定核与梳大纲'
              }}
            </button>
          </div>
        </section>

        <!-- Step 2：梳理大纲与人物（大纲一等公民默认展开 + 紧凑人物条 + 推演 diff） -->
        <section v-else class="novel-step-two" aria-label="第二步：梳理大纲与人物">
          <!-- 顶部故事核精炼摘要（书名 / 主线 / 代价 / 结局分离可改） -->
          <div class="novel-spine-summary">
            <div class="novel-spine-summary__top">
              <base-input
                v-model="draftTitle"
                size="sm"
                class="novel-spine-summary__title"
                aria-label="作品书名"
                placeholder="输入作品书名"
              />
              <base-button size="xs" variant="ghost" @click="handlePreviousStep">
                <base-icon icon="ArrowLeft" :size="12" aria-hidden="true" />
                <span>更换故事核</span>
              </base-button>
            </div>
            <div class="novel-spine-summary__fields">
              <label class="novel-spine-summary__item">
                <span>故事主线</span>
                <input v-model="draftPremise" type="text" placeholder="一句话说清核心冲突" />
              </label>
              <label class="novel-spine-summary__item">
                <span>主角代价</span>
                <input v-model="draftCost" type="text" placeholder="主角为了达成目标必须失去什么" />
              </label>
              <label class="novel-spine-summary__item">
                <span>暂定结局</span>
                <input v-model="draftEnding" type="text" placeholder="故事最终落在哪（可留空，写中随时改）" />
              </label>
            </div>
          </div>

          <!-- 紧凑核心人物条（点「编辑人物」按需展开，绝不铺成大表单） -->
          <div class="novel-cast-bar">
            <div class="novel-cast-bar__head">
              <div class="novel-cast-bar__chips">
                <span class="novel-cast-bar__label">核心人物（{{ draftCharacters.length }}）</span>
                <span v-for="ch in draftCharacters" :key="ch.id" class="novel-cast-bar__chip">
                  <span class="novel-cast-bar__dot" :style="{ backgroundColor: ch.color }" aria-hidden="true" />
                  <span>{{ ch.name }}</span>
                </span>
              </div>
              <base-button size="xs" variant="ghost" @click="isEditingCharacters = !isEditingCharacters">
                <base-icon :icon="isEditingCharacters ? 'ChevronDown' : 'Pencil'" :size="12" aria-hidden="true" />
                <span>{{ isEditingCharacters ? '收起人物' : '编辑人物' }}</span>
              </base-button>
            </div>

            <div v-if="isEditingCharacters" class="novel-cast-bar__editor">
              <div v-for="ch in draftCharacters" :key="ch.id" class="novel-cast-bar__row">
                <span class="novel-cast-bar__dot" :style="{ backgroundColor: ch.color }" aria-hidden="true" />
                <input v-model="ch.name" type="text" class="novel-cast-bar__input-name" placeholder="角色名" />
                <input
                  v-model="ch.persona"
                  type="text"
                  class="novel-cast-bar__input-wide"
                  placeholder="性格与核心动机"
                />
                <input
                  v-model="ch.voiceHabits"
                  type="text"
                  class="novel-cast-bar__input-wide"
                  placeholder="说话风格 / 口癖"
                />
                <base-button
                  v-if="draftCharacters.length > 1"
                  size="xs"
                  variant="icon"
                  aria-label="删除角色"
                  @click="handleRemoveDraftCharacter(ch.id)"
                >
                  <base-icon icon="Trash2" :size="13" aria-hidden="true" />
                </base-button>
              </div>
              <base-button size="xs" variant="secondary" @click="handleAddDraftCharacter">
                <base-icon icon="Plus" :size="12" aria-hidden="true" />
                <span>添加人物</span>
              </base-button>
            </div>
          </div>

          <!-- 默认展开的可编辑 6–8 章故事脊柱 -->
          <div class="novel-outline-section">
            <div class="novel-outline-section__head">
              <div>
                <strong>全书分章大纲（{{ draftChapters.length }} 章）</strong>
                <span class="novel-outline-section__hint"
                  >点击任意章可展开改 4 字段；支持增删调序，进写作台仍可随时调整</span
                >
              </div>
              <base-button size="xs" variant="secondary" @click="handleRequestRegenerateOutline">
                <base-icon icon="Sparkles" :size="12" aria-hidden="true" />
                <span>AI 重新推演大纲</span>
              </base-button>
            </div>

            <!-- AI 重推演逐章 diff 待确认面板（默认锁定手改章） -->
            <div v-if="regenerateDiff" class="novel-diff-panel">
              <div class="novel-diff-panel__head">
                <strong>大纲重新推演对比（已手改章节默认锁定，取消不改变任何内容）</strong>
                <div class="novel-diff-panel__actions">
                  <base-button size="xs" variant="ghost" @click="handleDismissRegenerateDiff">取消</base-button>
                  <base-button size="xs" variant="primary" @click="handleApplyRegenerateDiff()">
                    应用全部未锁定章
                  </base-button>
                </div>
              </div>
              <ul class="novel-diff-panel__list">
                <li v-for="item in regenerateDiff" :key="item.chapterId" class="novel-diff-panel__row">
                  <div class="novel-diff-panel__main">
                    <span class="novel-diff-panel__idx u-tabular">第 {{ item.index }} 章 · {{ item.prevTitle }}</span>
                    <span class="novel-diff-panel__reason">{{ item.reason }}</span>
                    <p v-if="!item.lockedByUserEdit" class="novel-diff-panel__text">新转折：{{ item.nextTurn }}</p>
                  </div>
                  <base-button
                    v-if="!item.lockedByUserEdit"
                    size="xs"
                    variant="secondary"
                    @click="handleApplyRegenerateDiff(item.chapterId)"
                  >
                    采纳本章
                  </base-button>
                  <span v-else class="novel-diff-panel__locked">已手改锁定</span>
                </li>
              </ul>
            </div>

            <novel-outline-board
              mode="create"
              :chapters="draftChapters"
              :threads="draftThreads"
              @update="handleUpdateDraftChapter"
              @move="handleMoveDraftChapter"
              @remove="handleRemoveDraftChapter"
              @add="handleAddDraftChapter"
            />
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <footer class="create-footer">
        <div class="create-footer__actions">
          <span class="novel-footer-hint">
            <base-icon icon="Info" :size="14" aria-hidden="true" />
            {{
              step === 1
                ? '先选定方向再梳大纲；切换方向时已改大纲会自动保留'
                : '进入第 1 章后可直接体验「开场试写与有后果台词选择」或纯手写'
            }}
          </span>

          <div class="novel-footer-buttons">
            <base-button v-if="step === 1" variant="secondary" :disabled="isGenerating" @click="handleCancel">
              取消
            </base-button>
            <template v-else>
              <base-button variant="ghost" :disabled="isSubmitting" @click="handleCreateDirectWithoutOutline">
                先不写大纲，直接开写
              </base-button>
              <base-button variant="secondary" :disabled="isSubmitting" @click="handlePreviousStep">
                上一步
              </base-button>
            </template>

            <base-button
              v-if="step === 1"
              class="create-footer__primary"
              variant="primary"
              :loading="isGenerating"
              @click="handleNextStep"
            >
              {{
                startMode === 'paste'
                  ? pasteKind === 'outline'
                    ? '导入大纲并进入写作台'
                    : '创建并进入写作台'
                  : '下一步：梳理大纲'
              }}
              <base-icon v-if="!isGenerating" icon="ArrowRight" :size="14" aria-hidden="true" />
            </base-button>

            <base-button
              v-else
              class="create-footer__primary"
              variant="primary"
              :loading="isSubmitting"
              @click="handleCreateWithOutline"
            >
              确认大纲，进入写作台
              <base-icon v-if="!isSubmitting" icon="ArrowRight" :size="14" aria-hidden="true" />
            </base-button>
          </div>
        </div>
      </footer>
    </template>
  </base-page>
</template>

<script setup lang="ts">
import NovelOutlineBoard from '@/components/business/novel-outline-board/index.vue';
import { useNovelCreate } from './composables/use-novel-create';

const {
  samples,
  genreOptions,
  povOptions,
  pasteKindOptions,
  step,
  startMode,
  pasteKind,
  isGenerating,
  generatingText,
  idea,
  genre,
  pov,
  detailOne,
  detailTwo,
  hasIdeaError,
  pasteTitle,
  pasteContent,
  hasPasteError,
  candidates,
  activeCandidateIndex,
  selectedCandidate,
  hasGeneratedCores,
  isCustomDirectionMode,
  customCoreTitle,
  customCorePremise,
  customCoreCost,
  customCoreEnding,
  draftTitle,
  draftPremise,
  draftCost,
  draftEnding,
  draftCharacters,
  draftChapters,
  draftThreads,
  isEditingCharacters,
  regenerateDiff,
  isSubmitting,
  handleApplySample,
  runGenerateCores,
  handleCycleCandidate,
  handleToggleCustomDirection,
  handleNextStep,
  handlePreviousStep,
  handleUpdateDraftChapter,
  handleMoveDraftChapter,
  handleRemoveDraftChapter,
  handleAddDraftChapter,
  handleAddDraftCharacter,
  handleRemoveDraftCharacter,
  handleRequestRegenerateOutline,
  handleApplyRegenerateDiff,
  handleDismissRegenerateDiff,
  handleCreateWithOutline,
  handleCreateDirectWithoutOutline,
  handleCancel,
} = useNovelCreate();

const containerRef = useTemplateRef<HTMLElement>('containerRef');

watch(
  [step, isGenerating],
  () => {
    containerRef.value?.scrollIntoView({ block: 'start' });
  },
  { flush: 'post' }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
