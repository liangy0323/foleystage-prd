<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" back-label="返回有声剧列表" @back="handleCancel" />
    </template>

    <div ref="wizard" class="drama-create" :class="{ 'drama-create--with-player': currentTrack }">
      <header class="create-head">
        <ol class="create-stepper" aria-label="创建步骤">
          <li class="create-stepper__item" :aria-current="step === 1 ? 'step' : undefined">
            <button
              type="button"
              class="create-stepper__step"
              :class="{ 'create-stepper__step--done': step === 2 }"
              :disabled="step === 1 || isResearching"
              :title="step === 2 ? '返回上一步' : undefined"
              @click="handlePreviousStep"
            >
              <span class="create-stepper__number u-tabular">
                <base-icon v-if="step === 2" icon="Check" :size="16" :stroke-width="2.5" aria-hidden="true" />
                <template v-else>1</template>
              </span>
              作品信息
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
            <span class="create-stepper__step" :class="{ 'create-stepper__step--done': step === 1 && canSkipStepTwo }">
              <span class="create-stepper__number u-tabular">
                <base-icon
                  v-if="step === 1 && canSkipStepTwo"
                  icon="Check"
                  :size="16"
                  :stroke-width="2.5"
                  aria-hidden="true"
                />
                <template v-else>2</template>
              </span>
              {{ step === 1 && canSkipStepTwo ? '角色与配音（已齐备）' : '角色与配音' }}
            </span>
          </li>
        </ol>
      </header>

      <div class="create-card">
        <!-- Agent 联网调研过渡态 -->
        <section v-if="isResearching" class="research-stage" role="status">
          <base-spark-loading :size="36" label="Agent 正在联网检索作品信息" />
          <h2 class="research-stage__title">作品调研 Agent 正在检索《{{ title.trim() }}》</h2>
          <p class="research-stage__desc">
            正在整理作品立意、时代背景、文风基调与核心人物关系，并将自动生成本地作品档案文件。
          </p>
          <p class="research-stage__path">目标档案：{{ previewPaths.bibleMdPath }}</p>
          <base-button variant="ghost" size="sm" @click="handleSkipResearch">跳过联网检索，直接手动配置</base-button>
        </section>

        <!-- 第一步编辑资料与封面，顶部第一行双 Tab 明确区分「原创小说」与「我有剧本」。 -->
        <div v-else-if="step === 1" class="create-card__body" aria-label="第一步：填写作品信息">
          <div class="source-bar">
            <base-segmented
              :model-value="createSource"
              size="sm"
              :options="sourceTabOptions"
              aria-label="创建来源"
              @update:model-value="handleSourceChange"
            />
            <span class="source-bar__hint">
              {{
                createSource === 'novel'
                  ? '单向引用本地原创小说；角色音色已齐备时可跳过第二步直接创建'
                  : '自备合规剧本或文稿；创建后在剧目详情逐集粘贴文本并自动生成剧本'
              }}
            </span>
          </div>

          <div class="create-card__columns">
            <section class="drama-info" aria-labelledby="info-heading">
              <h2 id="info-heading" class="drama-info__heading">
                {{ createSource === 'novel' ? '选择原创小说' : '基础信息' }}
              </h2>

              <template v-if="createSource === 'novel'">
                <div class="drama-info__field">
                  <span class="drama-info__label"> 本地原创小说 <span class="drama-info__required">*</span> </span>
                  <base-select
                    v-model="linkedNovelId"
                    :options="novelOptions"
                    clearable
                    aria-label="选择本地原创小说"
                    placeholder="从原创小说中选择一部作品"
                    empty-text="本地原创小说库暂无作品，可先切到「我有剧本」或前往原创小说起笔"
                    @change="handleNovelChange"
                  />
                  <p v-if="hasNovelError" class="drama-info__error" role="alert">请先选择一部本地原创小说</p>
                  <p v-else-if="!selectedNovel" class="drama-info__hint">
                    选中后将自动带出书名、默认封面、防剧透设定与角色音色绑定，且创建后进入空的有声剧详情页按章建集。
                  </p>
                </div>

                <div class="drama-info__field">
                  <label for="create-drama-title" class="drama-info__label">
                    有声剧名称 <span class="drama-info__required">*</span>
                  </label>
                  <base-input
                    id="create-drama-title"
                    v-model="title"
                    clearable
                    required
                    :invalid="hasTitleError"
                    :aria-describedby="hasTitleError ? 'title-error' : undefined"
                    placeholder="选择小说后自动带入，可按需微调剧名"
                    @input="hasTitleError = false"
                  />
                  <p v-if="hasTitleError" id="title-error" class="drama-info__error" role="alert">请填写有声剧名称</p>
                </div>

                <div class="research-toggle" :class="{ 'research-toggle--ready': canSkipStepTwo }">
                  <base-icon
                    :icon="canSkipStepTwo ? 'CheckCircle2' : 'BookOpenText'"
                    :size="17"
                    class="research-toggle__icon"
                    aria-hidden="true"
                  />
                  <div class="research-toggle__copy">
                    <strong v-if="selectedNovel && canSkipStepTwo">
                      全部 {{ novelVoiceSummary.total }} 位角色已绑音色，可一键跳过第二步直建
                    </strong>
                    <strong v-else-if="selectedNovel">
                      已继承 {{ novelVoiceSummary.bound }} / {{ novelVoiceSummary.total }} 位角色音色（还差
                      {{ novelVoiceSummary.missing }} 位待补配）
                    </strong>
                    <strong v-else>单向继承原创小说设定与角色资产</strong>

                    <p v-if="selectedNovel && canSkipStepTwo">
                      点击右下角「立即创建」将直接进入有声剧详情页；当前有
                      {{ novelVoiceSummary.finalChapterCount }} 章已定稿含剧本，建剧后可在详情页逐集选用。
                    </p>
                    <p v-else-if="selectedNovel">
                      下一步将进入「角色与配音」为未绑音色的角色补选声音，创建后进入有声剧详情页按章建集。
                    </p>
                    <p v-else>小说与有声剧为两张独立资产表，后续修改或删除互不干扰。</p>
                  </div>
                </div>
              </template>

              <template v-else>
                <div class="drama-info__field">
                  <label for="create-drama-title" class="drama-info__label">
                    作品名称 <span class="drama-info__required">*</span>
                  </label>
                  <base-input
                    id="create-drama-title"
                    v-model="title"
                    clearable
                    required
                    :invalid="hasTitleError"
                    :aria-describedby="hasTitleError ? 'title-error' : undefined"
                    placeholder="输入剧名，例如《雨夜刀声》"
                    @input="hasTitleError = false"
                  />
                  <p v-if="hasTitleError" id="title-error" class="drama-info__error" role="alert">请填写作品名称</p>
                </div>
                <div class="drama-info__field">
                  <label class="drama-info__label" for="create-drama-author"
                    >作者 <span class="drama-info__optional">选填</span></label
                  >
                  <base-input id="create-drama-author" v-model="author" clearable placeholder="输入原作者姓名" />
                </div>

                <div class="research-toggle">
                  <base-icon icon="Globe" :size="17" class="research-toggle__icon" aria-hidden="true" />
                  <div class="research-toggle__copy">
                    <strong>Agent 联网立意检索（默认开启）</strong>
                    <p>
                      下一步自动调用原生联网能力整理作品背景与核心人物，建剧后进入空的有声剧详情页，逐集粘贴文本并自动生成表演剧本。
                    </p>
                  </div>
                </div>
              </template>
            </section>

            <cover-picker
              :src="coverPreviewUrl"
              :title="title"
              :author="author"
              :linked="Boolean(selectedNovel)"
              :loading="isCoverLoading"
              :can-reset="canResetCover"
              @upload="handleCoverSelected"
              @select="handleSelectPreset"
              @reset="handleClearCover"
            />
          </div>

          <details class="project-location">
            <summary class="project-location__summary">
              <base-icon icon="FolderOpen" :size="16" aria-hidden="true" />
              <strong>本地工程位置</strong>
              <span class="project-location__path" :title="previewPaths.workspaceDir">{{
                previewPaths.workspaceDir
              }}</span>
              <base-icon icon="ChevronDown" class="project-location__arrow" :size="16" aria-hidden="true" />
            </summary>
            <div class="project-location__detail">
              <p>工程目录和作品档案随剧名更新，可在设置中修改工作根目录。</p>
              <dl>
                <dt>工程目录</dt>
                <dd>{{ previewPaths.workspaceDir }}</dd>
                <dt>作品档案</dt>
                <dd>{{ previewPaths.bibleMdPath }}</dd>
              </dl>
            </div>
          </details>
        </div>

        <!-- 第二步作品档案确认 + 核心角色与配音演员 -->
        <div v-else class="create-card__body" aria-label="第二步：配置角色与配音演员">
          <section class="form-section">
            <header class="bible-head">
              <div class="bible-head__meta">
                <base-icon icon="FileText" :size="16" class="bible-head__icon" aria-hidden="true" />
                <strong class="bible-head__file">{{ bibleFileName }}</strong>
                <span class="bible-head__tag">{{ bibleSourceTag }}</span>
                <span class="bible-head__path">{{ previewPaths.bibleMdPath }}</span>
              </div>
              <base-button variant="secondary" size="sm" @click="isBibleOpen = true">
                <base-icon icon="BookOpen" :size="14" aria-hidden="true" />
                预览 / 编辑
              </base-button>
            </header>
            <p class="bible-preview">{{ bibleSummaryLine }}</p>
          </section>

          <section class="form-section">
            <header class="cast-head">
              <div>
                <h2>核心角色与配音演员</h2>
                <p>先为旁白与主要角色选好音色，创建后仍可在剧目详情中调整。</p>
              </div>
              <base-button variant="secondary" size="sm" @click="handleAddCharacterRow">
                <base-icon icon="UserPlus" :size="14" aria-hidden="true" />
                <span>添加角色</span>
              </base-button>
            </header>

            <div class="cast-list">
              <article v-for="(char, index) in characters" :key="char.id" class="cast-row">
                <div class="cast-row__identity">
                  <span class="cast-row__dot" :style="{ backgroundColor: char.color }" aria-hidden="true" />
                  <base-input
                    v-model="char.name"
                    size="sm"
                    class="cast-row__name"
                    :placeholder="getNamePlaceholder(char.roleType, index)"
                    aria-label="角色名称"
                  />
                  <base-select
                    v-model="char.roleType"
                    size="sm"
                    class="cast-row__role"
                    :options="roleTypeOptions"
                    aria-label="角色定位"
                  />
                  <base-select
                    v-model="char.gender"
                    size="sm"
                    class="cast-row__gender"
                    :options="genderOptions"
                    aria-label="角色性别"
                  />
                  <base-select
                    v-model="char.ageGroup"
                    size="sm"
                    class="cast-row__age"
                    :options="ageGroupOptions"
                    aria-label="角色年龄段"
                  />
                  <base-input
                    v-model="char.persona"
                    size="sm"
                    class="cast-row__persona"
                    placeholder="性格、身份或说话风格（如：冷峻少言、语速偏缓）"
                    aria-label="角色性格与风格"
                  />
                </div>

                <div class="cast-row__voice">
                  <voice-trigger :label="getBoundVoice(char.voiceId)?.label" @click="handleOpenVoicePicker(char)" />

                  <base-button
                    variant="secondary"
                    size="sm"
                    class="cast-row__play"
                    :disabled="!getBoundVoice(char.voiceId)"
                    :aria-label="isCharacterVoicePlaying(char) ? '暂停试听' : '试听已选音色'"
                    :title="getBoundVoice(char.voiceId) ? '在右下角试听该音色' : '请先选择配音演员'"
                    @click="handlePreviewCharacterVoice(char)"
                  >
                    <base-icon :icon="isCharacterVoicePlaying(char) ? 'Pause' : 'Play'" :size="14" aria-hidden="true" />
                  </base-button>

                  <base-button
                    variant="icon"
                    size="sm"
                    :disabled="characters.length <= 1"
                    aria-label="移除角色"
                    title="移除角色"
                    @click="handleRemoveCharacterRow(char.id)"
                  >
                    <base-icon icon="Trash2" :size="14" aria-hidden="true" />
                  </base-button>
                </div>
              </article>
            </div>

            <p v-if="unboundCoreCount > 0" class="cast-warn">
              <base-icon icon="Info" :size="15" aria-hidden="true" />
              <span
                >当前有 {{ unboundCoreCount }} 个核心角色尚未绑定配音演员，可现在选定，也可建剧后在剧目页补充。</span
              >
            </p>
          </section>
        </div>
      </div>

      <markdown-drawer
        v-model="isBibleOpen"
        v-model:content="worldBible"
        :title="bibleFileName"
        :start-editing="bibleSourceTag === '手动编写'"
      />

      <voice-picker-dialog
        v-model="isVoicePickerOpen"
        :selected-voice-id="editingCharacter?.voiceId"
        :character-name="editingCharacter?.name"
        @select="handleVoiceSelected"
      />
    </div>

    <template #footer>
      <footer class="create-footer">
        <div class="create-footer__actions">
          <base-button variant="secondary" :disabled="isSubmitting" @click="handleCancel">取消</base-button>
          <base-button
            v-if="step === 1"
            class="create-footer__primary"
            variant="primary"
            :loading="isCoverLoading || isResearching || isSubmitting"
            @click="handleNextStep"
          >
            {{ canSkipStepTwo ? '立即创建' : '下一步' }}
            <base-icon
              v-if="!canSkipStepTwo && !isCoverLoading && !isResearching && !isSubmitting"
              icon="ArrowRight"
              :size="14"
              aria-hidden="true"
            />
          </base-button>
          <base-button
            v-else
            class="create-footer__primary"
            variant="primary"
            :loading="isSubmitting"
            @click="handleSubmit"
          >
            立即创建
          </base-button>
        </div>
      </footer>
    </template>
  </base-page>
</template>

<script setup lang="ts">
import MarkdownDrawer from '@/components/business/markdown-drawer/index.vue';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import VoiceTrigger from '@/components/business/voice-trigger/index.vue';
import CoverPicker from './components/cover-picker/index.vue';
import { useDramaCreate } from './composables/use-drama-create';

const {
  sourceTabOptions,
  roleTypeOptions,
  genderOptions,
  ageGroupOptions,
  createSource,
  step,
  currentTrack,
  title,
  author,
  linkedNovelId,
  coverPreviewUrl,
  hasTitleError,
  hasNovelError,
  isResearching,
  bibleSourceTag,
  worldBible,
  isBibleOpen,
  characters,
  isVoicePickerOpen,
  selectedNovel,
  novelVoiceSummary,
  canSkipStepTwo,
  editingCharacter,
  novelOptions,
  previewPaths,
  bibleFileName,
  bibleSummaryLine,
  unboundCoreCount,
  getBoundVoice,
  isCharacterVoicePlaying,
  getNamePlaceholder,
  handleSourceChange,
  handleNovelChange,
  canResetCover,
  handleSelectPreset,
  isCoverLoading,
  handleCoverSelected,
  handleClearCover,
  handlePreviousStep,
  handleNextStep,
  handleSkipResearch,
  handleAddCharacterRow,
  handleRemoveCharacterRow,
  handleOpenVoicePicker,
  handleVoiceSelected,
  handlePreviewCharacterVoice,
  handleCancel,
  isSubmitting,
  handleSubmit,
} = useDramaCreate();

const wizard = useTemplateRef<HTMLElement>('wizard');

// 窄窗口的操作栏可能在首屏以下，切换步骤或校验失败后回到当前步骤顶部。
watch(
  [step, isResearching, hasTitleError],
  ([current, loading, invalid], [previous, wasLoading]) => {
    if (current !== previous || loading !== wasLoading || invalid) wizard.value?.scrollIntoView({ block: 'start' });
  },
  { flush: 'post' }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
