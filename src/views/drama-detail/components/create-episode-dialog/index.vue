<template>
  <base-dialog
    v-model="isOpen"
    :title="dialogTitle"
    :width="dialogWidth"
    align-center
    destroy-on-close
    :close-on-click-modal="!isGeneratingScript"
    :close-on-press-escape="!isGeneratingScript"
    :show-close="!isGeneratingScript"
    @closed="handleResetForm"
  >
    <!-- 外部剧本模式：贴完正文后自动生成剧本的过渡态 -->
    <div v-if="isGeneratingScript" class="episode-generating" role="status">
      <base-spark-loading :size="34" label="正在拆解生成表演剧本预览" />
      <h3 class="episode-generating__title">
        正在为《{{ episodeTitle.trim() || `第 ${nextIndex} 集` }}》拆解表演剧本…
      </h3>
      <p class="episode-generating__desc">
        Agent 正结合作品档案、角色声线与本地素材库，按 MiniMax Speech 2.8 规范拆解说话人、情绪、气口停顿、BGM
        与音效锚点；生成后将先展示预览供你与 AI 微调。
      </p>
    </div>

    <!-- 模式 A：关联本地原创小说 -> 挑选具体某一章（已建集与未定稿章节禁止选择） -->
    <div v-else-if="isLinkedNovel" class="episode-novel">
      <aside class="episode-novel__list" aria-label="本地小说章节列表">
        <div class="episode-novel__head">
          <strong>《{{ linkedNovel?.title }}》章节</strong>
          <span class="u-tabular">可选 {{ selectableChapters.length }}/{{ linkedNovel?.chapters.length ?? 0 }}</span>
        </div>

        <div v-if="!linkedNovel || linkedNovel.chapters.length === 0" class="episode-novel__empty">
          <p>关联的小说还没有章节。</p>
        </div>

        <div v-else class="chapter-items">
          <button
            v-for="chapter in linkedNovel.chapters"
            :key="chapter.id"
            type="button"
            class="chapter-item"
            :class="{
              'chapter-item--selected': selectedChapterId === chapter.id,
              'chapter-item--disabled': isChapterDisabled(chapter),
            }"
            :disabled="isChapterDisabled(chapter)"
            :title="getChapterDisabledReason(chapter)"
            @click="handleSelectChapter(chapter.id)"
          >
            <div class="chapter-item__top">
              <strong class="chapter-item__title">{{ formatChapterHeading(chapter.index, chapter.title) }}</strong>
              <span v-if="usedChapterIds.has(chapter.id)" class="chapter-item__used">已建集</span>
              <span v-else-if="isChapterReadyForEpisode(chapter)" class="chapter-item__ready">已定稿 · 含剧本</span>
              <span v-else class="chapter-item__locked">未定稿</span>
            </div>
            <span class="chapter-item__meta u-tabular">
              <template v-if="usedChapterIds.has(chapter.id)">已创建为剧集，不可重复选择</template>
              <template v-else-if="!isChapterReadyForEpisode(chapter)">请先在「原创小说」定稿生成剧本</template>
              <template v-else>
                {{ chapter.content.trim().length }} 字 · {{ chapter.script?.cues.length ?? 0 }} 条剧本台词
              </template>
            </span>
          </button>
        </div>
      </aside>

      <div class="episode-novel__editor">
        <div v-if="selectableChapters.length === 0" class="episode-novel__blocked">
          <base-icon icon="Info" :size="20" aria-hidden="true" />
          <strong>当前没有可新建剧集的章节</strong>
          <p>
            已建过剧集的章节不可重复选择；尚未定稿的章节需先在「原创小说」单集编写台中点击「定稿」生成剧本后，再回到这里选用。
          </p>
        </div>

        <template v-else>
          <div class="field-item">
            <label class="field-label" for="ep-novel-title">剧集标题</label>
            <base-input id="ep-novel-title" v-model="episodeTitle" clearable placeholder="例如：第 1 集 · 破庙夜雨" />
          </div>

          <div class="field-item field-item--grow">
            <div class="field-label-row">
              <label class="field-label" for="ep-novel-text">本集定稿正文快照（将直接继承该章表演剧本）</label>
              <span class="field-counter u-tabular">{{ sourceText.trim().length }} 字</span>
            </div>
            <textarea
              id="ep-novel-text"
              v-model="sourceText"
              rows="11"
              class="big-textarea"
              readonly
              placeholder="选择左侧已定稿章节查看正文快照……"
            />
            <p class="field-hint">
              创建后将直接继承该章节定稿时生成的表演剧本（共 {{ selectedChapter?.script?.cues.length ?? 0 }}
              条台词）进入导演台，无需重复拆本；已建集章节会自动锁定防重。
            </p>
          </div>
        </template>
      </div>
    </div>

    <!-- 模式 B：外部剧本（我有剧本）两步流 -> 第 1 步贴原文 / 第 2 步剧本预览 + 底部 AI 微调 -->
    <div v-else class="episode-manual">
      <ol class="manual-steps" aria-label="外部剧本建集步骤">
        <li
          class="manual-steps__item"
          :class="{
            'manual-steps__item--active': manualStep === 'input',
            'manual-steps__item--done': manualStep === 'preview',
          }"
        >
          <span class="manual-steps__num u-tabular">1</span>
          <span>粘贴或导入原文</span>
        </li>
        <li class="manual-steps__sep" aria-hidden="true" />
        <li class="manual-steps__item" :class="{ 'manual-steps__item--active': manualStep === 'preview' }">
          <span class="manual-steps__num u-tabular">2</span>
          <span>剧本预览与 AI 微调</span>
        </li>
      </ol>

      <!-- Step 1：输入原文 -->
      <template v-if="manualStep === 'input'">
        <div class="field-item">
          <label class="field-label" for="ep-manual-title">剧集标题</label>
          <base-input id="ep-manual-title" v-model="episodeTitle" clearable :placeholder="defaultTitlePlaceholder" />
        </div>

        <div class="field-item">
          <div class="field-label-row">
            <label class="field-label" for="ep-manual-text"> 粘贴本集文本 <span class="field-required">*</span> </label>
            <div class="field-tools">
              <span class="field-counter u-tabular">{{ sourceText.trim().length }} 字</span>
              <base-button variant="ghost" size="xs" @click="handleFillSampleText">
                <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
                <span>填入示例片段</span>
              </base-button>
              <input
                ref="fileInputRef"
                type="file"
                hidden
                accept=".txt,.md,text/plain,text/markdown"
                @change="handleImportFile"
              />
              <base-button variant="ghost" size="xs" @click="handleTriggerFileImport">
                <base-icon icon="Upload" :size="13" aria-hidden="true" />
                <span>导入 .txt / .md</span>
              </base-button>
            </div>
          </div>

          <textarea
            id="ep-manual-text"
            v-model="sourceText"
            rows="12"
            class="big-textarea"
            :class="{ 'big-textarea--invalid': hasTextError }"
            placeholder="在此粘贴本集自备正文或对话剧本；点击下一步先生成表演剧本预览，可在底部对话框继续与 AI 微调，确认后再进入合成台……"
            @input="hasTextError = false"
          />
          <p v-if="hasTextError" class="field-error">请先粘贴或导入本集正文内容</p>
        </div>
      </template>

      <!-- Step 2：表演剧本预览 + 音效/BGM 素材核对 + 底部 AI 对话微调 -->
      <div v-else-if="previewState" class="script-preview">
        <div class="script-preview__summary">
          <div class="script-preview__stats u-tabular">
            <span>共 {{ previewState.lines.length }} 句台词</span>
            <span>预估时长 {{ previewDurationLabel }}</span>
            <span>音效 {{ previewSfxSummary.total }} 处</span>
            <span v-if="previewSfxSummary.missing > 0" class="script-preview__warn-badge">
              <base-icon icon="AlertTriangle" :size="12" aria-hidden="true" />
              {{ previewSfxSummary.missing }} 处待补素材
            </span>
            <span v-else class="script-preview__ok-badge">
              <base-icon icon="CheckCircle2" :size="12" aria-hidden="true" />
              音效已全部命中本地库
            </span>
          </div>

          <div class="script-preview__bgm-bar">
            <span class="script-preview__bgm-label">
              <base-icon icon="Music" :size="13" aria-hidden="true" />
              本集配乐：
            </span>
            <button
              v-for="seg in previewState.bgmSegments"
              :key="seg.id"
              type="button"
              class="script-preview__bgm-pill"
              title="点击从本地素材库更换该段背景音乐"
              @click="handleOpenBgmPicker(seg.id)"
            >
              <span>{{ seg.name }}</span>
              <span class="script-preview__bgm-mood">{{ seg.mood }}</span>
              <span class="script-preview__bgm-range u-tabular">
                #{{ seg.fromLineOrder }}–{{ seg.toLineOrder ?? '尾' }}
              </span>
            </button>
          </div>
        </div>

        <base-scrollbar class="script-preview__scroll" view-class="script-preview__list">
          <article v-for="line in previewState.lines" :key="line.id" class="preview-cue">
            <div class="preview-cue__top">
              <span class="preview-cue__order u-tabular">{{ String(line.order).padStart(2, '0') }}</span>

              <base-select
                :model-value="line.speakerId"
                :options="speakerOptions"
                size="sm"
                class="preview-cue__speaker"
                aria-label="说话角色"
                @update:model-value="handleChangePreviewSpeaker(line.id, String($event))"
              />

              <base-select
                :model-value="line.emotion"
                :options="emotionOptions"
                size="sm"
                class="preview-cue__emotion"
                aria-label="表演情绪"
                @update:model-value="handleChangePreviewEmotion(line.id, String($event))"
              />

              <span class="preview-cue__meta u-tabular">
                {{ line.durationSec.toFixed(1) }}s · 气口 {{ line.gapSec.toFixed(1) }}s
                <template v-if="line.speed !== 1"> · {{ line.speed.toFixed(2) }}×</template>
              </span>

              <base-button variant="ghost" size="xs" @click="handleOpenLineSfxPicker(line.id)">
                <base-icon icon="Plus" :size="12" aria-hidden="true" />
                <span>加音效</span>
              </base-button>
            </div>

            <textarea
              v-model="line.text"
              rows="2"
              class="preview-cue__text"
              :aria-label="`第 ${line.order} 句台词正文`"
            />

            <div v-if="line.sfxPins.length > 0" class="preview-cue__sfx-row">
              <div
                v-for="pin in line.sfxPins"
                :key="pin.id"
                class="preview-pin"
                :class="{ 'preview-pin--missing': !resolveSfxPinAsset(pin) }"
              >
                <button type="button" class="preview-pin__main" @click="handleClickPreviewPin(line.id, pin)">
                  <base-icon
                    :icon="resolveSfxPinAsset(pin) ? pin.icon : 'AlertTriangle'"
                    :size="13"
                    aria-hidden="true"
                  />
                  <span>{{ pin.name }}</span>
                  <span v-if="resolveSfxPinAsset(pin)" class="preview-pin__state">已匹配</span>
                  <span v-else class="preview-pin__state preview-pin__state--warn">待补素材 · 点击处理</span>
                </button>
                <button
                  type="button"
                  class="preview-pin__del"
                  title="移除此音效"
                  aria-label="移除此音效"
                  @click="handleRemovePreviewPin(line.id, pin.id)"
                >
                  <base-icon icon="X" :size="12" aria-hidden="true" />
                </button>
              </div>
            </div>
          </article>
        </base-scrollbar>

        <!-- 底部 AI 对话微调区 -->
        <section class="preview-chat" aria-label="底部 AI 剧本微调对话">
          <div v-if="previewChatMessages.length > 0" class="preview-chat__history">
            <div
              v-for="msg in previewChatMessages"
              :key="msg.id"
              class="preview-chat__msg"
              :class="`preview-chat__msg--${msg.role}`"
            >
              <span class="preview-chat__role">{{ msg.role === 'user' ? '你' : 'AI 编导' }}</span>
              <span class="preview-chat__content">{{ msg.content }}</span>
            </div>
          </div>

          <div class="preview-chat__quick">
            <button
              v-for="quick in previewQuickPrompts"
              :key="quick"
              type="button"
              class="preview-chat__chip"
              @click="handleApplyPreviewPrompt(quick)"
            >
              {{ quick }}
            </button>
          </div>

          <form class="preview-chat__bar" @submit.prevent="handleSendPreviewPrompt">
            <base-input
              v-model="previewPrompt"
              size="sm"
              class="preview-chat__input"
              placeholder="继续跟 AI 微调剧本，例如：把对话气口收紧 20% / 第 2 句改冷笑 / 把第 1 段背景音乐换成悬疑…"
            />
            <base-button variant="secondary" size="sm" type="submit" :disabled="!previewPrompt.trim()">
              <base-icon icon="Send" :size="13" aria-hidden="true" />
              <span>发送微调</span>
            </base-button>
          </form>
        </section>
      </div>
    </div>

    <template #footer="{ close }">
      <div class="ep-foot">
        <div class="ep-foot__left">
          <base-button
            v-if="!isLinkedNovel && manualStep === 'preview'"
            variant="ghost"
            size="sm"
            @click="handleBackToInput"
          >
            <base-icon icon="ArrowLeft" :size="14" aria-hidden="true" />
            <span>返回修改原文</span>
          </base-button>
          <span class="ep-foot__hint">
            <template v-if="isLinkedNovel">将直接携带原小说定稿剧本进入导演台编辑页</template>
            <template v-else-if="manualStep === 'input'">下一步将先生成表演剧本预览，确认后再进入合成台</template>
            <template v-else-if="previewSfxSummary.missing > 0">
              尚有 {{ previewSfxSummary.missing }} 处待补音效，可现在点黄标导入，也可先进入合成台后续处理
            </template>
            <template v-else>剧本预览与素材均已核对，确认后将正式创建剧集并进入合成台</template>
          </span>
        </div>

        <div class="ep-foot__actions">
          <base-button variant="secondary" :disabled="isGeneratingScript" @click="close">取消</base-button>
          <base-button
            v-if="isLinkedNovel"
            variant="primary"
            :disabled="!selectedChapter"
            @click="handleSubmitLinkedNovel"
          >
            <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
            <span>继承剧本并进入制作</span>
          </base-button>
          <base-button
            v-else-if="manualStep === 'input'"
            variant="primary"
            :loading="isGeneratingScript"
            @click="handleGeneratePreview"
          >
            <base-icon v-if="!isGeneratingScript" icon="Sparkles" :size="14" aria-hidden="true" />
            <span>生成表演剧本预览</span>
          </base-button>
          <base-button v-else variant="primary" @click="handleConfirmManualEpisode">
            <base-icon icon="Check" :size="14" aria-hidden="true" />
            <span>确认剧本，进入合成</span>
          </base-button>
        </div>
      </div>
    </template>

    <asset-picker-dialog
      v-model="isAssetPickerOpen"
      :mode="assetPickerMode"
      @select-sfx="handleSelectSfxAsset"
      @select-bgm="handleSelectBgmAsset"
    />

    <missing-sfx-dialog
      v-model="isMissingDialogOpen"
      :pin-name="missingPinContext?.pin.name ?? ''"
      :en-keyword="missingPinContext?.pin.enKeyword"
      @resolve="handleResolveMissingPin"
      @remove="handleRemoveMissingPin"
    />
  </base-dialog>
</template>

<script setup lang="ts">
import AssetPickerDialog from '@/components/business/asset-picker-dialog/index.vue';
import MissingSfxDialog from '@/components/business/missing-sfx-dialog/index.vue';
import { toast, useAudioPlayer } from '@/composables';
import { formatChapterHeading } from '@/engine/novel-quality';
import { useAppStore, useAssetsStore } from '@/stores';
import { episodeDisplayTitle } from '@/utils';
import {
  applyScriptPreviewAiInstruction,
  buildWorkbenchStateFromChapterScript,
  EMOTION_PRESETS,
  EXTERNAL_SCRIPT_SAMPLE_TEXT,
  formatClock,
  parseSourceTextToWorkbenchState,
  recalculateTimeline,
} from '@/views/drama-workbench/mock-episode-script';
import type {
  AssetLibraryTab,
  BgmAssetItem,
  DramaProject,
  EpisodeWorkbenchState,
  NovelChapter,
  ScriptSfxPin,
  SelectOption,
  SfxAssetItem,
} from '@/types';

const isOpen = defineModel<boolean>({ default: false });

interface Props {
  /**
   * 本次操作所属的剧目
   */
  drama: DramaProject;
}

const props = defineProps<Props>();

interface Emits {
  /**
   * 创建成功后传递单集标识
   */
  created: [episodeId: string];
}

const emits = defineEmits<Emits>();

const appStore = useAppStore();
const assetsStore = useAssetsStore();
const player = useAudioPlayer();
const { getNovelById, createEpisode, setWorkbenchState, updateEpisodeWorkbenchMeta } = appStore;

const episodeTitle = ref('');
const sourceText = ref('');
const selectedChapterId = ref('');
const hasTextError = ref(false);
const isGeneratingScript = ref(false);
const manualStep = ref<'input' | 'preview'>('input');
const previewState = ref<EpisodeWorkbenchState | null>(null);
const previewPrompt = ref('');
const previewChatMessages = ref<{ id: string; role: 'user' | 'assistant'; content: string }[]>([]);

const isAssetPickerOpen = ref(false);
const assetPickerMode = ref<AssetLibraryTab>('sfx');
const pickingLineId = ref('');
const pickingBgmSegmentId = ref('');

const isMissingDialogOpen = ref(false);
const missingPinContext = ref<{ lineId: string; pin: ScriptSfxPin } | null>(null);

const fileInputRef = useTemplateRef<HTMLInputElement>('fileInputRef');

let importVersion = 0;
let generateTimer: ReturnType<typeof setTimeout> | undefined;

const previewQuickPrompts: readonly string[] = [
  '把对话气口整体收紧 20%',
  '把旁白情绪调为低沉',
  '把第 1 段背景音乐换成悬疑',
  '给最后一句加上远处闷雷音效',
];

const linkedNovel = computed(() => (props.drama.linkedNovelId ? getNovelById(props.drama.linkedNovelId) : undefined));
const isLinkedNovel = computed(() => props.drama.sourceType === 'novel' && Boolean(linkedNovel.value));
const nextIndex = computed(() => props.drama.episodes.length + 1);
const defaultTitlePlaceholder = computed(() => `例如：第 ${nextIndex.value} 集 · 开篇`);

const dialogWidth = computed(() => {
  if (isLinkedNovel.value) return 860;
  return manualStep.value === 'preview' ? 980 : 760;
});

const dialogTitle = computed(() => {
  if (isLinkedNovel.value) return `新建剧集 · 从《${linkedNovel.value?.title}》选用章节`;
  return manualStep.value === 'preview' ? '新建剧集 · 表演剧本预览与 AI 微调' : '新建剧集 · 粘贴文本生成剧本';
});

const speakerOptions = computed<SelectOption[]>(() =>
  props.drama.characters.map((c) => ({ value: c.id, label: c.name }))
);

const emotionOptions: readonly SelectOption[] = EMOTION_PRESETS.map((emo) => ({ value: emo, label: emo }));

const usedChapterIds = computed(
  () => new Set(props.drama.episodes.map((ep) => ep.sourceChapterId).filter((id): id is string => Boolean(id)))
);

const isChapterReadyForEpisode = (chapter: NovelChapter): boolean =>
  chapter.status === 'final' &&
  chapter.content.trim().length > 0 &&
  Boolean(chapter.script && chapter.script.cues.length > 0);

const isChapterDisabled = (chapter: NovelChapter): boolean =>
  usedChapterIds.value.has(chapter.id) || !isChapterReadyForEpisode(chapter);

const getChapterDisabledReason = (chapter: NovelChapter): string | undefined => {
  if (usedChapterIds.value.has(chapter.id)) return '该章节已创建过剧集，禁止重复选择';
  if (!isChapterReadyForEpisode(chapter)) return '该章节尚未在原创小说中定稿生成剧本，暂不可选';
  return undefined;
};

const selectableChapters = computed(() => (linkedNovel.value?.chapters ?? []).filter((ch) => !isChapterDisabled(ch)));

const selectedChapter = computed(() => {
  const found = linkedNovel.value?.chapters.find((item) => item.id === selectedChapterId.value);
  return found && !isChapterDisabled(found) ? found : undefined;
});

const resolveSfxPinAsset = (pin: ScriptSfxPin): SfxAssetItem | undefined =>
  assetsStore.matchSfxAsset(pin.name, pin.assetId);

const previewSfxSummary = computed(() => {
  const lines = previewState.value?.lines ?? [];
  let total = 0;
  let missing = 0;
  for (const line of lines) {
    for (const pin of line.sfxPins) {
      total += 1;
      if (!resolveSfxPinAsset(pin)) missing += 1;
    }
  }
  return { total, missing };
});

const previewDurationLabel = computed(() => {
  const lastLine = previewState.value?.lines.at(-1);
  const totalSec = lastLine ? lastLine.startSec + lastLine.durationSec : 0;
  return totalSec > 0 ? formatClock(totalSec) : '00:00';
});

const handleSelectChapter = (chapterId: string): void => {
  const chapter = linkedNovel.value?.chapters.find((item) => item.id === chapterId);
  if (!chapter || isChapterDisabled(chapter)) return;
  selectedChapterId.value = chapter.id;
  const subtitle = episodeDisplayTitle(chapter.title);
  const prefix = '第 ' + nextIndex.value + ' 集';
  episodeTitle.value = /^第\s*\d+\s*章$/u.test(subtitle) ? prefix : prefix + ' · ' + subtitle;
  sourceText.value = chapter.content;
  hasTextError.value = false;
};

const handleFillSampleText = (): void => {
  sourceText.value = EXTERNAL_SCRIPT_SAMPLE_TEXT;
  if (!episodeTitle.value.trim() || episodeTitle.value.trim() === `第 ${nextIndex.value} 集`) {
    episodeTitle.value = `第 ${nextIndex.value} 集 · 三更旧账`;
  }
  hasTextError.value = false;
};

const handleTriggerFileImport = (): void => {
  fileInputRef.value?.click();
};

const handleImportFile = async (event: Event): Promise<void> => {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const version = ++importVersion;
  input.value = '';
  if (!/\.(txt|md)$/i.test(file.name)) {
    toast.warning('请选择 TXT 或 Markdown 文件');
    return;
  }
  try {
    const content = await file.text();
    if (version !== importVersion || !isOpen.value) return;
    sourceText.value = content.trim();
    if (!episodeTitle.value.trim()) {
      episodeTitle.value = file.name.replace(/\.(txt|md)$/i, '');
    }
    hasTextError.value = false;
    toast.success(`已导入 ${file.name}`);
  } catch {
    if (version === importVersion) toast.error('读取文本文件失败');
  }
};

const syncParsedEpisodeMeta = (episodeId: string, state: EpisodeWorkbenchState): void => {
  const lastLine = state.lines.at(-1);
  const totalSec = lastLine ? lastLine.startSec + lastLine.durationSec : 0;
  const flaggedCount = state.lines.filter((line) => line.confidence !== undefined).length;
  updateEpisodeWorkbenchMeta(props.drama.id, episodeId, {
    lineCount: state.lines.length,
    flaggedCount,
    durationText: totalSec > 0 ? formatClock(totalSec) : '00:00',
    status: 'reviewing',
  });
};

const handleSubmitLinkedNovel = (): void => {
  if (!isOpen.value || isGeneratingScript.value) return;
  const chapter = selectedChapter.value;
  if (!chapter || !chapter.script) {
    toast.warning('请选择一个尚未建集的已定稿章节');
    return;
  }
  const created = createEpisode(props.drama.id, {
    title: episodeTitle.value.trim() || `第 ${nextIndex.value} 集`,
    sourceText: chapter.content.trim(),
    sourceChapterId: chapter.id,
    sourceChapterTitle: formatChapterHeading(chapter.index, chapter.title),
  });
  if (!created) {
    toast.error('剧目已不可用，请返回列表后重试');
    return;
  }
  const parsedState = buildWorkbenchStateFromChapterScript(created, chapter.script, props.drama.characters);
  setWorkbenchState(created.id, parsedState);
  syncParsedEpisodeMeta(created.id, parsedState);
  toast.success(`已新建「${created.title}」并直接继承定稿剧本`);
  isOpen.value = false;
  emits('created', created.id);
};

const handleGeneratePreview = (): void => {
  if (!isOpen.value || isGeneratingScript.value) return;
  if (!sourceText.value.trim()) {
    hasTextError.value = true;
    toast.warning('请先粘贴或导入本集文本内容');
    return;
  }

  isGeneratingScript.value = true;
  clearTimeout(generateTimer);
  generateTimer = setTimeout(() => {
    isGeneratingScript.value = false;
    if (!isOpen.value) return;

    const draftEpisode = {
      id: `draft-ep-${Date.now()}`,
      dramaId: props.drama.id,
      index: nextIndex.value,
      title: episodeTitle.value.trim() || `第 ${nextIndex.value} 集`,
      sourceText: sourceText.value.trim(),
      status: 'draft' as const,
      lineCount: 0,
      flaggedCount: 0,
      durationText: '00:00',
      estimatedCost: '¥0.00',
      updatedAt: '刚刚',
    };
    const parsed = parseSourceTextToWorkbenchState(draftEpisode, props.drama.characters);

    // 尝试将生成的 BGM 段对齐到当前本地素材库
    parsed.bgmSegments.forEach((seg, idx) => {
      const matched = assetsStore.matchBgmAsset(idx === 0 ? '悬疑' : '紧张');
      if (matched) {
        seg.name = matched.name;
        seg.mood = matched.mood;
        seg.assetId = matched.id;
      }
    });

    previewState.value = parsed;
    manualStep.value = 'preview';
    const missingCount = parsed.lines.reduce(
      (sum, line) => sum + line.sfxPins.filter((pin) => !resolveSfxPinAsset(pin)).length,
      0
    );
    previewChatMessages.value = [
      {
        id: `prev-init-${Date.now()}`,
        role: 'assistant',
        content: `已拆解完成：共 ${parsed.lines.length} 句台词、${parsed.bgmSegments.length} 段背景音乐。${
          missingCount > 0
            ? `其中 ${missingCount} 处音效未命中本地素材库（已标黄「待补素材」），你可以点黄标去爱给网/Freesound 下载拖入，或在下方直接跟我说如何调整剧本。`
            : '所有音效均已自动命中本地素材库；你可以在下方直接跟我继续微调剧本，确认后再进入合成台。'
        }`,
      },
    ];
  }, 360);
};

const handleBackToInput = (): void => {
  manualStep.value = 'input';
};

const handleChangePreviewSpeaker = (lineId: string, speakerId: string): void => {
  const line = previewState.value?.lines.find((item) => item.id === lineId);
  if (!line) return;
  line.speakerId = speakerId;
  line.confidence = undefined;
};

const handleChangePreviewEmotion = (lineId: string, emotion: string): void => {
  const line = previewState.value?.lines.find((item) => item.id === lineId);
  if (!line) return;
  line.emotion = emotion;
};

const handleOpenLineSfxPicker = (lineId: string): void => {
  pickingLineId.value = lineId;
  assetPickerMode.value = 'sfx';
  isAssetPickerOpen.value = true;
};

const handleOpenBgmPicker = (segmentId: string): void => {
  pickingBgmSegmentId.value = segmentId;
  assetPickerMode.value = 'bgm';
  isAssetPickerOpen.value = true;
};

const handleSelectSfxAsset = (asset: SfxAssetItem): void => {
  const line = previewState.value?.lines.find((item) => item.id === pickingLineId.value);
  if (!line) return;
  line.sfxPins.push({
    id: `sfx-pick-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: asset.name,
    icon: asset.icon,
    offsetSec: Number((line.durationSec * 0.5).toFixed(1)),
    durationSec: asset.durationSec,
    volume: 0.85,
    assetId: asset.id,
  });
  toast.success(`已为第 ${line.order} 句添加音效「${asset.name}」`);
};

const handleSelectBgmAsset = (asset: BgmAssetItem): void => {
  const seg = previewState.value?.bgmSegments.find((item) => item.id === pickingBgmSegmentId.value);
  if (!seg) return;
  seg.name = asset.name;
  seg.mood = asset.mood;
  seg.assetId = asset.id;
  toast.success(`背景音乐已更换为「${asset.name}」`);
};

const handleClickPreviewPin = (lineId: string, pin: ScriptSfxPin): void => {
  const matched = resolveSfxPinAsset(pin);
  if (matched) {
    player.playTrack(assetsStore.toSfxPlayerTrack(matched));
    return;
  }
  missingPinContext.value = { lineId, pin };
  isMissingDialogOpen.value = true;
};

const handleRemovePreviewPin = (lineId: string, pinId: string): void => {
  const line = previewState.value?.lines.find((item) => item.id === lineId);
  if (!line) return;
  line.sfxPins = line.sfxPins.filter((item) => item.id !== pinId);
};

const handleResolveMissingPin = (asset: SfxAssetItem): void => {
  const ctx = missingPinContext.value;
  if (!ctx || !previewState.value) return;
  const line = previewState.value.lines.find((item) => item.id === ctx.lineId);
  const pin = line?.sfxPins.find((item) => item.id === ctx.pin.id);
  if (!pin) return;
  pin.name = asset.name;
  pin.icon = asset.icon;
  pin.durationSec = asset.durationSec;
  pin.assetId = asset.id;
  toast.success(`已补齐音效「${asset.name}」并同步匹配`);
};

const handleRemoveMissingPin = (): void => {
  const ctx = missingPinContext.value;
  if (!ctx) return;
  handleRemovePreviewPin(ctx.lineId, ctx.pin.id);
  toast.info(`已移除音效落点「${ctx.pin.name}」`);
};

const handleApplyPreviewPrompt = (text: string): void => {
  if (!previewState.value || !text.trim()) return;
  previewChatMessages.value.push({
    id: `prev-u-${Date.now()}`,
    role: 'user',
    content: text.trim(),
  });
  const result = applyScriptPreviewAiInstruction(
    previewState.value,
    props.drama.characters,
    text.trim(),
    assetsStore.sfxItems,
    assetsStore.bgmItems
  );
  previewChatMessages.value.push({
    id: `prev-a-${Date.now() + 1}`,
    role: 'assistant',
    content: result.reply,
  });
};

const handleSendPreviewPrompt = (): void => {
  const text = previewPrompt.value.trim();
  if (!text) return;
  previewPrompt.value = '';
  handleApplyPreviewPrompt(text);
};

const handleConfirmManualEpisode = (): void => {
  if (!previewState.value || !isOpen.value) return;
  const created = createEpisode(props.drama.id, {
    title: episodeTitle.value.trim() || `第 ${nextIndex.value} 集`,
    sourceText: sourceText.value.trim(),
  });
  if (!created) {
    toast.error('剧目已不可用，请返回列表后重试');
    return;
  }

  // 把预览草案里的 ID 前缀规范化到正式单集，并同步用户聊天调整记录
  const finalState = structuredClone(toRaw(previewState.value));
  finalState.lines.forEach((line, idx) => {
    line.id = `${created.id}-line-${idx + 1}`;
    line.order = idx + 1;
  });
  recalculateTimeline(finalState.lines);
  if (previewChatMessages.value.length > 1) {
    finalState.versions.push({
      id: 'v2',
      label: 'v2',
      note: '建集前剧本预览微调定稿',
      createdAt: '刚刚',
      lines: structuredClone(finalState.lines),
    });
    finalState.activeVersionId = 'v2';
  }

  setWorkbenchState(created.id, finalState);
  syncParsedEpisodeMeta(created.id, finalState);
  toast.success(`已确认「${created.title}」表演剧本，进入合成工作台`);
  isOpen.value = false;
  emits('created', created.id);
};

const handleResetForm = (): void => {
  clearTimeout(generateTimer);
  isGeneratingScript.value = false;
  manualStep.value = 'input';
  previewState.value = null;
  previewPrompt.value = '';
  previewChatMessages.value = [];
  episodeTitle.value = '';
  sourceText.value = '';
  selectedChapterId.value = '';
  hasTextError.value = false;
  missingPinContext.value = null;
};

watch(
  [isOpen, sourceText, () => props.drama.id],
  () => {
    importVersion++;
  },
  { flush: 'sync' }
);

watch(isOpen, (isNowOpen) => {
  if (!isNowOpen) return;
  manualStep.value = 'input';
  previewState.value = null;
  previewChatMessages.value = [];
  if (isLinkedNovel.value) {
    const firstSelectable = selectableChapters.value[0];
    if (firstSelectable) {
      handleSelectChapter(firstSelectable.id);
    } else {
      selectedChapterId.value = '';
      episodeTitle.value = '';
      sourceText.value = '';
    }
  } else {
    episodeTitle.value = `第 ${nextIndex.value} 集`;
    sourceText.value = '';
    selectedChapterId.value = '';
  }
});

onBeforeUnmount(() => {
  importVersion++;
  clearTimeout(generateTimer);
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
