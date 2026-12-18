<template>
  <base-page editor>
    <template #header>
      <base-page-header
        :title="drama && episode ? `${drama.title} · ${episode.title}` : $route.meta.title"
        :meta="episode && wbState ? `${wbState.lines.length} 句 · ${formatClock(totalDurationSec)}` : undefined"
        back-label="返回剧目详情"
        @back="router.push({ name: 'drama-detail', params: { dramaId } })"
      />
    </template>

    <div v-if="drama && episode && wbState" class="drama-workbench">
      <!-- 顶部导演操作条 -->
      <workbench-topbar
        :is-parsed="wbState.isParsed"
        :line-count="wbState.lines.length"
        :sfx-count="totalSfxCount"
        :flagged-count="flaggedLines.length"
        :pending-audio-count="pendingAudioCount"
        :duration-label="formatClock(totalDurationSec)"
        :estimated-cost="estimatedCostLabel"
        :is-triage-mode="isTriageMode"
        :is-synthesizing="isSynthesizing"
        @open-source="isSourceDrawerOpen = true"
        @toggle-triage="handleToggleTriage"
        @batch-synthesize="handleBatchSynthesize"
        @open-export="isExportDialogOpen = true"
      />

      <!-- 中间主舞台：左画本 + 右精修/AI导演 -->
      <div class="drama-workbench__stage">
        <script-stage
          ref="scriptStageRef"
          :is-parsed="wbState.isParsed"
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
        <aside class="drama-workbench__side" aria-label="精修与 AI 导演面板">
          <div class="drama-workbench__side-head">
            <base-segmented
              v-model="rightTab"
              :options="rightTabOptions"
              size="sm"
              class="drama-workbench__side-tabs"
            />
          </div>

          <line-inspector
            v-if="rightTab === 'inspector'"
            :line="selectedLine"
            :characters="drama.characters"
            :is-playing-this-line="Boolean(selectedLine && playingLineId === selectedLine.id)"
            @update-line="handleUpdateLine"
            @audition-line="handleAuditionLine"
            @reroll-line="handleRerollLine"
            @switch-take="handleSwitchTake"
            @pick-character-voice="handleOpenVoicePicker"
            @add-sfx-preset="handleAddSfxPreset"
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
        </aside>
      </div>

      <!-- 底部三轨同步时间轴 -->
      <timeline-dock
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
        @toggle-play="handleTogglePlay"
        @seek="handleSeek"
        @cycle-playback-rate="handleCyclePlaybackRate"
        @update:show-ducking-envelope="isDuckingEnvelopeVisible = $event"
        @select-line-from-timeline="handleSelectLineFromTimeline"
        @audition-sfx="handleAuditionSfx"
        @toggle-ambient="handleToggleAmbient"
      />

      <!-- 原文对照与重拉抽屉 -->
      <source-text-drawer
        v-model="isSourceDrawerOpen"
        :episode="episode"
        :linked-novel="linkedNovel"
        @reparse="handleReparseFromText"
        @resync-chapter="handleResyncChapter"
      />

      <!-- 本地导出成片弹框 -->
      <export-dialog
        :key="episodeId"
        v-model="isExportDialogOpen"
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
    </div>

    <!-- 异常路由兜底 -->
    <div v-else class="drama-workbench__missing">
      <base-empty size="md" title="未找到该章节" description="可能已被删除或链接已失效，请返回剧目详情页重新选择。">
        <base-button variant="primary" @click="router.push({ name: 'dramas' })">返回有声剧列表</base-button>
      </base-empty>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import { formatClock } from './mock-episode-script';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import AiDirectorPanel from './components/ai-director-panel/index.vue';
import ExportDialog from './components/export-dialog/index.vue';
import LineInspector from './components/line-inspector/index.vue';
import ScriptStage from './components/script-stage/index.vue';
import SourceTextDrawer from './components/source-text-drawer/index.vue';
import TimelineDock from './components/timeline-dock/index.vue';
import WorkbenchTopbar from './components/workbench-topbar/index.vue';
import { useDramaWorkbench } from './composables/use-drama-workbench';

const {
  router,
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
</script>

<style lang="scss" src="./index.scss" scoped></style>
