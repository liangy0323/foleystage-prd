<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" back-label="返回有声剧列表" @back="handleCancel" />
    </template>

    <div class="drama-create">
      <header class="create-head">
        <ol class="create-stepper" aria-label="创建步骤">
          <li
            class="create-stepper__item"
            :class="{
              'create-stepper__item--active': step === 1,
              'create-stepper__item--done': step === 2,
              'create-stepper__item--clickable': step === 2 && !isResearching,
            }"
            :tabindex="step === 2 && !isResearching ? 0 : undefined"
            :role="step === 2 && !isResearching ? 'button' : undefined"
            @click="handlePreviousStep"
            @keydown.enter.prevent="handlePreviousStep"
            @keydown.space.prevent="handlePreviousStep"
          >
            <span class="create-stepper__num u-tabular">
              <base-icon v-if="step === 2" icon="Check" :size="13" :stroke-width="2.4" aria-hidden="true" />
              <template v-else>1</template>
            </span>
            <span class="create-stepper__label">作品信息</span>
          </li>
          <li class="create-stepper__line" :class="{ 'create-stepper__line--done': step === 2 }" aria-hidden="true" />
          <li class="create-stepper__item" :class="{ 'create-stepper__item--active': step === 2 }">
            <span class="create-stepper__num u-tabular">2</span>
            <span class="create-stepper__label">角色与配音</span>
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

        <!-- Step 1：基础信息 -> 封面 -> 本地工程位置 -->
        <div v-else-if="step === 1" class="create-card__body" aria-label="第一步：填写作品信息">
          <section class="form-section">
            <div class="form-section__head">
              <h2>基础信息</h2>
              <p>填写剧目基础资料；若关联本地小说，将自动继承其设定与人物卡。</p>
            </div>

            <div class="field-grid">
              <div class="field-item">
                <label class="field-label" for="create-drama-title">
                  作品名称 <span class="field-required">*</span>
                </label>
                <base-input
                  id="create-drama-title"
                  v-model="title"
                  clearable
                  :invalid="hasTitleError"
                  placeholder="例如：雨夜刀声、聊斋·画皮"
                  @input="hasTitleError = false"
                />
                <p v-if="hasTitleError" class="field-error">请填写作品名称</p>
              </div>

              <div class="field-item">
                <label class="field-label" for="create-drama-author">作者（选填）</label>
                <base-input
                  id="create-drama-author"
                  v-model="author"
                  clearable
                  placeholder="填写原作者可提升 Agent 联网检索准确度"
                />
              </div>
            </div>

            <div class="field-item">
              <label class="field-label">关联本地小说（选填）</label>
              <base-select
                v-model="linkedNovelId"
                :options="novelOptions"
                clearable
                placeholder="不关联（使用外部自带文案或联网检索）"
                empty-text="本地小说库暂无作品"
                @change="handleNovelChange"
              />
              <p class="field-hint">
                {{
                  selectedNovel
                    ? `已关联《${selectedNovel.title}》：将单向继承其世界观与 ${selectedNovel.characters.length} 个人物卡，后续按章选用且互不干扰。`
                    : '可留空；如果已在「小说创作」中写好作品，可在此关联并在新建单集时直接按章导入。'
                }}
              </p>
            </div>

            <div v-if="!selectedNovel" class="research-toggle">
              <div class="research-toggle__copy">
                <div class="research-toggle__title">
                  <base-icon icon="Globe" :size="16" class="research-toggle__icon" aria-hidden="true" />
                  <strong>启用 Agent 联网检索作品立意与人物</strong>
                </div>
                <p class="research-toggle__desc">
                  开启后，下一步将自动联网查询该作品的立意、背景与核心人物，并落盘为本地作品档案（.md）供后续逐集拆本参考。
                </p>
              </div>
              <base-switch v-model="isWebResearchEnabled" aria-label="启用 Agent 联网检索作品立意与人物" />
            </div>
          </section>

          <section class="form-section">
            <div class="form-section__head">
              <h2>剧目封面（选填）</h2>
              <p>封面仅压缩保存在本地工程目录，不上传云端；未上传时使用默认封面。</p>
            </div>

            <div class="cover-box">
              <base-poster :src="coverPreviewUrl || undefined" alt="剧目封面预览" class="cover-box__poster">
                <span class="cover-box__tag">
                  <base-icon icon="Headphones" :size="13" aria-hidden="true" />
                  {{ selectedNovel ? '关联小说' : '自带文案' }}
                </span>
              </base-poster>

              <div class="cover-box__side">
                <p class="cover-box__hint">
                  推荐 16:9 横图（JPG / PNG / WebP），创建时自动压缩为本地 cover.webp 保存。
                </p>
                <div class="cover-box__actions">
                  <input
                    ref="coverInputRef"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    class="sr-only"
                    @change="handleCoverSelected"
                  />
                  <base-button variant="secondary" size="sm" @click="handleTriggerCoverPicker">
                    <base-icon icon="Upload" :size="14" aria-hidden="true" />
                    <span>{{ coverPreviewUrl ? '更换本地图片' : '选择本地图片' }}</span>
                  </base-button>
                  <base-button v-if="coverPreviewUrl" variant="ghost" size="sm" @click="handleClearCover"
                    >恢复默认</base-button
                  >
                </div>
              </div>
            </div>
          </section>

          <section class="form-section">
            <div class="form-section__head">
              <h2>本地工程位置</h2>
              <p>Windows 默认优先存放在 D 盘工作目录下，可在「设置」中修改全局根目录。</p>
            </div>

            <dl class="storage-grid">
              <div class="storage-grid__item">
                <dt>
                  <base-icon icon="FolderOpen" :size="14" class="storage-grid__icon" aria-hidden="true" />
                  <span>工程目录</span>
                </dt>
                <dd>{{ previewPaths.workspaceDir }}</dd>
              </div>
              <div class="storage-grid__item">
                <dt>
                  <base-icon icon="FileText" :size="14" class="storage-grid__icon" aria-hidden="true" />
                  <span>作品档案</span>
                </dt>
                <dd>{{ previewPaths.bibleMdPath }}</dd>
              </div>
            </dl>
          </section>
        </div>

        <!-- Step 2：作品档案确认 + 核心角色与配音演员 -->
        <div v-else class="create-card__body" aria-label="第二步：配置角色与配音演员">
          <section class="form-section">
            <header class="bible-head">
              <div class="bible-head__meta">
                <base-icon icon="FileText" :size="16" class="bible-head__icon" aria-hidden="true" />
                <strong class="bible-head__file">{{ bibleFileName }}</strong>
                <span class="bible-head__tag">{{ bibleSourceTag }}</span>
                <span class="bible-head__path">{{ previewPaths.bibleMdPath }}</span>
              </div>
              <base-button variant="ghost" size="sm" @click="isBibleExpanded = !isBibleExpanded">
                {{ isBibleExpanded ? '收起档案' : '预览 / 编辑' }}
              </base-button>
            </header>

            <p v-if="!isBibleExpanded" class="bible-preview">{{ bibleSummaryLine }}</p>
            <textarea
              v-else
              v-model="worldBible"
              rows="6"
              class="bible-editor"
              placeholder="记录作品立意、时代背景、文风基调与核心人物关系（将保存为工程目录下的 .md 文件）……"
            />
          </section>

          <section class="form-section">
            <header class="cast-head">
              <div>
                <h2>核心角色与配音演员</h2>
                <p>建议先配齐旁白、主角与女一等重要角色及对应音色，创建完成后仍可在剧目页随时增删改。</p>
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
                  <button type="button" class="voice-trigger" @click="handleOpenVoicePicker(char)">
                    <span class="voice-trigger__info">
                      <span
                        class="voice-trigger__label"
                        :class="{ 'voice-trigger__label--empty': !getBoundVoice(char.voiceId) }"
                      >
                        {{ getBoundVoice(char.voiceId)?.label ?? '选择配音演员' }}
                      </span>
                      <span v-if="getBoundVoice(char.voiceId)" class="voice-trigger__provider">
                        {{ getBoundVoice(char.voiceId)?.provider }}
                      </span>
                    </span>
                    <span class="voice-trigger__action">{{ getBoundVoice(char.voiceId) ? '更换' : '去选择' }}</span>
                  </button>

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

        <footer v-if="!isResearching" class="create-card__foot">
          <div class="create-card__foot-left">
            <base-button v-if="step === 2" variant="secondary" @click="step = 1">
              <base-icon icon="ArrowLeft" :size="14" aria-hidden="true" />
              <span>上一步：修改作品信息</span>
            </base-button>
          </div>

          <div class="create-card__foot-right">
            <base-button variant="secondary" @click="handleCancel">取消</base-button>
            <base-button v-if="step === 1" variant="primary" :loading="isCoverLoading" @click="handleNextStep">
              <span>{{ !selectedNovel && isWebResearchEnabled ? '检索并进入下一步' : '下一步：配置角色' }}</span>
              <base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
            </base-button>
            <base-button v-else variant="primary" :loading="isSubmitting" @click="handleSubmit"
              >完成创建并进入剧目</base-button
            >
          </div>
        </footer>
      </div>

      <voice-picker-dialog
        v-model="isVoicePickerOpen"
        :selected-voice-id="editingCharacter?.voiceId"
        :character-name="editingCharacter?.name"
        @select="handleVoiceSelected"
      />
    </div>
  </base-page>
</template>

<script setup lang="ts">
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import { useDramaCreate } from './composables/use-drama-create';

const {
  roleTypeOptions,
  genderOptions,
  ageGroupOptions,
  step,
  title,
  author,
  linkedNovelId,
  isWebResearchEnabled,
  coverPreviewUrl,
  hasTitleError,
  isResearching,
  bibleSourceTag,
  worldBible,
  isBibleExpanded,
  characters,
  isVoicePickerOpen,
  selectedNovel,
  editingCharacter,
  novelOptions,
  previewPaths,
  bibleFileName,
  bibleSummaryLine,
  unboundCoreCount,
  getBoundVoice,
  isCharacterVoicePlaying,
  getNamePlaceholder,
  handleNovelChange,
  handleTriggerCoverPicker,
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
</script>

<style lang="scss" src="./index.scss" scoped></style>
