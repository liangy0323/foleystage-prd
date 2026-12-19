<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" back-label="返回音色克隆列表" @back="handleCancel" />
    </template>

    <div ref="containerRef" class="voice-create" :class="{ 'voice-create--with-player': currentTrack }">
      <!-- 与新建有声剧同源的两步声波进度条 -->
      <header class="create-head">
        <ol class="create-stepper" aria-label="音色克隆步骤">
          <li class="create-stepper__item" :aria-current="step === 1 ? 'step' : undefined">
            <button
              type="button"
              class="create-stepper__step"
              :class="{ 'create-stepper__step--done': step === 2 }"
              :disabled="step === 1 || isCloning"
              :title="step === 2 ? '返回第一步重新采集干声' : undefined"
              @click="handlePreviousStep"
            >
              <span class="create-stepper__number u-tabular">
                <base-icon v-if="step === 2" icon="Check" :size="16" :stroke-width="2.5" aria-hidden="true" />
                <template v-else>1</template>
              </span>
              采集声音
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
              试听与保存
            </span>
          </li>
        </ol>
      </header>

      <div class="voice-card">
        <!-- 复刻过渡态 -->
        <section v-if="isCloning" class="voice-stage" role="status">
          <base-spark-loading :size="36" label="正在通过 MiniMax 生成复刻音色" />
          <h2 class="voice-stage__title">正在复刻你的专属音色</h2>
          <p class="voice-stage__desc">{{ cloningStepText }}</p>
        </section>

        <!-- 第一步：极简聚焦采集声音（无输入框、无 Switch） -->
        <section v-else-if="step === 1" class="voice-step-one" aria-label="第一步：采集声音">
          <div class="voice-step-one__intro">
            <h2 class="voice-step-one__title">录制或上传参考干声</h2>
            <p class="voice-step-one__desc">准备 10 秒至 5 分钟清晰纯人声 · 支持 WAV / MP3 / M4A，建议安静无背景音乐</p>
          </div>

          <voice-recorder-panel
            v-if="!sourceAudio"
            :invalid="Boolean(sourceAudioError)"
            :is-reading-file="isReadingAudio"
            @recorded="handleRecordedAudio"
            @upload-request="handleOpenSourcePicker"
            @file-dropped="handleSelectSourceFile"
            @sample-request="handleLoadSampleAudio"
          />

          <!-- 已录制或上传完成后的清爽原声回放条 -->
          <div v-else class="voice-ready">
            <button
              type="button"
              class="voice-ready__play"
              :aria-pressed="isSourcePlaying"
              :aria-label="isSourcePlaying ? '暂停播放参考干声' : '试听参考干声'"
              @click="handleTogglePlaySource"
            >
              <base-icon :icon="isSourcePlaying ? 'Pause' : 'Play'" :size="18" fill="currentColor" aria-hidden="true" />
            </button>

            <div class="voice-ready__info">
              <strong class="voice-ready__name" :title="sourceAudio.name">{{ sourceAudio.name }}</strong>
              <div class="voice-ready__meta u-tabular">
                <span>{{ formatAudioDuration(sourceAudio.durationSec) }}</span>
                <span>{{ formatFileSize(sourceAudio.sizeBytes) }}</span>
                <span class="voice-ready__ok">
                  {{ sourceAudio.origin === 'record' ? '44.1kHz WAV · 已就绪' : '符合时长与格式要求' }}
                </span>
              </div>
            </div>

            <div class="voice-ready__ops">
              <base-button
                v-if="sourceAudio.origin === 'record'"
                variant="secondary"
                size="sm"
                @click="handleClearSourceAudio"
              >
                <base-icon icon="RotateCcw" :size="13" aria-hidden="true" />重新录制
              </base-button>
              <base-button v-else variant="secondary" size="sm" @click="handleOpenSourcePicker">更换音频</base-button>
              <base-button
                variant="icon"
                size="sm"
                aria-label="移除参考干声"
                title="移除参考干声"
                @click="handleClearSourceAudio"
              >
                <base-icon icon="X" :size="15" aria-hidden="true" />
              </base-button>
            </div>
          </div>

          <p v-if="sourceAudioError" class="voice-error" role="alert">{{ sourceAudioError }}</p>

          <input
            ref="sourceInput"
            type="file"
            hidden
            accept=".wav,.mp3,.m4a,audio/wav,audio/mpeg,audio/mp4,audio/x-m4a"
            aria-label="上传参考干声文件"
            @change="handleSourceInputChange"
          />

          <!-- 单行轻量授权确认，不做厚重卡片 -->
          <div class="voice-consent-row">
            <label class="voice-consent" :class="{ 'voice-consent--invalid': hasAuthError && !isAuthorized }">
              <input
                v-model="isAuthorized"
                type="checkbox"
                class="voice-consent__check"
                @change="hasAuthError = false"
              />
              <span>我确认已获得该音源说话人的合法授权或为本人原声，仅用于合规有声剧创作</span>
            </label>
            <p v-if="hasAuthError && !isAuthorized" class="voice-error" role="alert">
              请先勾选确认拥有该音源的合法使用授权
            </p>
          </div>
        </section>

        <!-- 第二步：先听效果，再起名字保存，所有技术参数默认藏进折叠区 -->
        <section v-else class="voice-step-two" aria-label="第二步：试听与保存">
          <!-- 复刻效果试听区 -->
          <div class="voice-preview">
            <div class="voice-preview__main">
              <button
                type="button"
                class="voice-preview__play"
                :aria-pressed="isDemoPlaying"
                :aria-label="isDemoPlaying ? '暂停复刻试听' : '播放复刻试听'"
                @click="handleTogglePlayDemo"
              >
                <base-icon :icon="isDemoPlaying ? 'Pause' : 'Play'" :size="20" fill="currentColor" aria-hidden="true" />
              </button>

              <div class="voice-preview__copy">
                <div class="voice-preview__top">
                  <strong>复刻效果试听</strong>
                  <span class="voice-preview__badge">已生成</span>
                </div>
                <p class="voice-preview__text">{{ previewText.trim() }}</p>
              </div>

              <base-button variant="ghost" size="xs" @click="isEditingPreview = !isEditingPreview">
                <base-icon icon="Pencil" :size="12" aria-hidden="true" />
                {{ isEditingPreview ? '收起' : '换句试听' }}
              </base-button>
            </div>

            <!-- 默认收起，仅点击「换句试听」时轻量展开 -->
            <div v-if="isEditingPreview" class="voice-preview__editor">
              <div class="voice-preview__presets">
                <base-button
                  v-for="item in previewTemplates"
                  :key="item.label"
                  variant="ghost"
                  size="xs"
                  @click="handleApplyPreviewTemplate(item.text)"
                >
                  {{ item.label }}
                </base-button>
              </div>

              <textarea
                v-model="previewText"
                rows="2"
                class="voice-preview__textarea"
                :maxlength="previewMaxChars"
                aria-label="自定义复刻试听台词"
                placeholder="输入想试听的台词，支持 (sighs) 语气词与 <#0.4#> 停顿"
              />

              <div class="voice-preview__editor-foot u-tabular">
                <span>{{ previewCharCount }} / {{ previewMaxChars }}</span>
                <base-button
                  variant="secondary"
                  size="xs"
                  :loading="isRegeneratingPreview"
                  @click="handleRegeneratePreview"
                >
                  重新生成试听
                </base-button>
              </div>
            </div>
          </div>

          <!-- 极简音色信息：仅音色名称 + 性别/年龄段 -->
          <div class="voice-profile">
            <div class="voice-profile__field">
              <label for="voice-clone-name" class="voice-profile__label">
                音色名称 <span class="voice-profile__required">*</span>
              </label>
              <base-input
                id="voice-clone-name"
                v-model="label"
                clearable
                required
                :invalid="hasLabelError"
                placeholder="给这个声音起个好记的名字，例如：清冷青年音"
                @input="hasLabelError = false"
                @keydown.enter.prevent="handleSaveVoice"
              />
              <p v-if="hasLabelError" class="voice-error" role="alert">请填写音色名称</p>
            </div>

            <div class="voice-profile__traits">
              <div class="voice-profile__field">
                <span class="voice-profile__label">声线性别</span>
                <base-segmented v-model="gender" size="sm" :options="genderOptions" aria-label="声线性别" />
              </div>

              <div class="voice-profile__field">
                <span class="voice-profile__label">年龄段</span>
                <base-segmented v-model="ageGroup" size="sm" :options="ageGroupOptions" aria-label="声线年龄段" />
              </div>
            </div>
          </div>

          <!-- 所有低频技术参数默认折叠收纳，零打扰 -->
          <details class="voice-advanced">
            <summary class="voice-advanced__summary">
              <base-icon icon="SlidersHorizontal" :size="15" aria-hidden="true" />
              <strong>高级设置</strong>
              <span class="voice-advanced__summary-hint">{{ advancedSummary }}</span>
              <base-icon icon="ChevronDown" class="voice-advanced__arrow" :size="15" aria-hidden="true" />
            </summary>

            <div class="voice-advanced__detail">
              <div class="voice-advanced__switches">
                <div class="voice-advanced__switch-row">
                  <div>
                    <strong>智能降噪</strong>
                    <p>清理室内底噪，推荐保持开启</p>
                  </div>
                  <base-switch v-model="needNoiseReduction" aria-label="开启智能降噪" />
                </div>

                <div class="voice-advanced__switch-row">
                  <div>
                    <strong>音量归一化</strong>
                    <p>均衡参考干声响度，避免偏轻或爆音</p>
                  </div>
                  <base-switch v-model="needVolumeNormalization" aria-label="开启音量归一化" />
                </div>

                <div class="voice-advanced__switch-row">
                  <div>
                    <strong>AIGC 合规标识</strong>
                    <p>在合成音频末尾写入平台合规音频标识</p>
                  </div>
                  <base-switch v-model="aigcWatermark" aria-label="开启 AIGC 合规标识" />
                </div>
              </div>

              <div class="voice-advanced__model">
                <span class="voice-profile__label">合成模型</span>
                <base-select v-model="model" size="sm" :options="modelOptions" aria-label="MiniMax 合成模型" />
              </div>

              <div class="voice-prompt-box">
                <div class="voice-prompt-box__head">
                  <div>
                    <strong>8 秒增强示例音频（可选）</strong>
                    <p>补充一段 8 秒内清晰语音及逐字稿，可进一步提升还原度</p>
                  </div>
                  <div class="voice-prompt-box__actions">
                    <base-button variant="secondary" size="xs" @click="handleOpenPromptPicker">
                      <base-icon icon="Upload" :size="12" aria-hidden="true" />
                      {{ promptAudio ? '更换音频' : '上传音频' }}
                    </base-button>
                    <base-button v-if="promptAudio" variant="ghost" size="xs" @click="handleClearPromptAudio">
                      清除
                    </base-button>
                  </div>
                </div>

                <input
                  ref="promptInput"
                  type="file"
                  hidden
                  accept=".wav,.mp3,.m4a,audio/wav,audio/mpeg,audio/mp4,audio/x-m4a"
                  aria-label="上传 8 秒内增强示例音频"
                  @change="handlePromptInputChange"
                />

                <p v-if="promptAudio" class="voice-prompt-box__file u-tabular">
                  已选：{{ promptAudio.name }}（{{ formatAudioDuration(promptAudio.durationSec) }} ·
                  {{ formatFileSize(promptAudio.sizeBytes) }}）
                </p>

                <base-input
                  v-model="promptText"
                  size="sm"
                  clearable
                  aria-label="示例音频对应逐字稿"
                  placeholder="上传增强音频后，填写对应的准确逐字稿"
                  @input="promptAudioError = ''"
                />
                <p v-if="promptAudioError" class="voice-error" role="alert">{{ promptAudioError }}</p>
              </div>

              <div class="voice-advanced__foot">
                <span class="voice-advanced__path u-tabular" :title="previewPaths.sourceAudioPath">
                  Voice ID：{{ remoteVoiceId }} · 本地干声：{{ previewPaths.sourceAudioPath }}
                </span>
                <base-button
                  variant="secondary"
                  size="xs"
                  :loading="isRegeneratingPreview"
                  @click="handleRegeneratePreview"
                >
                  按新参数刷新试听
                </base-button>
              </div>
            </div>
          </details>
        </section>
      </div>
    </div>

    <template #footer>
      <footer class="create-footer">
        <div class="create-footer__actions">
          <div class="voice-footer-hint">
            <template v-if="step === 1">
              <base-icon icon="Info" :size="14" aria-hidden="true" />
              <span>本地将保留原始参考干声副本，便于随时重新复刻</span>
            </template>

            <template v-else>
              <span>保存后为 7 天临时试听音色，首次正式配音自动长期保留</span>
              <button
                type="button"
                class="voice-footer-hint__help"
                aria-label="了解试听中音色 7 天保留规则"
                title="为什么只保留 7 天？"
                @click="isTrialHelpOpen = true"
              >
                <base-icon icon="CircleHelp" :size="14" aria-hidden="true" />
              </button>
            </template>
          </div>

          <div class="voice-footer-buttons">
            <base-button
              v-if="step === 1"
              variant="secondary"
              :disabled="isCloning || isReadingAudio"
              @click="handleCancel"
            >
              取消
            </base-button>
            <base-button
              v-else
              variant="secondary"
              :disabled="isSubmitting || isRegeneratingPreview"
              @click="handlePreviousStep"
            >
              上一步
            </base-button>

            <base-button
              v-if="step === 1"
              class="create-footer__primary"
              variant="primary"
              :loading="isCloning || isReadingAudio"
              @click="handleNextStep"
            >
              下一步：生成复刻
              <base-icon v-if="!isCloning && !isReadingAudio" icon="ArrowRight" :size="14" aria-hidden="true" />
            </base-button>

            <base-button
              v-else
              class="create-footer__primary"
              variant="primary"
              :loading="isSubmitting"
              @click="handleSaveVoice"
            >
              保存音色
            </base-button>
          </div>
        </div>
      </footer>
    </template>

    <voice-trial-help-dialog v-model="isTrialHelpOpen" />
  </base-page>
</template>

<script setup lang="ts">
import VoiceTrialHelpDialog from '@/components/business/voice-trial-help-dialog/index.vue';
import VoiceRecorderPanel from './components/voice-recorder-panel/index.vue';
import { useVoiceCloneCreate } from './composables/use-voice-clone-create';
import { formatAudioDuration, formatFileSize } from '@/utils';

const {
  previewTemplates,
  previewMaxChars,
  genderOptions,
  ageGroupOptions,
  modelOptions,
  currentTrack,
  step,
  isCloning,
  cloningStepText,
  sourceAudio,
  sourceAudioError,
  isReadingAudio,
  isAuthorized,
  hasAuthError,
  label,
  gender,
  ageGroup,
  hasLabelError,
  model,
  needNoiseReduction,
  needVolumeNormalization,
  aigcWatermark,
  previewText,
  previewCharCount,
  isEditingPreview,
  isRegeneratingPreview,
  promptAudio,
  promptAudioError,
  promptText,
  remoteVoiceId,
  previewPaths,
  advancedSummary,
  isSubmitting,
  isTrialHelpOpen,
  isSourcePlaying,
  isDemoPlaying,
  handleSelectSourceFile,
  handleRecordedAudio,
  handleLoadSampleAudio,
  handleClearSourceAudio,
  handleTogglePlaySource,
  handleNextStep,
  handlePreviousStep,
  handleSelectPromptFile,
  handleClearPromptAudio,
  handleApplyPreviewTemplate,
  handleRegeneratePreview,
  handleTogglePlayDemo,
  handleSaveVoice,
  handleCancel,
} = useVoiceCloneCreate();

const containerRef = useTemplateRef<HTMLElement>('containerRef');
const sourceInput = useTemplateRef<HTMLInputElement>('sourceInput');
const promptInput = useTemplateRef<HTMLInputElement>('promptInput');

const handleOpenSourcePicker = (): void => {
  sourceInput.value?.click();
};

const handleOpenPromptPicker = (): void => {
  promptInput.value?.click();
};

const handleSourceInputChange = (): void => {
  const input = sourceInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  void handleSelectSourceFile(file);
};

const handlePromptInputChange = (): void => {
  const input = promptInput.value;
  const file = input?.files?.[0];
  if (!input || !file) return;
  input.value = '';
  void handleSelectPromptFile(file);
};

watch(
  [step, isCloning],
  () => {
    containerRef.value?.scrollIntoView({ block: 'start' });
  },
  { flush: 'post' }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
