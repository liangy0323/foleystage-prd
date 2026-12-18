import { useEpisodePlayback } from './use-episode-playback';
import { confirmDialog, toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { EpisodeWorkbenchState, ScriptLine, SegmentedOption, VoiceActorOption } from '@/types';
import type ScriptStage from '../components/script-stage/index.vue';
import {
  buildDirectorDraftFromPrompt,
  createPresetWorkbenchState,
  createUnparsedWorkbenchState,
  formatClock,
  parseSourceTextToWorkbenchState,
  recalculateTimeline,
  SFX_LIBRARY_PRESETS,
} from '../mock-episode-script';

/**
 * 装配单集画本、审听与合成状态，按路由隔离每集的编辑会话。
 */
export const useDramaWorkbench = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const {
    openSettings: handleOpenSettings,
    getDramaById,
    getEpisodeById,
    getNovelById,
    updateEpisodeWorkbenchMeta,
    getWorkbenchState,
    setWorkbenchState,
    rebuildEpisodeFromChapter,
    updateCharacterVoice,
  } = appStore;

  const dramaId = computed(() => String(route.params.dramaId ?? ''));
  const episodeId = computed(() => String(route.params.episodeId ?? ''));
  const drama = computed(() => getDramaById(dramaId.value));
  const episode = computed(() => getEpisodeById(dramaId.value, episodeId.value));
  const linkedNovel = computed(() =>
    drama.value?.linkedNovelId ? getNovelById(drama.value.linkedNovelId) : undefined
  );

  const scriptStageRef = useTemplateRef<InstanceType<typeof ScriptStage>>('scriptStageRef');

  const wbState = ref<EpisodeWorkbenchState | null>(null);
  const {
    playheadSec,
    isPlaying,
    playbackRate,
    totalDurationSec,
    playingLineId,
    stopPlayback,
    startPlayback,
    handleTogglePlay,
    handleSeek,
    handleCyclePlaybackRate,
  } = useEpisodePlayback(wbState);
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

  const isDuckingEnvelopeVisible = ref(true);
  let parseTimerA: ReturnType<typeof setTimeout> | undefined;
  let parseTimerB: ReturnType<typeof setTimeout> | undefined;
  let synthTimer: ReturnType<typeof setTimeout> | undefined;

  const rightTabOptions: readonly SegmentedOption<'inspector' | 'director'>[] = [
    { value: 'inspector', label: '单句精修' },
    { value: 'director', label: 'AI 导演' },
  ];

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

  const voicePickingCharacter = computed(() =>
    drama.value?.characters.find((item) => item.id === voicePickingCharId.value)
  );

  const syncEpisodeSummaryToStore = (): void => {
    if (!drama.value || !episode.value || !wbState.value) return;
    const totalSec = recalculateTimeline(wbState.value.lines);
    const flagged = wbState.value.lines.filter((line) => line.confidence !== undefined).length;
    updateEpisodeWorkbenchMeta(drama.value.id, episode.value.id, {
      lineCount: wbState.value.lines.length,
      flaggedCount: flagged,
      durationText: wbState.value.isParsed ? formatClock(totalSec) : '00:00',
      estimatedCost: estimatedCostLabel.value,
      status: !wbState.value.isParsed ? 'draft' : flagged > 0 ? 'reviewing' : 'ready',
    });
  };

  // 路由复用同一导演台时，旧单集的延迟回调和弹窗不能继续操作新单集。
  const cancelProduction = (): void => {
    clearTimeout(parseTimerA);
    clearTimeout(parseTimerB);
    clearTimeout(synthTimer);
    isParsing.value = false;
    isSynthesizing.value = false;
  };
  const initWorkbenchForRoute = (): void => {
    stopPlayback();
    cancelProduction();
    isSourceDrawerOpen.value = false;
    isExportDialogOpen.value = false;
    isVoicePickerOpen.value = false;
    voicePickingCharId.value = '';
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

    let cached = getWorkbenchState(episode.value.id);
    if (!cached) {
      cached =
        episode.value.id === 'ep-rb-1' && episode.value.status !== 'draft'
          ? createPresetWorkbenchState(episode.value, drama.value.characters)
          : createUnparsedWorkbenchState();
      setWorkbenchState(episode.value.id, cached);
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
    updateEpisodeWorkbenchMeta(drama.value.id, episode.value.id, { sourceText: nextSourceText });

    cancelProduction();
    isParsing.value = true;
    parseStageTitle.value = '正在阅读作品档案与角色声线…';
    parseStageSubtitle.value = `对齐《${drama.value.title}》角色表与语境设定`;

    parseTimerA = setTimeout(() => {
      parseStageTitle.value = '正在切分台词、标注情绪与编排音效…';
      parseStageSubtitle.value = '自动识别旁白与角色对话，生成三轨时间轴与 BGM 闪避包络';
    }, 550);

    parseTimerB = setTimeout(() => {
      try {
        if (!drama.value || !episode.value) return;
        const parsed = parseSourceTextToWorkbenchState(
          { ...episode.value, sourceText: nextSourceText },
          drama.value.characters
        );
        setWorkbenchState(episode.value.id, parsed);
        wbState.value = parsed;
        selectedLineId.value = parsed.lines[0]?.id ?? '';
        playheadSec.value = 0;
        syncEpisodeSummaryToStore();
        toast.success(`画本拆解完成：共生成 ${parsed.lines.length} 句台词与三轨时间轴`);
      } catch {
        toast.error('画本拆解失败，请检查原文后重试');
      } finally {
        isParsing.value = false;
      }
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
    rebuildEpisodeFromChapter(drama.value.id, episode.value.id, chapterId);
    const refreshed = getEpisodeById(drama.value.id, episode.value.id);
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
    if (!ok || !wbState.value) return;
    const idx = wbState.value.lines.indexOf(target);
    if (idx < 0) return;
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
    if (!wbState.value || isParsing.value || isSynthesizing.value) return;
    isSynthesizing.value = true;
    clearTimeout(synthTimer);
    const targetCount = pendingAudioCount.value || wbState.value.lines.length;
    synthTimer = setTimeout(() => {
      try {
        if (!wbState.value) return;
        wbState.value.lines.forEach((line) => {
          line.audioState = 'ready';
        });
        syncEpisodeSummaryToStore();
        toast.success(`已完成 ${targetCount} 句本地音频合成与三轨实时混音`);
      } catch {
        toast.error('本集合成失败，请重试');
      } finally {
        isSynthesizing.value = false;
      }
    }, 900);
  };

  const handleOpenVoicePicker = (characterId: string): void => {
    voicePickingCharId.value = characterId;
    isVoicePickerOpen.value = true;
  };

  const handleVoiceSelected = (voice: VoiceActorOption): void => {
    if (!drama.value || !voicePickingCharId.value) return;
    updateCharacterVoice(drama.value.id, voicePickingCharId.value, voice.id);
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

    const built = buildDirectorDraftFromPrompt(
      prompt,
      wbState.value.lines,
      drama.value.characters,
      selectedLineId.value
    );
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
    if (event.code !== 'Space' || event.defaultPrevented || event.repeat) return;
    if (document.querySelector('[aria-modal="true"]')) return;
    if (
      event.target instanceof Element &&
      event.target.closest(
        'input,textarea,select,button,a,[contenteditable],[role="button"],[role="combobox"],[role="slider"]'
      )
    )
      return;
    if (isSourceDrawerOpen.value || isExportDialogOpen.value || isVoicePickerOpen.value) return;
    event.preventDefault();
    handleTogglePlay();
  };

  onMounted(() => {
    window.addEventListener('keydown', handleGlobalKeydown);
  });

  onBeforeUnmount(() => {
    cancelProduction();
    window.removeEventListener('keydown', handleGlobalKeydown);
  });

  return {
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
  };
};
