<template>
  <base-page editor>
    <template #header>
      <base-page-header
        :title="drama && episode ? `${drama.title} · ${episode.title}` : $route.meta.title"
        :meta="episode ? `${episode.lineCount} 句 · ${episode.durationText}` : undefined"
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
            @open-model-settings="appStore.openSettings"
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
        :show-ducking-envelope="showDuckingEnvelope"
        @toggle-play="handleTogglePlay"
        @seek="handleSeek"
        @cycle-playback-rate="handleCyclePlaybackRate"
        @update:show-ducking-envelope="showDuckingEnvelope = $event"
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
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import { audioPlayer, confirmDialog, toast } from '@/composables';
import { useAppStore } from '@/stores/app';
import type { EpisodeWorkbenchState, ScriptLine, SegmentedOption, VoiceActorOption } from '@/types';

import AiDirectorPanel from './components/ai-director-panel.vue';
import ExportDialog from './components/export-dialog.vue';
import LineInspector from './components/line-inspector.vue';
import ScriptStage from './components/script-stage.vue';
import SourceTextDrawer from './components/source-text-drawer.vue';
import TimelineDock from './components/timeline-dock.vue';
import WorkbenchTopbar from './components/workbench-topbar.vue';
import {
  buildDirectorDraftFromPrompt,
  createPresetWorkbenchState,
  createUnparsedWorkbenchState,
  formatClock,
  parseSourceTextToWorkbenchState,
  recalculateTimeline,
  SFX_LIBRARY_PRESETS,
} from './mock-episode-script';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const dramaId = computed(() => String(route.params.dramaId ?? ''));
const episodeId = computed(() => String(route.params.episodeId ?? ''));
const drama = computed(() => appStore.getDramaById(dramaId.value));
const episode = computed(() => appStore.getEpisodeById(dramaId.value, episodeId.value));
const linkedNovel = computed(() =>
  drama.value?.linkedNovelId ? appStore.getNovelById(drama.value.linkedNovelId) : undefined
);

const scriptStageRef = useTemplateRef<InstanceType<typeof ScriptStage>>('scriptStageRef');

const wbState = ref<EpisodeWorkbenchState | null>(null);
const selectedLineId = ref('');
const rightTab = ref<'inspector' | 'director'>('director');
const filterMode = ref<'all' | 'flagged'>('all');
const speakerFilter = ref('');
const searchQuery = ref('');
const isTriageMode = ref(false);
const triageIndex = ref(0);

const isParsing = ref(false);
const parseStageTitle = ref('正在解析章节原文…');
const parseStageSubtitle = ref('结合作品档案与角色声线构建画本');
const isSynthesizing = ref(false);

const isSourceDrawerOpen = ref(false);
const isExportDialogOpen = ref(false);
const isVoicePickerOpen = ref(false);
const voicePickingCharId = ref('');

const showDuckingEnvelope = ref(true);
const playheadSec = ref(0);
const isPlaying = ref(false);
const playbackRate = ref(1);
const playStopAtSec = ref<number | null>(null);

let rafId: number | null = null;
let lastFrameTs = 0;
let parseTimerA: ReturnType<typeof setTimeout> | undefined;
let parseTimerB: ReturnType<typeof setTimeout> | undefined;
let synthTimer: ReturnType<typeof setTimeout> | undefined;

const rightTabOptions: readonly SegmentedOption<'inspector' | 'director'>[] = [
  { value: 'inspector', label: '单句精修' },
  { value: 'director', label: 'AI 导演' },
];

const totalDurationSec = computed(() => {
  const lines = wbState.value?.lines ?? [];
  if (lines.length === 0) return 0;
  const last = lines[lines.length - 1];
  return last ? Number((last.startSec + last.durationSec + last.gapSec).toFixed(2)) : 0;
});

const flaggedLines = computed(() => (wbState.value?.lines ?? []).filter((line) => line.confidence !== undefined));

const pendingAudioCount = computed(
  () => (wbState.value?.lines ?? []).filter((line) => line.audioState !== 'ready').length
);

const totalSfxCount = computed(() => {
  if (!wbState.value?.isParsed) return 0;
  const pinCount = wbState.value.lines.reduce((sum, line) => sum + line.sfxPins.length, 0);
  return pinCount + (wbState.value.ambient.enabled ? 1 : 0);
});

const estimatedCostLabel = computed(() => {
  const count = wbState.value?.lines.length ?? 0;
  return `¥${Math.max(0.12, count * 0.028).toFixed(2)}`;
});

const selectedLine = computed(() => wbState.value?.lines.find((line) => line.id === selectedLineId.value));

const playingLineId = computed(() => {
  if (!isPlaying.value || !wbState.value?.isParsed) return '';
  const hit = wbState.value.lines.find(
    (line) => playheadSec.value >= line.startSec && playheadSec.value < line.startSec + line.durationSec
  );
  return hit?.id ?? '';
});

const voicePickingCharacter = computed(() =>
  drama.value?.characters.find((item) => item.id === voicePickingCharId.value)
);

const syncEpisodeSummaryToStore = (): void => {
  if (!drama.value || !episode.value || !wbState.value) return;
  const totalSec = recalculateTimeline(wbState.value.lines);
  const flagged = wbState.value.lines.filter((line) => line.confidence !== undefined).length;
  appStore.updateEpisodeWorkbenchMeta(drama.value.id, episode.value.id, {
    lineCount: wbState.value.lines.length,
    flaggedCount: flagged,
    durationText: wbState.value.isParsed ? formatClock(totalSec) : '00:00',
    estimatedCost: estimatedCostLabel.value,
    status: !wbState.value.isParsed ? 'draft' : flagged > 0 ? 'reviewing' : 'ready',
  });
};

const stopPlayback = (): void => {
  isPlaying.value = false;
  playStopAtSec.value = null;
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
};

const tickPlayback = (now: number): void => {
  if (!isPlaying.value) return;
  if (lastFrameTs === 0) lastFrameTs = now;
  const deltaSec = Math.min(0.1, (now - lastFrameTs) / 1000);
  lastFrameTs = now;

  const limit = playStopAtSec.value ?? totalDurationSec.value;
  const nextSec = playheadSec.value + deltaSec * playbackRate.value;

  if (nextSec >= limit) {
    playheadSec.value = playStopAtSec.value !== null ? limit : 0;
    stopPlayback();
    return;
  }

  playheadSec.value = Number(nextSec.toFixed(2));
  rafId = requestAnimationFrame(tickPlayback);
};

const startPlayback = (fromSec?: number, stopAt?: number | null): void => {
  if (!wbState.value?.isParsed || totalDurationSec.value <= 0) return;
  audioPlayer.pause();
  if (fromSec !== undefined) {
    playheadSec.value = Math.min(totalDurationSec.value, Math.max(0, fromSec));
  } else if (playheadSec.value >= totalDurationSec.value - 0.1) {
    playheadSec.value = 0;
  }
  playStopAtSec.value = stopAt ?? null;
  isPlaying.value = true;
  lastFrameTs = 0;
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(tickPlayback);
};

const handleTogglePlay = (): void => {
  if (isPlaying.value) {
    stopPlayback();
    return;
  }
  startPlayback(undefined, null);
};

const handleSeek = (seconds: number): void => {
  playheadSec.value = Math.min(totalDurationSec.value, Math.max(0, seconds));
  playStopAtSec.value = null;
};

const handleCyclePlaybackRate = (): void => {
  const steps = [1, 1.5, 2, 4];
  const idx = steps.indexOf(playbackRate.value);
  playbackRate.value = steps[(idx + 1) % steps.length] ?? 1;
};

const initWorkbenchForRoute = (): void => {
  stopPlayback();
  isTriageMode.value = false;
  triageIndex.value = 0;
  filterMode.value = 'all';
  speakerFilter.value = '';
  searchQuery.value = '';
  playheadSec.value = 0;

  if (!drama.value || !episode.value) {
    wbState.value = null;
    return;
  }

  let cached = appStore.getWorkbenchState(episode.value.id);
  if (!cached) {
    cached =
      episode.value.id === 'ep-rb-1'
        ? createPresetWorkbenchState(episode.value, drama.value.characters)
        : createUnparsedWorkbenchState();
    appStore.setWorkbenchState(episode.value.id, cached);
  }

  wbState.value = cached;
  if (cached.isParsed && cached.lines.length > 0) {
    const preferred = cached.lines[11] ?? cached.lines[0];
    selectedLineId.value = preferred?.id ?? '';
    playheadSec.value = preferred?.startSec ?? 0;
    rightTab.value = episode.value.id === 'ep-rb-1' ? 'director' : 'inspector';
  } else {
    selectedLineId.value = '';
    rightTab.value = 'inspector';
  }
};

watch([dramaId, episodeId], initWorkbenchForRoute, { immediate: true });

const pushVersionSnapshot = (note: string): void => {
  if (!wbState.value) return;
  const nextNum = wbState.value.versions.length + 1;
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const id = `v${nextNum}`;
  wbState.value.versions.push({
    id,
    label: id,
    note,
    createdAt: `${hh}:${mm}`,
    lines: structuredClone(toRaw(wbState.value.lines)),
  });
  wbState.value.activeVersionId = id;
};

const runAiParsePipeline = (nextSourceText: string): void => {
  if (!drama.value || !episode.value || !wbState.value) return;
  stopPlayback();
  appStore.updateEpisodeWorkbenchMeta(drama.value.id, episode.value.id, { sourceText: nextSourceText });

  isParsing.value = true;
  parseStageTitle.value = '正在阅读作品档案与角色声线…';
  parseStageSubtitle.value = `对齐《${drama.value.title}》角色表与语境设定`;

  clearTimeout(parseTimerA);
  clearTimeout(parseTimerB);

  parseTimerA = setTimeout(() => {
    parseStageTitle.value = '正在切分台词、标注情绪与编排音效…';
    parseStageSubtitle.value = '自动识别旁白与角色对话，生成三轨时间轴与 BGM 闪避包络';
  }, 550);

  parseTimerB = setTimeout(() => {
    if (!drama.value || !episode.value) return;
    const parsed = parseSourceTextToWorkbenchState(
      { ...episode.value, sourceText: nextSourceText },
      drama.value.characters
    );
    appStore.setWorkbenchState(episode.value.id, parsed);
    wbState.value = parsed;
    selectedLineId.value = parsed.lines[0]?.id ?? '';
    playheadSec.value = 0;
    isParsing.value = false;
    syncEpisodeSummaryToStore();
    toast.success(`画本拆解完成：共生成 ${parsed.lines.length} 句台词与三轨时间轴`);
  }, 1150);
};

const handleStartParse = (sourceText: string): void => {
  runAiParsePipeline(sourceText);
};

const handleReparseFromText = (nextText: string): void => {
  if (!wbState.value) return;
  wbState.value.isParsed = false;
  runAiParsePipeline(nextText);
};

const handleResyncChapter = (chapterId: string): void => {
  if (!drama.value || !episode.value) return;
  appStore.rebuildEpisodeFromChapter(drama.value.id, episode.value.id, chapterId);
  const refreshed = appStore.getEpisodeById(drama.value.id, episode.value.id);
  if (refreshed && wbState.value) {
    wbState.value.isParsed = false;
    runAiParsePipeline(refreshed.sourceText);
  }
};

const handleSelectLine = (lineId: string): void => {
  selectedLineId.value = lineId;
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (target && !isPlaying.value) {
    playheadSec.value = target.startSec;
  }
};

const handleSelectLineFromTimeline = (lineId: string): void => {
  selectedLineId.value = lineId;
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (target) {
    playheadSec.value = target.startSec;
  }
  scriptStageRef.value?.scrollToLine(lineId);
};

const handleAuditionLine = (lineId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (!target) return;
  if (playingLineId.value === lineId) {
    stopPlayback();
    return;
  }
  selectedLineId.value = lineId;
  startPlayback(target.startSec, Number((target.startSec + target.durationSec).toFixed(2)));
  const charName = drama.value?.characters.find((c) => c.id === target.speakerId)?.name ?? '角色';
  toast.info(`正在试听第 ${target.order} 句 · ${charName} · take v${target.activeTakeVersion}`);
};

const handleAuditionSfx = (lineId: string, sfxId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  const pin = target?.sfxPins.find((item) => item.id === sfxId);
  if (!target || !pin) return;
  selectedLineId.value = lineId;
  const start = Math.max(0, target.startSec + pin.offsetSec - 0.5);
  const end = Math.min(totalDurationSec.value, start + pin.durationSec + 1);
  startPlayback(start, end);
  toast.info(`就地试听音效「${pin.name}」· 锚定第 ${target.order} 句 +${pin.offsetSec.toFixed(1)}s`);
};

const handleRerollLine = (lineId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (!target) return;
  const nextVer = target.takes.length + 1;
  const nextDur = Number(Math.max(1.5, target.baseDurationSec + (Math.random() * 0.4 - 0.2)).toFixed(1));
  target.takes.push({
    version: nextVer,
    label: `重抽 · ${target.emotion}微调`,
    durationSec: nextDur,
    createdAt: '刚刚',
  });
  target.activeTakeVersion = nextVer;
  target.baseDurationSec = nextDur;
  target.audioState = 'ready';
  recalculateTimeline(wbState.value?.lines ?? []);
  syncEpisodeSummaryToStore();
  toast.success(`第 ${target.order} 句已重抽完成，新增 take v${nextVer}（旧版本保留可随时 A/B）`);
};

const handleSwitchTake = (lineId: string, version: number): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  const take = target?.takes.find((item) => item.version === version);
  if (!target || !take) return;
  target.activeTakeVersion = version;
  target.baseDurationSec = take.durationSec;
  target.audioState = 'ready';
  recalculateTimeline(wbState.value?.lines ?? []);
  toast.info(`第 ${target.order} 句已切换至 take v${version}（${take.label}）`);
};

const handleUpdateLine = (
  lineId: string,
  patch: Partial<Pick<ScriptLine, 'speakerId' | 'emotion' | 'text' | 'speed' | 'gapSec'>>
): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (!target || !wbState.value) return;
  if (patch.speakerId !== undefined) {
    target.speakerId = patch.speakerId;
    target.confidence = undefined;
    target.audioState = 'stale';
  }
  if (patch.emotion !== undefined) {
    target.emotion = patch.emotion;
    target.audioState = 'stale';
  }
  if (patch.text !== undefined) {
    target.text = patch.text;
    target.audioState = 'stale';
  }
  if (patch.speed !== undefined) {
    target.speed = patch.speed;
  }
  if (patch.gapSec !== undefined) {
    target.gapSec = patch.gapSec;
  }
  recalculateTimeline(wbState.value.lines);
  syncEpisodeSummaryToStore();
};

const handleConfirmAttribution = (lineId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (!target) return;
  target.confidence = undefined;
  syncEpisodeSummaryToStore();
  toast.success(`第 ${target.order} 句角色归属已确认`);
};

const handleCycleSpeaker = (lineId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  const chars = drama.value?.characters ?? [];
  if (!target || chars.length === 0) return;
  const idx = chars.findIndex((c) => c.id === target.speakerId);
  const next = chars[(idx + 1) % chars.length];
  if (!next) return;
  target.speakerId = next.id;
  target.confidence = undefined;
  target.audioState = 'stale';
  syncEpisodeSummaryToStore();
  toast.info(`第 ${target.order} 句已改归属为「${next.name}」，已标记待重算`);
};

const handleToggleTriage = (): void => {
  if (isTriageMode.value) {
    isTriageMode.value = false;
    return;
  }
  if (flaggedLines.value.length === 0) {
    toast.success('本集所有台词角色归属均已核对完毕');
    return;
  }
  isTriageMode.value = true;
  triageIndex.value = 0;
  const first = flaggedLines.value[0];
  if (first) {
    selectedLineId.value = first.id;
    playheadSec.value = first.startSec;
    scriptStageRef.value?.scrollToLine(first.id);
  }
};

const advanceTriage = (): void => {
  if (flaggedLines.value.length === 0) {
    isTriageMode.value = false;
    toast.success('快速核对完成：本集全部存疑台词已处理');
    return;
  }
  triageIndex.value = Math.min(triageIndex.value, flaggedLines.value.length - 1);
  const next = flaggedLines.value[triageIndex.value];
  if (next) {
    selectedLineId.value = next.id;
    playheadSec.value = next.startSec;
    scriptStageRef.value?.scrollToLine(next.id);
  }
};

const handleTriagePass = (): void => {
  const current = flaggedLines.value[Math.min(triageIndex.value, flaggedLines.value.length - 1)];
  if (!current) return;
  handleConfirmAttribution(current.id);
  advanceTriage();
};

const handleTriageReassign = (): void => {
  const current = flaggedLines.value[Math.min(triageIndex.value, flaggedLines.value.length - 1)];
  if (!current) return;
  handleCycleSpeaker(current.id);
  advanceTriage();
};

const handleTriageReroll = (): void => {
  const current = flaggedLines.value[Math.min(triageIndex.value, flaggedLines.value.length - 1)];
  if (!current) return;
  handleRerollLine(current.id);
};

const handleInsertLine = (): void => {
  if (!wbState.value || !drama.value) return;
  const insertAfterIdx = wbState.value.lines.findIndex((item) => item.id === selectedLineId.value);
  const fallbackSpeaker = drama.value.characters[0]?.id ?? 'dc-1';
  const newLine: ScriptLine = {
    id: `line-${Date.now()}`,
    order: wbState.value.lines.length + 1,
    speakerId: selectedLine.value?.speakerId ?? fallbackSpeaker,
    emotion: '平静',
    text: '在此输入新增台词内容…',
    speed: 1,
    baseDurationSec: 3.0,
    durationSec: 3.0,
    gapSec: 0.5,
    startSec: 0,
    takes: [{ version: 1, label: '待合成', durationSec: 3.0, createdAt: '刚刚' }],
    activeTakeVersion: 1,
    audioState: 'pending',
    sfxPins: [],
  };
  if (insertAfterIdx >= 0) {
    wbState.value.lines.splice(insertAfterIdx + 1, 0, newLine);
  } else {
    wbState.value.lines.push(newLine);
  }
  recalculateTimeline(wbState.value.lines);
  syncEpisodeSummaryToStore();
  selectedLineId.value = newLine.id;
  rightTab.value = 'inspector';
  scriptStageRef.value?.scrollToLine(newLine.id);
  toast.success(`已在第 ${newLine.order} 句位置插入新台词`);
};

const handleDeleteLine = async (lineId: string): Promise<void> => {
  if (!wbState.value) return;
  const target = wbState.value.lines.find((item) => item.id === lineId);
  if (!target) return;
  const ok = await confirmDialog({
    title: `删除第 ${target.order} 句台词？`,
    message: `删除后将同步移除该句关联的 ${target.sfxPins.length} 个音效锚点并重算时间轴。`,
    type: 'danger',
    confirmText: '确认删除',
  });
  if (!ok) return;
  const idx = wbState.value.lines.findIndex((item) => item.id === lineId);
  wbState.value.lines.splice(idx, 1);
  recalculateTimeline(wbState.value.lines);
  syncEpisodeSummaryToStore();
  selectedLineId.value = wbState.value.lines[Math.min(idx, wbState.value.lines.length - 1)]?.id ?? '';
  toast.success('已删除该句台词并同步时间轴');
};

const handleAddSfxPreset = (lineId: string, presetName: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  const preset = SFX_LIBRARY_PRESETS.find((item) => item.name === presetName);
  if (!target || !preset) return;
  target.sfxPins.push({
    id: `sfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: preset.name,
    icon: preset.icon,
    offsetSec: Number((target.durationSec * 0.5).toFixed(1)),
    durationSec: preset.durationSec,
    volume: 0.85,
  });
  toast.success(`已为第 ${target.order} 句添加音效「${preset.name}」`);
};

const handleRemoveSfx = (lineId: string, sfxId: string): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  if (!target) return;
  target.sfxPins = target.sfxPins.filter((item) => item.id !== sfxId);
};

const handleShiftSfxOffset = (lineId: string, sfxId: string, deltaSec: number): void => {
  const target = wbState.value?.lines.find((item) => item.id === lineId);
  const pin = target?.sfxPins.find((item) => item.id === sfxId);
  if (!target || !pin) return;
  pin.offsetSec = Number(
    Math.max(0, Math.min(target.durationSec + target.gapSec, pin.offsetSec + deltaSec)).toFixed(1)
  );
};

const handleToggleAmbient = (): void => {
  if (!wbState.value) return;
  wbState.value.ambient.enabled = !wbState.value.ambient.enabled;
  toast.info(wbState.value.ambient.enabled ? '已开启全集环境底噪' : '已关闭全集环境底噪');
};

const handleBatchSynthesize = (): void => {
  if (!wbState.value || isSynthesizing.value) return;
  isSynthesizing.value = true;
  clearTimeout(synthTimer);
  const targetCount = pendingAudioCount.value || wbState.value.lines.length;
  synthTimer = setTimeout(() => {
    if (!wbState.value) return;
    wbState.value.lines.forEach((line) => {
      line.audioState = 'ready';
    });
    isSynthesizing.value = false;
    syncEpisodeSummaryToStore();
    toast.success(`已完成 ${targetCount} 句本地音频合成与三轨实时混音`);
  }, 900);
};

const handleOpenVoicePicker = (characterId: string): void => {
  voicePickingCharId.value = characterId;
  isVoicePickerOpen.value = true;
};

const handleVoiceSelected = (voice: VoiceActorOption): void => {
  if (!drama.value || !voicePickingCharId.value) return;
  appStore.updateCharacterVoice(drama.value.id, voicePickingCharId.value, voice.id);
  const charName = drama.value.characters.find((c) => c.id === voicePickingCharId.value)?.name ?? '角色';
  wbState.value?.lines.forEach((line) => {
    if (line.speakerId === voicePickingCharId.value) {
      line.audioState = 'stale';
    }
  });
  toast.success(`「${charName}」已切换配音为「${voice.label}」，该角色台词已标记待重算`);
};

const handleSendDirectorPrompt = (prompt: string): void => {
  if (!wbState.value || !drama.value) return;
  wbState.value.messages.push({
    id: `msg-u-${Date.now()}`,
    role: 'user',
    content: prompt,
    createdAt: '刚刚',
  });

  const built = buildDirectorDraftFromPrompt(prompt, wbState.value.lines, drama.value.characters, selectedLineId.value);
  wbState.value.messages.push({
    id: `msg-a-${Date.now() + 1}`,
    role: 'assistant',
    content: built.reply,
    traces: built.traces,
    diff: built.diff,
    createdAt: '刚刚',
  });
};

const handleAdoptDiff = (messageId: string): void => {
  if (!wbState.value) return;
  const msg = wbState.value.messages.find((item) => item.id === messageId);
  if (!msg?.diff || msg.diff.status !== 'pending') return;

  let focusLineId = selectedLineId.value;
  msg.diff.changes.forEach((change) => {
    const { payload } = change;
    if (change.kind === 'emotion' && payload.lineOrder && payload.emotion) {
      const target = wbState.value?.lines.find((l) => l.order === payload.lineOrder);
      if (target) {
        target.emotion = payload.emotion;
        target.audioState = 'stale';
        focusLineId = target.id;
      }
    } else if (change.kind === 'sfx_add' && payload.lineOrder && payload.sfx) {
      const target = wbState.value?.lines.find((l) => l.order === payload.lineOrder);
      if (target) {
        target.sfxPins.push({
          id: `sfx-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          ...payload.sfx,
        });
        focusLineId = target.id;
      }
    } else if (change.kind === 'gap') {
      if (payload.gapDeltaRatio) {
        wbState.value?.lines.forEach((l) => {
          l.gapSec = Number(Math.max(0.25, l.gapSec * (payload.gapDeltaRatio ?? 1)).toFixed(2));
        });
      } else if (payload.lineOrder && payload.gapSec !== undefined) {
        const target = wbState.value?.lines.find((l) => l.order === payload.lineOrder);
        if (target) {
          target.gapSec = payload.gapSec;
          focusLineId = target.id;
        }
      }
    }
  });

  msg.diff.status = 'adopted';
  recalculateTimeline(wbState.value.lines);
  pushVersionSnapshot(`采纳 AI 导演改稿（${msg.diff.changes.length} 项）`);
  syncEpisodeSummaryToStore();

  if (focusLineId) {
    selectedLineId.value = focusLineId;
    scriptStageRef.value?.scrollToLine(focusLineId);
  }
  toast.success(`已采纳导演草稿并同步时间轴，已归档版本 ${wbState.value.activeVersionId}`);
};

const handleDiscardDiff = (messageId: string): void => {
  const msg = wbState.value?.messages.find((item) => item.id === messageId);
  if (!msg?.diff || msg.diff.status !== 'pending') return;
  msg.diff.status = 'discarded';
  toast.info('已丢弃该导演草稿，当前画本保持不变');
};

const handleSwitchVersion = (versionId: string): void => {
  if (!wbState.value) return;
  const snap = wbState.value.versions.find((item) => item.id === versionId);
  if (!snap || wbState.value.activeVersionId === versionId) return;
  wbState.value.lines = structuredClone(toRaw(snap.lines));
  wbState.value.activeVersionId = snap.id;
  recalculateTimeline(wbState.value.lines);
  syncEpisodeSummaryToStore();
  toast.info(`已切换至版本快照 ${snap.label}（${snap.note}）`);
};

const handleResetFilters = (): void => {
  filterMode.value = 'all';
  speakerFilter.value = '';
  searchQuery.value = '';
  isTriageMode.value = false;
};

const handleGlobalKeydown = (event: KeyboardEvent): void => {
  if (event.code !== 'Space') return;
  const activeTag = (document.activeElement?.tagName ?? '').toLowerCase();
  if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;
  if (isSourceDrawerOpen.value || isExportDialogOpen.value || isVoicePickerOpen.value) return;
  event.preventDefault();
  handleTogglePlay();
};

onMounted(() => {
  window.addEventListener('keydown', handleGlobalKeydown);
});

onBeforeUnmount(() => {
  stopPlayback();
  clearTimeout(parseTimerA);
  clearTimeout(parseTimerB);
  clearTimeout(synthTimer);
  window.removeEventListener('keydown', handleGlobalKeydown);
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
