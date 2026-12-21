<template>
  <base-page editor class="production-page">
    <template #header>
      <base-page-header
        :title="drama && episode ? `${drama.title} · ${episode.title}` : $route.meta.title"
        back-label="返回剧目详情"
        @back="router.push({ name: 'drama-detail', params: { dramaId } })"
      >
        <template v-if="drama && episode && wbState">
          <span class="production-page__title" :title="drama.title + ' · ' + episode.title"
            >{{ drama.title }} <span>/</span> {{ episode.title }}</span
          >
          <span class="production-page__state" :class="{ 'production-page__state--warn': flaggedLines.length > 0 }">
            {{
              !wbState.isParsed ? '待拆画本' : flaggedLines.length ? flaggedLines.length + ' 处归属存疑' : '画本已就绪'
            }}
          </span>
        </template>
        <span v-else>{{ $route.meta.title }}</span>
        <template #actions>
          <template v-if="drama && episode && wbState">
            <span
              class="production-page__save"
              :class="{ 'production-page__save--error': appStore.saveStatus.includes('失败') }"
              role="status"
              >{{ appStore.saveStatus }}</span
            >
            <base-button
              variant="icon"
              size="sm"
              title="撤销 (Ctrl+Z)"
              aria-label="撤销"
              :disabled="!canUndo"
              @click="handleHistory()"
              ><base-icon icon="Undo2" :size="15"
            /></base-button>
            <base-button
              variant="icon"
              size="sm"
              title="重做 (Ctrl+Shift+Z / Ctrl+Y)"
              aria-label="重做"
              :disabled="!canRedo"
              @click="handleHistory(true)"
              ><base-icon icon="Undo2" class="production-page__redo" :size="15"
            /></base-button>
            <base-button
              variant="icon"
              size="sm"
              :aria-pressed="focused"
              :title="focused ? '退出专注模式' : '专注模式'"
              :aria-label="focused ? '退出专注模式' : '专注模式'"
              @click="handleFocus"
            >
              <base-icon :icon="focused ? 'Minimize2' : 'Maximize2'" :size="16" />
            </base-button>
            <base-button
              variant="icon"
              size="sm"
              :aria-expanded="!hideSide"
              :aria-label="hideSide ? '展开精修面板' : '收起精修面板'"
              :title="hideSide ? '展开精修面板' : '收起精修面板'"
              @click="hideSide = !hideSide"
            >
              <base-icon :icon="hideSide ? 'PanelRightOpen' : 'PanelRightClose'" :size="16" />
            </base-button>
            <workbench-topbar
              :is-parsed="wbState.isParsed && !isParsing"
              :line-count="wbState.lines.length"
              :flagged-count="flaggedLines.length"
              :pending-audio-count="pendingAudioCount"
              :is-triage-mode="isTriageMode"
              :is-synthesizing="isSynthesizing"
              @open-source="isSourceDrawerOpen = true"
              @toggle-triage="handleToggleTriage"
              @batch-synthesize="handleBatchSynthesize()"
              @open-export="isExportDialogOpen = true"
            />
          </template>
        </template>
      </base-page-header>
    </template>

    <div v-if="drama && episode && wbState" ref="workspace" class="drama-workbench">
      <!-- 中间主舞台：左画本 + 右精修/AI导演 -->
      <div class="drama-workbench__stage">
        <script-stage
          ref="scriptStageRef"
          :key="episodeId"
          :is-parsed="wbState.isParsed && !isParsing"
          @inspect="handleInspect"
          @batch-update="handleBatchUpdate"
          @synthesize="handleBatchSynthesize"
          @delete-lines="handleDeleteLines"
          :sfx-count="totalSfxCount"
          :estimated-cost="estimatedCostLabel"
          :is-parsing="isParsing"
          :parse-stage-title="parseStageTitle"
          :parse-stage-subtitle="parseStageSubtitle"
          :source-text="episode.sourceText"
          :characters="drama.characters"
          :lines="wbState.lines"
          :flagged-lines="flaggedLines"
          :selected-line-id="selectedLineId"
          :playing-line-id="playingLineId"
          :filter-mode="filterMode"
          :speaker-filter="speakerFilter"
          :search-query="searchQuery"
          :is-triage-mode="isTriageMode"
          :triage-index="triageIndex"
          @start-parse="handleStartParse"
          @update:filter-mode="filterMode = $event"
          @update:speaker-filter="speakerFilter = $event"
          @update:search-query="searchQuery = $event"
          @select-line="handleSelectLine"
          @audition-line="handleAuditionLine"
          @audition-sfx="handleAuditionSfx"
          @reroll-line="handleRerollLine"
          @switch-take="handleSwitchTake"
          @confirm-attribution="handleConfirmAttribution"
          @cycle-speaker="handleCycleSpeaker"
          @pick-character-voice="handleOpenVoicePicker"
          @insert-line="handleInsertLine"
          @triage-pass="handleTriagePass"
          @triage-reassign="handleTriageReassign"
          @triage-reroll="handleTriageReroll"
          @exit-triage="isTriageMode = false"
          @reset-filters="handleResetFilters"
        />

        <!-- 右侧导演检视/AI 协同面板 -->
        <aside v-show="!hideSide" class="drama-workbench__side" aria-label="精修与 AI 导演面板">
          <div
            class="drama-workbench__side-head"
            role="tablist"
            aria-label="制作工具"
            @keydown="handleOptionNavigation"
          >
            <button
              v-for="option in rightTabOptions"
              :id="'side-' + option.value"
              :key="option.value"
              type="button"
              role="tab"
              class="drama-workbench__tab"
              :aria-selected="option.value === rightTab"
              :tabindex="option.value === rightTab ? 0 : -1"
              aria-controls="workbench-panel"
              @click="rightTab = option.value"
            >
              <base-icon
                :icon="option.value === 'director' ? 'Sparkles' : 'SlidersHorizontal'"
                :size="14"
                aria-hidden="true"
              />{{ option.label }}
            </button>
          </div>
          <div
            id="workbench-panel"
            class="drama-workbench__panel"
            role="tabpanel"
            :aria-labelledby="'side-' + rightTab"
          >
            <line-inspector
              v-if="rightTab === 'inspector'"
              :line="selectedLine"
              :characters="drama.characters"
              :is-playing-this-line="Boolean(selectedLine && auditionId === selectedLine.id)"
              :has-local-voice="!!localVoice"
              v-model:mode="auditionMode"
              v-model:loop="loopAudition"
              v-model:auto-next="autoNext"
              @review="handleReview"
              @update-line="handleUpdateLine"
              @audition-line="handleAuditionLine($event, true)"
              @reroll-line="handleRerollLine"
              @switch-take="handleSwitchTake"
              @pick-character-voice="handleOpenVoicePicker"
              @add-sfx-preset="handleAddSfxPreset"
              @open-sfx-picker="handleOpenSfxPicker"
              @remove-sfx="handleRemoveSfx"
              @shift-sfx-offset="handleShiftSfxOffset"
              @audition-sfx="handleAuditionSfx"
              @delete-line="handleDeleteLine"
            />

            <ai-director-panel
              v-else
              :is-parsed="wbState.isParsed"
              :messages="wbState.messages"
              :versions="wbState.versions"
              :active-version-id="wbState.activeVersionId"
              @send-prompt="handleSendDirectorPrompt"
              @adopt-diff="handleAdoptDiff"
              @discard-diff="handleDiscardDiff"
              @switch-version="handleSwitchVersion"
              @open-model-settings="handleOpenSettings"
            />
          </div>
        </aside>
      </div>

      <!-- 底部三轨同步时间轴 -->
      <timeline-dock
        :key="episodeId"
        :is-parsed="wbState.isParsed"
        :characters="drama.characters"
        :lines="wbState.lines"
        :ambient="wbState.ambient"
        :bgm-segments="wbState.bgmSegments"
        :selected-line-id="selectedLineId"
        :total-duration-sec="totalDurationSec"
        :playhead-sec="playheadSec"
        :is-playing="isPlaying"
        :playback-rate="playbackRate"
        :show-ducking-envelope="isDuckingEnvelopeVisible"
        @voice-level="voiceLevel = $event"
        @toggle-play="handleTogglePlay"
        @seek="handleSeek"
        @cycle-playback-rate="handleCyclePlaybackRate"
        @update:show-ducking-envelope="isDuckingEnvelopeVisible = $event"
        @select-line-from-timeline="handleSelectLineFromTimeline"
        @audition-sfx="handleAuditionSfx"
        @toggle-ambient="handleToggleAmbient"
        @pick-bgm="handleOpenBgmPicker"
      />

      <!-- 原文对照与重拉抽屉 -->
      <source-text-drawer
        v-model="isSourceDrawerOpen"
        :episode="episode"
        :linked-novel="linkedNovel"
        @reparse="handleReparseFromText"
        @resync-chapter="handleResyncChapter"
      />

      <synthesis-dialog
        :key="'synth-' + episodeId"
        v-model="synthOpen"
        v-model:active="isSynthesizing"
        :lines="synthLines"
        :billed="wbState.billedChars ?? 0"
        :characters="drama.characters"
        :single="singleTake"
        :selected="!!synthIds.length"
        @process="handleProcess"
      />

      <!-- 本地导出成片弹框 -->
      <export-dialog
        :key="episodeId"
        v-model="isExportDialogOpen"
        :issues="issues"
        @locate="handleLocate"
        :drama-title="drama.title"
        :episode-title="episode.title"
        :workspace-dir="drama.workspaceDir"
        :line-count="wbState.lines.length"
        :sfx-count="totalSfxCount"
        :bgm-count="wbState.bgmSegments.length"
        :duration-label="formatClock(totalDurationSec)"
      />

      <!-- 通用配音演员选择弹框 -->
      <voice-picker-dialog
        v-model="isVoicePickerOpen"
        :selected-voice-id="voicePickingCharacter?.voiceId ?? ''"
        :character-name="voicePickingCharacter?.name ?? ''"
        @select="handleVoiceSelected"
      />

      <!-- 通用素材选择弹框（复用「素材」音效 / 背景音乐库） -->
      <asset-picker-dialog
        v-model="isAssetPickerOpen"
        :mode="assetPickerMode"
        @select-sfx="handleAssetSfxSelected"
        @select-bgm="handleAssetBgmSelected"
      />

      <!-- 缺失音效补齐弹框 -->
      <missing-sfx-dialog
        v-model="isMissingSfxOpen"
        :pin-name="missingSfxTarget?.pin.name ?? ''"
        :en-keyword="missingSfxTarget?.pin.enKeyword"
        @resolve="handleResolveMissingSfx"
        @remove="handleRemoveMissingSfx"
      />
    </div>

    <!-- 异常路由兜底 -->
    <div v-else class="drama-workbench__missing">
      <base-empty size="md" title="未找到该剧集" description="可能已被删除或链接已失效，请返回剧目详情页重新选择。">
        <base-button variant="primary" @click="router.push({ name: 'dramas' })">返回有声剧列表</base-button>
      </base-empty>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores';
import { handleOptionNavigation } from '@/utils';
import { formatClock } from './mock-episode-script';
import AssetPickerDialog from '@/components/business/asset-picker-dialog/index.vue';
import MissingSfxDialog from '@/components/business/missing-sfx-dialog/index.vue';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import AiDirectorPanel from './components/ai-director-panel/index.vue';
import SynthesisDialog from './components/synthesis-dialog/index.vue';
import ExportDialog from './components/export-dialog/index.vue';
import LineInspector from './components/line-inspector/index.vue';
import ScriptStage from './components/script-stage/index.vue';
import SourceTextDrawer from './components/source-text-drawer/index.vue';
import TimelineDock from './components/timeline-dock/index.vue';
import WorkbenchTopbar from './components/workbench-topbar/index.vue';
import { useDramaWorkbench } from './composables/use-drama-workbench';

const {
  router,
  localVoice,
  voiceLevel,
  auditionId,
  loopAudition,
  auditionMode,
  autoNext,
  handleReview,
  handleHistory,
  canUndo,
  canRedo,
  handleDeleteLines,
  handleBatchUpdate,
  singleTake,
  synthIds,
  synthLines,
  synthOpen,
  handleProcess,
  issues,
  handleOpenSettings,
  dramaId,
  episodeId,
  drama,
  episode,
  linkedNovel,
  wbState,
  playheadSec,
  isPlaying,
  playbackRate,
  totalDurationSec,
  playingLineId,
  handleTogglePlay,
  handleSeek,
  handleCyclePlaybackRate,
  selectedLineId,
  rightTab,
  filterMode,
  speakerFilter,
  searchQuery,
  isTriageMode,
  triageIndex,
  isParsing,
  parseStageTitle,
  parseStageSubtitle,
  isSynthesizing,
  isSourceDrawerOpen,
  isExportDialogOpen,
  isVoicePickerOpen,
  isAssetPickerOpen,
  assetPickerMode,
  isMissingSfxOpen,
  missingSfxTarget,
  isDuckingEnvelopeVisible,
  rightTabOptions,
  flaggedLines,
  pendingAudioCount,
  totalSfxCount,
  estimatedCostLabel,
  selectedLine,
  voicePickingCharacter,
  handleStartParse,
  handleReparseFromText,
  handleResyncChapter,
  handleSelectLine,
  handleSelectLineFromTimeline,
  handleAuditionLine,
  handleAuditionSfx,
  handleRerollLine,
  handleSwitchTake,
  handleUpdateLine,
  handleConfirmAttribution,
  handleCycleSpeaker,
  handleToggleTriage,
  handleTriagePass,
  handleTriageReassign,
  handleTriageReroll,
  handleInsertLine,
  handleDeleteLine,
  handleAddSfxPreset,
  handleOpenSfxPicker,
  handleOpenBgmPicker,
  handleAssetSfxSelected,
  handleAssetBgmSelected,
  handleResolveMissingSfx,
  handleRemoveMissingSfx,
  handleRemoveSfx,
  handleShiftSfxOffset,
  handleToggleAmbient,
  handleBatchSynthesize,
  handleOpenVoicePicker,
  handleVoiceSelected,
  handleSendDirectorPrompt,
  handleAdoptDiff,
  handleDiscardDiff,
  handleSwitchVersion,
  handleResetFilters,
} = useDramaWorkbench();

const appStore = useAppStore();
const workspace = useTemplateRef<HTMLElement>('workspace');
const hideSide = ref(false);

const handleInspect = (id: string) => {
  hideSide.value = false;
  rightTab.value = 'inspector';
  handleSelectLine(id);
};
const handleLocate = (issue: (typeof issues.value)[number]) => {
  handleResetFilters();
  handleSelectLineFromTimeline(issue.id);
  filterMode.value = issue.filter;
  handleInspect(issue.id);
};

// 小窗口用浮层显示右栏，首次进入窄布局时先露出画本。
watch(
  workspace,
  (root, _, onCleanup) => {
    if (!root || typeof ResizeObserver === 'undefined') return;
    let narrow = false;
    const observer = new ResizeObserver(() => {
      const next = root.clientWidth <= 684;
      if (next !== narrow) hideSide.value = next;
      narrow = next;
    });
    observer.observe(root);
    onCleanup(() => observer.disconnect());
  },
  { flush: 'post' }
);
const focused = ref(false);
let restoreSidebar = false;

const handleFocus = (): void => {
  if (!focused.value) {
    restoreSidebar = !appStore.isSidebarCollapsed;
    if (restoreSidebar) appStore.toggleSidebar();
    focused.value = true;
    return;
  }
  focused.value = false;
  if (restoreSidebar && appStore.isSidebarCollapsed) appStore.toggleSidebar();
};

watch(
  () => appStore.isSidebarCollapsed,
  (collapsed) => {
    if (!collapsed) focused.value = false;
  }
);

onBeforeUnmount(() => {
  if (focused.value && restoreSidebar && appStore.isSidebarCollapsed) appStore.toggleSidebar();
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
