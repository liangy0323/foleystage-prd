import { confirmDialog, toast } from '@/composables';
import {
  buildOpeningTryPack,
  buildRealignOutlineDiff,
  countNovelChars,
  detectChapterOutlineDrift,
  extractChapterFactEvidence,
  formatChapterHeading,
  formatNovelExportText,
  formatNovelPlanExportText,
  formatNovelWordCount,
  getChapterDisplayStatus,
  runNovelChapterLint,
} from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type {
  ChapterOutlineDriftReport,
  FullBookAuditReport,
  NarrativeReviewItem,
  NovelChapter,
  NovelChapterLintReport,
  NovelEditorViewMode,
  NovelLintIssue,
  NovelPivotOption,
  NovelRewriteIntent,
  NovelSceneCard,
  NovelSelectionRewrite,
  OpeningTryPack,
  OutlineRealignDiffItem,
  PendingNovelDraft,
} from '@/types';

const DEFAULT_SCENE_CARD: NovelSceneCard = {
  goal: '',
  obstacle: '',
  turn: '',
  exitHook: '',
};

const stripTrailingPunct = (text: string): string => text.trim().replace(/[。！？.!?，,、]+$/g, '');

const downloadTextFile = (fileName: string, content: string): void => {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const pickLeadNames = (names: readonly string[]): [string, string] => {
  const filtered = names.map((item) => item.trim()).filter((item) => item && item !== '旁白');
  return [filtered[0] ?? '主角', filtered[1] ?? '对手'];
};

const buildRewriteSuggestion = (original: string, intent: NovelRewriteIntent, customPrompt: string): string => {
  const trimmed = original.trim();
  if (!trimmed) return original;

  if (intent === 'sensory') {
    const clean = trimmed.replace(/[。！？]$/, '');
    return `${clean}。檐下的雨点敲在青瓦上，连同门缝里钻进来的冷风，把这一刻的停顿衬得格外清楚。`;
  }

  if (intent === 'dialogue') {
    if (/[“「]/.test(trimmed)) {
      return trimmed.replace(/[”」]/, '——你真当这屋里只有咱们俩听见了？”');
    }
    return `“${trimmed.replace(/[。！？]$/, '')}。”话音未落，杯底已重重磕在木案上。`;
  }

  if (intent === 'de_cliche') {
    return trimmed
      .replace(/空气仿佛凝固/g, '案上的铜钱滚了两圈，停在桌沿')
      .replace(/嘴角勾起一抹/g, '把话锋压低半寸，抬眼看过去')
      .replace(/眼中闪过一丝/g, '指节在桌沿轻敲了一下')
      .replace(/心中五味杂陈/g, '喉结动了动，没把后半句说出口')
      .replace(/内心十分紧张/g, '掌心攥出了细汗，反倒先开口催了一句')
      .replace(/一股寒意涌上心头/g, '后颈凉得发紧，连灯火都似暗了半分')
      .replace(/不由得深吸一口气/g, '停了半拍');
  }

  const cue = customPrompt.trim();
  if (cue) {
    return `${trimmed.replace(/[。！？]$/, '')}——按「${cue.slice(0, 18)}」收紧节奏，省去多余心理说明，直接落在手边动作上。`;
  }
  return trimmed;
};

/**
 * 沉浸三栏小说写作台状态引擎：
 * 管理「正文 / 全书大纲」无损双透镜、第 1 章空态破冰试写、低决策流式 AI 草稿、
 * 写中偏离提醒与显式重整后续大纲 diff、划词最小 diff 改写、本机语音朗读及结构化定稿事实。
 */
export const useNovelEditor = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { novelSaveStatus, novelSaveError, lastEditedUnit } = storeToRefs(appStore);
  const {
    getNovelById,
    getDramasLinkedToNovel,
    retrySaveNovels,
    updateNovelInfo,
    addNovelChapter,
    deleteNovelChapter,
    moveNovelChapter,
    updateNovelChapterOutline,
    clearChapterOutlineStale,
    applyOutlineRealign,
    updateNovelChapter,
    finalizeNovelChapter,
    restoreChapterVersion,
    recordNovelAiDecision,
  } = appStore;

  const novelId = computed(() => String(route.params.novelId ?? ''));
  const novel = computed(() => getNovelById(novelId.value));
  const linkedDramas = computed(() => (novel.value ? getDramasLinkedToNovel(novel.value.id) : []));

  const activeChapterId = ref('');
  const viewMode = ref<NovelEditorViewMode>(route.query.view === 'outline' ? 'outline' : 'editor');
  const isChaptersOpen = ref(true);
  const isAssistantOpen = ref(false);
  const assistantTab = ref<'assistant' | 'book'>('assistant');
  const isDirectorMode = ref(false);
  const isSceneCardOpen = ref(false);
  const postFinalizeHintVisible = ref(false);

  // MarkdownDrawer 仅编辑作者自由笔记区（结构化区由字段单向投影，避免双真源打架）。
  const isBookDrawerOpen = ref(false);
  const notesDraft = ref('');

  // 定稿弹窗：从正文摘录原句依据 + 可选事实摘要与人物认知括注（允许留空只定正文）。
  const isFinalizeDialogOpen = ref(false);
  const finalizeExcerpt = ref('');
  const finalizeSummary = ref('');
  const finalizeKnowledgeNote = ref('');

  // 未采纳 AI 草稿、划词改写、审校与本机朗读状态。
  const pendingDraft = ref<PendingNovelDraft | null>(null);
  const selectionRewrite = ref<NovelSelectionRewrite | null>(null);
  const narrativeReviews = ref<NarrativeReviewItem[]>([]);
  const hasRunNarrativeReview = ref(false);
  const fullBookAudit = ref<FullBookAuditReport | null>(null);
  const isReadingAloud = ref(false);

  // 第 1 章空态破冰试写状态（预览即所写，支持倒叙冷开场、有后果选择与采纳后撤销）。
  const openingTryUseColdOpen = ref(false);
  const openingTryText = ref('');
  const openingTrySelectedChoiceId = ref('');
  const openingTryCustomLine = ref('');
  const openingTryConsequence = ref('');
  const openingTryUndoBackup = ref<{ chapterId: string; prevContent: string } | null>(null);

  // 显式「按已写正文重整后续大纲」逐章 diff 面板与撤销快照。
  const realignDiffItems = ref<OutlineRealignDiffItem[] | null>(null);
  const lastRealignUndo = ref<Array<{ chapterId: string; title: string; sceneCard: NovelSceneCard }> | null>(null);

  // 保存切去大纲视图前的滚动位置，切回正文无损恢复。
  const canvasScrollEl = shallowRef<HTMLElement | null>(null);
  const savedEditorScrollTop = ref(0);
  const textareaEl = shallowRef<HTMLTextAreaElement | null>(null);
  let streamTimer: ReturnType<typeof setInterval> | null = null;
  let initializedNovelId = '';

  const stopStreamTimer = (): void => {
    if (streamTimer) {
      clearInterval(streamTimer);
      streamTimer = null;
    }
  };

  const stopReadingAloud = (): void => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isReadingAloud.value = false;
  };

  const resetTransientStates = (): void => {
    stopStreamTimer();
    stopReadingAloud();
    pendingDraft.value = null;
    selectionRewrite.value = null;
    narrativeReviews.value = [];
    hasRunNarrativeReview.value = false;
    postFinalizeHintVisible.value = false;
  };

  const openingTryPack = computed<OpeningTryPack | null>(() => (novel.value ? buildOpeningTryPack(novel.value) : null));

  const syncOpeningTryTextFromPack = (): void => {
    const pack = openingTryPack.value;
    if (!pack) return;
    openingTryText.value = openingTryUseColdOpen.value ? pack.coldOpenCombinedScene : pack.openingScene;
    openingTrySelectedChoiceId.value = '';
    openingTryCustomLine.value = '';
    openingTryConsequence.value = '';
  };

  watch(
    [novel, () => route.query.chapter, () => route.query.view],
    ([project, chapterQuery, viewQuery]) => {
      if (!project) {
        activeChapterId.value = '';
        return;
      }
      if (viewQuery === 'outline') {
        viewMode.value = 'outline';
      }
      const chapters = project.chapters;
      const queryId = typeof chapterQuery === 'string' ? chapterQuery : '';
      const lastSavedId = lastEditedUnit.value[project.id] ?? '';
      const firstWrittenId = chapters.find((ch) => ch.content.trim().length > 0)?.id ?? '';
      const resolved =
        chapters.find((ch) => ch.id === queryId)?.id ??
        chapters.find((ch) => ch.id === activeChapterId.value)?.id ??
        chapters.find((ch) => ch.id === lastSavedId)?.id ??
        firstWrittenId ??
        chapters[0]?.id ??
        '';

      const switchedBook = initializedNovelId !== project.id;
      if (switchedBook || resolved !== activeChapterId.value) {
        if (switchedBook) {
          initializedNovelId = project.id;
          openingTryUseColdOpen.value = Boolean(project.coldOpenEnabled);
          openingTryUndoBackup.value = null;
          realignDiffItems.value = null;
          lastRealignUndo.value = null;
          syncOpeningTryTextFromPack();
        }
        resetTransientStates();
        activeChapterId.value = resolved;
      }
    },
    { immediate: true }
  );

  watch(openingTryUseColdOpen, () => {
    syncOpeningTryTextFromPack();
  });

  const activeChapter = computed(() => novel.value?.chapters.find((item) => item.id === activeChapterId.value));

  const showOpeningTryCard = computed(() =>
    Boolean(
      novel.value &&
      activeChapter.value &&
      activeChapter.value.index === 1 &&
      !activeChapter.value.content.trim() &&
      !novel.value.openingTryDone
    )
  );

  const activeSceneCard = computed<NovelSceneCard>(() => ({
    goal: activeChapter.value?.sceneCard?.goal ?? DEFAULT_SCENE_CARD.goal,
    obstacle: activeChapter.value?.sceneCard?.obstacle ?? DEFAULT_SCENE_CARD.obstacle,
    turn: activeChapter.value?.sceneCard?.turn ?? DEFAULT_SCENE_CARD.turn,
    exitHook: activeChapter.value?.sceneCard?.exitHook ?? DEFAULT_SCENE_CARD.exitHook,
  }));

  const hasSceneCardContent = computed(() =>
    Boolean(
      activeSceneCard.value.goal.trim() ||
      activeSceneCard.value.obstacle.trim() ||
      activeSceneCard.value.turn.trim() ||
      activeSceneCard.value.exitHook.trim()
    )
  );

  const driftMap = computed<Record<string, ChapterOutlineDriftReport | null>>(() => {
    const map: Record<string, ChapterOutlineDriftReport | null> = {};
    for (const ch of novel.value?.chapters ?? []) {
      map[ch.id] = detectChapterOutlineDrift(ch);
    }
    return map;
  });

  const activeChapterDrift = computed<ChapterOutlineDriftReport | null>(() =>
    activeChapter.value ? (driftMap.value[activeChapter.value.id] ?? null) : null
  );

  const outlineAlertCount = computed(
    () => (novel.value?.chapters ?? []).filter((ch) => Boolean(driftMap.value[ch.id] || ch.outlineStale)).length
  );

  const lintReport = computed<NovelChapterLintReport>(() =>
    runNovelChapterLint(
      activeChapter.value?.content ?? '',
      novel.value?.characters ?? [],
      novel.value?.uniqueDetails ?? []
    )
  );

  const warningCount = computed(() => lintReport.value.issues.filter((item) => item.severity === 'warning').length);

  const totalBookWords = computed(() =>
    (novel.value?.chapters ?? []).reduce((sum, chapter) => sum + countNovelChars(chapter.content), 0)
  );

  const saveStatusText = computed(() => {
    if (novelSaveStatus.value === 'saving') return '保存中…';
    if (novelSaveStatus.value === 'error') return '保存失败';
    if (novelSaveStatus.value === 'saved') return '已自动保存';
    return '本地自动保存';
  });

  // 无损切换「正文 / 全书大纲」双透镜：不调用 handleSelectChapter，不清空未采纳草稿与滚动位置。
  const handleSwitchViewMode = (mode: NovelEditorViewMode): void => {
    if (mode === viewMode.value) return;
    if (viewMode.value === 'editor' && canvasScrollEl.value) {
      savedEditorScrollTop.value = canvasScrollEl.value.scrollTop;
    }
    viewMode.value = mode;
    void router.replace({
      query: {
        ...route.query,
        chapter: activeChapterId.value || undefined,
        view: mode === 'outline' ? 'outline' : undefined,
      },
    });
    if (mode === 'editor') {
      void nextTick(() => {
        if (canvasScrollEl.value) {
          canvasScrollEl.value.scrollTop = savedEditorScrollTop.value;
        }
      });
    }
  };

  const handleSelectChapter = (chapterId: string): void => {
    viewMode.value = 'editor';
    if (chapterId !== activeChapterId.value) {
      resetTransientStates();
      activeChapterId.value = chapterId;
    }
    void router.replace({
      query: {
        ...route.query,
        chapter: chapterId,
        view: undefined,
      },
    });
  };

  const handleAddChapter = (): void => {
    if (!novel.value) return;
    const created = addNovelChapter(novel.value.id);
    if (created) {
      if (viewMode.value === 'editor') {
        resetTransientStates();
        activeChapterId.value = created.id;
        void router.replace({ query: { ...route.query, chapter: created.id, view: undefined } });
      }
      toast.success(`已新建「${formatChapterHeading(created.index, created.title)}」`);
    }
  };

  const handleDeleteChapter = async (chapter: NovelChapter): Promise<void> => {
    if (!novel.value) return;
    if (novel.value.chapters.length <= 1) {
      toast.info('至少需保留 1 个章节');
      return;
    }
    const label = formatChapterHeading(chapter.index, chapter.title);
    const confirmed = await confirmDialog({
      title: '删除章节',
      message: `确定删除「${label}」吗？删除后仅影响当前本地原稿，其余章节序号将自动顺排，不会改写已有声剧快照。`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    const removed = deleteNovelChapter(novel.value.id, chapter.id);
    if (removed) {
      if (activeChapterId.value === chapter.id) {
        resetTransientStates();
        const fallback = novel.value.chapters[0]?.id ?? '';
        activeChapterId.value = fallback;
        void router.replace({ query: { ...route.query, chapter: fallback || undefined } });
      }
      toast.success(`已删除「${label}」`);
    }
  };

  const handleMoveChapter = (chapterId: string, direction: 'up' | 'down'): void => {
    if (!novel.value) return;
    moveNovelChapter(novel.value.id, chapterId, direction);
  };

  const handleRemoveChapterById = (chapterId: string): void => {
    const target = novel.value?.chapters.find((item) => item.id === chapterId);
    if (target) void handleDeleteChapter(target);
  };

  const handleOutlineUpdate = (
    chapterId: string,
    patch: Partial<Pick<NovelChapter, 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>>,
    options?: { markStaleIfWritten?: boolean }
  ): void => {
    if (!novel.value) return;
    updateNovelChapterOutline(novel.value.id, chapterId, patch, options);
  };

  const handleClearOutlineStale = (chapterId: string): void => {
    if (!novel.value) return;
    clearChapterOutlineStale(novel.value.id, chapterId);
    toast.success('已标记正文复核完成');
  };

  const handleRewriteChapterFromOutline = (chapterId: string): void => {
    handleSelectChapter(chapterId);
    void nextTick(() => {
      handleGenerateDraft(1);
    });
  };

  const handleApplyActiveChapterDrift = (): void => {
    if (!novel.value || !activeChapter.value || !activeChapterDrift.value) return;
    const drift = activeChapterDrift.value;
    updateNovelChapterOutline(
      novel.value.id,
      activeChapter.value.id,
      {
        sceneCard: {
          ...activeSceneCard.value,
          turn: drift.suggestedTurn,
          exitHook: drift.suggestedExitHook,
        },
      },
      { markStaleIfWritten: false }
    );
    clearChapterOutlineStale(novel.value.id, activeChapter.value.id);
    toast.success('已按最新正文更新本章章纲');
  };

  const handleRequestRealignOutline = (): void => {
    if (!novel.value) return;
    const diffs = buildRealignOutlineDiff(novel.value);
    if (diffs.length === 0) {
      toast.info('当前没有需要重整的后续章节，或请先写出至少一章正文');
      return;
    }
    realignDiffItems.value = diffs;
  };

  const handleApplyRealignOutline = (onlyChapterId?: string): void => {
    if (!novel.value || !realignDiffItems.value) return;
    const candidates = realignDiffItems.value.filter(
      (item) => item.canApply && (!onlyChapterId || item.chapterId === onlyChapterId)
    );
    if (candidates.length === 0) {
      toast.info('已写或已定稿章节不会自动覆盖，请人工复核');
      return;
    }

    lastRealignUndo.value = candidates.map((item) => {
      const prev = novel.value?.chapters.find((ch) => ch.id === item.chapterId);
      return {
        chapterId: item.chapterId,
        title: prev?.title ?? item.prevTitle,
        sceneCard: { ...(prev?.sceneCard ?? item.prevSceneCard) },
      };
    });

    const applied = applyOutlineRealign(
      novel.value.id,
      candidates.map((item) => ({
        chapterId: item.chapterId,
        title: item.nextTitle,
        sceneCard: item.nextSceneCard,
      }))
    );

    if (onlyChapterId) {
      realignDiffItems.value = realignDiffItems.value.filter((item) => item.chapterId !== onlyChapterId);
      if (realignDiffItems.value.length === 0) realignDiffItems.value = null;
    } else {
      realignDiffItems.value = null;
    }
    if (applied > 0) {
      toast.success(`已重整 ${applied} 个未写章节大纲，支持随时撤销`);
    }
  };

  const handleUndoLastRealign = (): void => {
    if (!novel.value || !lastRealignUndo.value) return;
    const restored = applyOutlineRealign(novel.value.id, lastRealignUndo.value);
    lastRealignUndo.value = null;
    if (restored > 0) toast.success('已撤销上次大纲重整');
  };

  const handleDismissRealignDiff = (): void => {
    realignDiffItems.value = null;
  };

  // 第 1 章空态破冰试写交互
  const handlePickOpeningChoice = (choiceId: string): void => {
    const pack = openingTryPack.value;
    const choice = pack?.choices.find((item) => item.id === choiceId);
    if (!choice) return;
    openingTrySelectedChoiceId.value = choice.id;
    openingTryCustomLine.value = '';
    openingTryConsequence.value = `${choice.line}\n${choice.followUp}`;
  };

  const handleApplyOpeningCustomLine = (): void => {
    const line = openingTryCustomLine.value.trim();
    if (!line) return;
    openingTrySelectedChoiceId.value = 'custom';
    openingTryConsequence.value = `${line}\n对手指节猛地收紧，桌上茶杯碰出一声轻响：“你果然比我想的更难缠。”`;
  };

  const openingTryFinalPreview = computed(() => {
    const base = openingTryText.value.trim();
    const follow = openingTryConsequence.value.trim();
    if (!follow) return base;
    return `${base}\n\n${follow}`;
  });

  const handleAcceptOpeningTry = (): void => {
    if (!novel.value || !activeChapter.value) return;
    const finalText = openingTryFinalPreview.value.trim();
    if (!finalText) return;
    openingTryUndoBackup.value = {
      chapterId: activeChapter.value.id,
      prevContent: activeChapter.value.content,
    };
    updateNovelChapter(
      novel.value.id,
      activeChapter.value.id,
      { content: finalText },
      { source: 'ai_generate', summary: '采纳第 1 章破冰试写', saveVersion: true }
    );
    updateNovelInfo(novel.value.id, {
      coldOpenEnabled: openingTryUseColdOpen.value,
      openingTryDone: true,
    });
    recordNovelAiDecision(novel.value.id, 'accepted');
    toast.success('已按当前预览逐字写入第 1 章正文并留存版本快照');
  };

  const handleUndoOpeningTry = (): void => {
    if (!novel.value || !openingTryUndoBackup.value) return;
    updateNovelChapter(novel.value.id, openingTryUndoBackup.value.chapterId, {
      content: openingTryUndoBackup.value.prevContent,
    });
    updateNovelInfo(novel.value.id, { openingTryDone: false });
    openingTryUndoBackup.value = null;
    toast.success('已撤销破冰试写采纳');
  };

  const handleSkipOpeningTry = (): void => {
    if (!novel.value) return;
    updateNovelInfo(novel.value.id, { openingTryDone: true });
    textareaEl.value?.focus();
  };

  const handleTitleInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      title: (event.target as HTMLInputElement).value,
    });
  };

  const handleContentInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    selectionRewrite.value = null;
    openingTryUndoBackup.value = null;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      content: (event.target as HTMLTextAreaElement).value,
    });
  };

  const handleSceneCardInput = (field: keyof NovelSceneCard, value: string): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapterOutline(novel.value.id, activeChapter.value.id, {
      sceneCard: {
        ...activeSceneCard.value,
        [field]: value,
      },
    });
  };

  const handleSaveManualSnapshot = (): void => {
    if (!novel.value || !activeChapter.value) return;
    if (!activeChapter.value.content.trim()) {
      toast.info('当前章节还没有正文内容');
      return;
    }
    updateNovelChapter(
      novel.value.id,
      activeChapter.value.id,
      { content: activeChapter.value.content },
      { source: 'human', summary: '作者手动存档快照', saveVersion: true }
    );
    toast.success(`已保存版本快照 v${activeChapter.value.revision ?? 1}`);
  };

  const buildDraftScripts = (
    takeIndex: number
  ): { leadIn: string; pivotPrompt: string; options: NovelPivotOption[] } => {
    const [hero, rival] = pickLeadNames((novel.value?.characters ?? []).map((item) => item.name));
    const uniqueCue = stripTrailingPunct(novel.value?.uniqueDetails?.[0] ?? '') || '桌面那道被水浸得发胀的木缝';
    const goal = stripTrailingPunct(activeSceneCard.value.goal) || '在对方起疑前把关键物件换到手';
    const obstacle = stripTrailingPunct(activeSceneCard.value.obstacle) || `${rival}把退路堵死在门廊尽头`;
    const turn = stripTrailingPunct(activeSceneCard.value.turn) || `${hero}当场反将一军，迫使${rival}停手`;
    const hook = stripTrailingPunct(activeSceneCard.value.exitHook) || '门外突然响起第三串不合拍的脚步声';
    const altPrefix =
      takeIndex > 1 ? '风从窗棂缝里挤进来，灯芯噼啪爆了一点火星。' : '檐角积水砸在石阶上，一声压着一声。';

    const leadIn = `${altPrefix}${hero}指腹擦过${uniqueCue}，盘算着怎么${goal}。偏偏${obstacle}，屋里连茶壶滚水的咕嘟声都像是故意拖长了拍子。\n“这笔账你打算记在谁头上？”${rival}没有抬头，只在案边敲了两下指节，“门外那位等不了半炷香。”`;

    const options: NovelPivotOption[] = [
      {
        id: 'pivot-plan',
        label: `按章纲转折推进：${turn.slice(0, 22)}${turn.length > 22 ? '…' : ''}`,
        consequence: '紧扣当前章纲转折落地，与后续章节无缝承接',
        continuation: `\n${hero}没有往后退，顺势将局势拉向「${turn}」。瓷底刮过桌面的刺响刚落，${rival}敲桌的指节硬生生停住。\n屋里静了两息，${hook}。`,
      },
      {
        id: 'pivot-price',
        label: '主动弃子交出半件真货，换对方放行',
        consequence: '保住最核心秘密，却给对手留下了追查底细的线头',
        continuation: `\n${hero}从袖口摸出半枚断口齐整的铜符，拍在桌心：“人我带走，这半截抵今日的过路钱。”\n${rival}拎起铜符迎着油灯转了半圈，嗤笑一声收进袖里：“你倒舍得割肉。”话音未落，${hook}。`,
      },
      {
        id: 'pivot-silence',
        label: '借声响制造失误，先截断屋里第三双耳朵',
        consequence: '避免正面撕破脸，但局面会瞬间失控转向暗线',
        continuation: `\n${hero}没答话，手肘一偏，整只锡壶翻落青砖，滚水泼开一片白雾，正好盖住了窗纸外那一瞬衣料擦墙的轻响。\n${rival}脸色一变，猛地按住桌沿：“外头不止一人？”几乎同时，${hook}。`,
      },
    ];

    return {
      leadIn,
      pivotPrompt: `关键转折停顿：${rival}步步紧逼，${hero}打算用什么代价破局？（可一键跳过直接写完）`,
      options,
    };
  };

  const streamTextIntoDraft = (targetText: string, onComplete: () => void, append = false): void => {
    stopStreamTimer();
    const baseText = append && pendingDraft.value ? pendingDraft.value.previewText : '';
    let cursor = 0;
    const stepSize = Math.max(8, Math.ceil(targetText.length / 18));

    streamTimer = setInterval(() => {
      if (!pendingDraft.value) {
        stopStreamTimer();
        return;
      }
      cursor = Math.min(targetText.length, cursor + stepSize);
      pendingDraft.value.previewText = `${baseText}${targetText.slice(0, cursor)}`;
      if (cursor >= targetText.length) {
        stopStreamTimer();
        onComplete();
      }
    }, 36);
  };

  const handleGenerateDraft = (takeIndex = 1): void => {
    if (!novel.value || !activeChapter.value) return;
    stopStreamTimer();
    const mode = isDirectorMode.value ? 'paragraph' : 'chapter';
    const script = buildDraftScripts(takeIndex);

    pendingDraft.value = {
      mode,
      phase: 'streaming',
      previewText: '',
      pivotPrompt: script.pivotPrompt,
      pivotOptions: script.options,
      customPivotLine: '',
      takeIndex,
    };

    if (mode === 'paragraph') {
      const singleTurn = `${script.leadIn}${script.options[0]?.continuation ?? ''}`;
      streamTextIntoDraft(singleTurn, () => {
        if (pendingDraft.value) pendingDraft.value.phase = 'ready';
      });
      return;
    }

    streamTextIntoDraft(script.leadIn, () => {
      if (pendingDraft.value) pendingDraft.value.phase = 'pivot';
    });
  };

  const handleResolvePivot = (optionId?: string): void => {
    if (!pendingDraft.value || pendingDraft.value.phase !== 'pivot') return;
    const custom = pendingDraft.value.customPivotLine.trim();
    const chosen =
      pendingDraft.value.pivotOptions?.find((item) => item.id === optionId) ?? pendingDraft.value.pivotOptions?.[0];

    let continuation = chosen?.continuation ?? '';
    if (!optionId && custom) {
      const [hero] = pickLeadNames((novel.value?.characters ?? []).map((item) => item.name));
      const hook = stripTrailingPunct(activeSceneCard.value.exitHook) || '外头突然有人轻轻扣响了门环';
      continuation = `\n${hero}盯着对方，一字一顿开口：“${custom.replace(/^[“「]|[”」]$/g, '')}”\n屋里静了两息，灯芯猛地一跳。${hook}。`;
    }

    pendingDraft.value.selectedPivotId = optionId ?? 'custom';
    pendingDraft.value.phase = 'streaming';
    streamTextIntoDraft(
      continuation,
      () => {
        if (pendingDraft.value) pendingDraft.value.phase = 'ready';
      },
      true
    );
  };

  const handleStopGenerating = (): void => {
    stopStreamTimer();
    if (pendingDraft.value) {
      pendingDraft.value.phase = 'ready';
    }
  };

  const handleAcceptDraft = (): void => {
    if (!novel.value || !activeChapter.value || !pendingDraft.value) return;
    const chunk = pendingDraft.value.previewText.trim();
    if (!chunk) return;
    const current = activeChapter.value.content.trimEnd();
    const merged = current ? `${current}\n${chunk}` : chunk;
    updateNovelChapter(
      novel.value.id,
      activeChapter.value.id,
      { content: merged },
      {
        source: 'ai_generate',
        summary: pendingDraft.value.mode === 'paragraph' ? '采纳导演模式续写段落' : '采纳整章 AI 草稿',
        saveVersion: true,
      }
    );
    clearChapterOutlineStale(novel.value.id, activeChapter.value.id);
    recordNovelAiDecision(novel.value.id, 'accepted');
    pendingDraft.value = null;
    toast.success('已采纳写入正文并留存版本快照');
  };

  const handleRetryDraft = (): void => {
    if (!novel.value || !pendingDraft.value) return;
    const nextTake = pendingDraft.value.takeIndex + 1;
    recordNovelAiDecision(novel.value.id, 'discarded');
    handleGenerateDraft(nextTake);
  };

  const handleDiscardDraft = (): void => {
    if (!novel.value || !pendingDraft.value) return;
    stopStreamTimer();
    recordNovelAiDecision(novel.value.id, 'discarded');
    pendingDraft.value = null;
  };

  const handleTextSelect = (event: Event): void => {
    const el = event.target as HTMLTextAreaElement;
    textareaEl.value = el;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = el.value.slice(start, end);
    if (selected.trim().length < 2) {
      if (selectionRewrite.value && !selectionRewrite.value.expanded) {
        selectionRewrite.value = null;
      }
      return;
    }
    selectionRewrite.value = {
      start,
      end,
      originalText: selected,
      intent: 'de_cliche',
      customPrompt: '',
      expanded: false,
      suggestedText: buildRewriteSuggestion(selected, 'de_cliche', ''),
    };
  };

  const handleOpenRewritePanel = (): void => {
    if (!selectionRewrite.value) return;
    selectionRewrite.value.expanded = true;
    selectionRewrite.value.suggestedText = buildRewriteSuggestion(
      selectionRewrite.value.originalText,
      selectionRewrite.value.intent,
      selectionRewrite.value.customPrompt
    );
  };

  const handleSelectRewriteIntent = (intent: NovelRewriteIntent): void => {
    if (!selectionRewrite.value) return;
    selectionRewrite.value.intent = intent;
    selectionRewrite.value.suggestedText = buildRewriteSuggestion(
      selectionRewrite.value.originalText,
      intent,
      selectionRewrite.value.customPrompt
    );
  };

  const handleCustomRewritePromptInput = (value: string): void => {
    if (!selectionRewrite.value) return;
    selectionRewrite.value.customPrompt = value;
    selectionRewrite.value.intent = 'custom';
    selectionRewrite.value.suggestedText = buildRewriteSuggestion(selectionRewrite.value.originalText, 'custom', value);
  };

  const handleApplyRewrite = (): void => {
    if (!novel.value || !activeChapter.value || !selectionRewrite.value) return;
    const { start, end, suggestedText } = selectionRewrite.value;
    const current = activeChapter.value.content;
    const nextContent = `${current.slice(0, start)}${suggestedText}${current.slice(end)}`;
    updateNovelChapter(
      novel.value.id,
      activeChapter.value.id,
      { content: nextContent },
      { source: 'ai_rewrite', summary: '划词局部 diff 改写', saveVersion: true }
    );
    recordNovelAiDecision(novel.value.id, 'accepted');
    selectionRewrite.value = null;
    toast.success('已完成局部替换并留存快照');
  };

  const handleCloseRewrite = (): void => {
    selectionRewrite.value = null;
  };

  const handleFocusLintIssue = (issue: NovelLintIssue): void => {
    if (viewMode.value !== 'editor') handleSwitchViewMode('editor');
    const el = textareaEl.value;
    const content = activeChapter.value?.content ?? '';
    if (!el || !content) return;
    const snippet = issue.excerpt.slice(0, 12).trim();
    const hitIndex = snippet ? content.indexOf(snippet) : -1;
    if (hitIndex >= 0) {
      el.focus();
      el.setSelectionRange(hitIndex, Math.min(content.length, hitIndex + issue.excerpt.length));
      toast.info(`已定位到第 ${issue.paragraphIndex} 段问题句`);
    } else {
      el.focus();
    }
  };

  const handleRunNarrativeReview = (): void => {
    isAssistantOpen.value = true;
    assistantTab.value = 'assistant';
    const content = activeChapter.value?.content ?? '';
    const paragraphs = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const items: NarrativeReviewItem[] = [];

    paragraphs.forEach((paragraph, index) => {
      if (/(?:心里|内心|感到|明白|决定|紧张|愤怒|害怕)/.test(paragraph)) {
        items.push({
          id: `nr-explain-${index}`,
          ruleLabel: '删解释句测试（本地规则）',
          excerpt: paragraph.slice(0, 48),
          advice: '尝试删去情绪或心理直白词，让前后的具体动作与停顿自己传递张力。',
        });
      }
      if (/[“「][^”」]{45,}[”」]/.test(paragraph) && !/[——？?!…]/.test(paragraph)) {
        items.push({
          id: `nr-dialogue-${index}`,
          ruleLabel: '对白三不检查（本地规则）',
          excerpt: paragraph.slice(0, 48),
          advice: '长台词缺少打断、反问或潜台词留白，读起来偏书面；建议拆成短句拉扯。',
        });
      }
    });

    if (items.length === 0 && content.trim()) {
      items.push({
        id: 'nr-pass',
        ruleLabel: '本地规则初检无告警',
        excerpt: paragraphs[0]?.slice(0, 42) ?? '本章节奏紧凑',
        advice:
          '本地规则未发现心理说教或超长无停顿台词（正式版接入大模型后将补充深层潜台词审校）；可点「朗读本章」再听耳感。',
      });
    }

    narrativeReviews.value = items.slice(0, 4);
    hasRunNarrativeReview.value = true;
  };

  const handleRunFullBookAudit = (): void => {
    if (!novel.value) return;
    isAssistantOpen.value = true;
    assistantTab.value = 'assistant';
    const totalChars = totalBookWords.value + countNovelChars(novel.value.worldBible);
    const usagePercent = Math.max(1, Math.min(95, Math.round((totalChars / 120000) * 100)));
    const modeLabel =
      usagePercent <= 60 ? '全文入窗模式（参考 128k 窗口 · 原型规则核查）' : '接近长篇阈值（建议按窗口裁剪）';

    const findings: FullBookAuditReport['findings'] = [];
    const drifted = novel.value.chapters.filter((ch) => Boolean(driftMap.value[ch.id]));
    const stalePlans = novel.value.chapters.filter((ch) => ch.outlineStale);
    const staleFacts = (novel.value.confirmedFacts ?? []).filter((fact) => fact.stale);
    const writtenCount = novel.value.chapters.filter((ch) => ch.content.trim().length > 0).length;

    if (drifted.length > 0) {
      findings.push({
        id: 'audit-drift',
        severity: 'warning',
        title: `检测到 ${drifted.length} 章正文已偏离原章纲`,
        detail: `${drifted.map((ch) => formatChapterHeading(ch.index, ch.title)).join('、')} 的正文落点与原计划不一致，建议前往「全书大纲」更新本章纲并重整后续未写章。`,
      });
    }

    if (stalePlans.length > 0) {
      findings.push({
        id: 'audit-stale-plan',
        severity: 'warning',
        title: `${stalePlans.length} 章修改了大纲但正文尚未复核`,
        detail: `${stalePlans.map((ch) => formatChapterHeading(ch.index, ch.title)).join('、')} 仍保留旧正文，请确认是否按新纲重写。`,
      });
    }

    if (staleFacts.length > 0) {
      findings.push({
        id: 'audit-stale-fact',
        severity: 'warning',
        title: `${staleFacts.length} 条已定事实的原句依据在最新正文中已变化`,
        detail: `请在「book.md 档案」中复核标为【待核对】的事实条目，或重新定稿更新原句证据。`,
      });
    }

    if ((novel.value.uniqueDetails?.length ?? 0) > 0 && lintReport.value.uniqueDetailsUsed === 0) {
      findings.push({
        id: 'audit-unique',
        severity: 'warning',
        title: '当前章尚未呼应开书登记的独有素材',
        detail: `开书登记的「${novel.value.uniqueDetails?.[0] ?? ''}」在本章未检出，可自然带出 1 处细节防平均化。`,
      });
    }

    if (findings.length === 0) {
      findings.push({
        id: 'audit-base-ok',
        severity: 'ok',
        title: `原型规则核查完成（已写 ${writtenCount} / 规划 ${novel.value.chapters.length} 章）`,
        detail:
          '当前未发现章纲偏离、失效事实原句或未复核改纲项；跨章语义级人物越界知情核对将在正式版接入大模型后启用。',
      });
    }

    fullBookAudit.value = {
      windowUsagePercent: usagePercent,
      memoryModeLabel: modeLabel,
      checkedAt: '刚刚核查',
      findings,
    };
  };

  const handleToggleReadAloud = (): void => {
    if (isReadingAloud.value) {
      stopReadingAloud();
      return;
    }
    const text = activeChapter.value?.content.trim();
    if (!text) {
      toast.info('当前章节暂无可朗读的正文');
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.info('当前环境不支持本机语音朗读，可在桌面端直接使用系统中文朗读听出书面腔');
      return;
    }
    window.speechSynthesis.cancel();
    const heading = activeChapter.value
      ? formatChapterHeading(activeChapter.value.index, activeChapter.value.title)
      : '';
    const utterance = new SpeechSynthesisUtterance(`${heading}。${text}`);
    utterance.lang = 'zh-CN';
    utterance.rate = 1.02;
    const zhVoice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith('zh'));
    if (zhVoice) utterance.voice = zhVoice;
    utterance.onend = () => {
      isReadingAloud.value = false;
    };
    utterance.onerror = () => {
      isReadingAloud.value = false;
    };
    isReadingAloud.value = true;
    window.speechSynthesis.speak(utterance);
  };

  const handleOpenFinalizeDialog = (): void => {
    if (!novel.value || !activeChapter.value) return;
    const existingFact = novel.value.confirmedFacts?.find((item) => item.chapterId === activeChapter.value?.id);
    const evidence = extractChapterFactEvidence(activeChapter.value.content);
    // 定稿事实严禁拿旧 sceneCard 预填，只从正文原句或已有确认记录取数，允许作者全部留空仅标定稿。
    finalizeExcerpt.value = evidence;
    finalizeSummary.value = existingFact?.summary ?? '';
    finalizeKnowledgeNote.value = existingFact?.knowledgeNote ?? '';
    isFinalizeDialogOpen.value = true;
  };

  const handleConfirmFinalize = (): void => {
    if (!novel.value || !activeChapter.value) return;
    const summary = finalizeSummary.value.trim();
    finalizeNovelChapter(
      novel.value.id,
      activeChapter.value.id,
      summary
        ? {
            summary,
            excerpt: finalizeExcerpt.value.trim(),
            knowledgeNote: finalizeKnowledgeNote.value.trim(),
          }
        : undefined
    );
    isFinalizeDialogOpen.value = false;
    const hasUnwrittenAfter = novel.value.chapters.some(
      (ch) => ch.index > (activeChapter.value?.index ?? 0) && !ch.content.trim()
    );
    postFinalizeHintVisible.value = hasUnwrittenAfter;
    toast.success(
      summary
        ? `「${formatChapterHeading(activeChapter.value.index, activeChapter.value.title)}」已定稿并更新已定事实`
        : `「${formatChapterHeading(activeChapter.value.index, activeChapter.value.title)}」已定稿`
    );
  };

  const handleRestoreVersion = async (versionId: string): Promise<void> => {
    if (!novel.value || !activeChapter.value) return;
    const target = activeChapter.value.versions?.find((item) => item.id === versionId);
    if (!target) return;
    const confirmed = await confirmDialog({
      title: `回退至版本 v${target.revision}`,
      message: '回退后当前正文仍会自动留存为历史快照，不会丢失任何修改。确认恢复该版本？',
      type: 'warning',
      confirmText: '确认回退',
    });
    if (!confirmed) return;
    if (restoreChapterVersion(novel.value.id, activeChapter.value.id, versionId)) {
      toast.success(`已恢复到 v${target.revision} 的正文内容`);
    }
  };

  const handleOpenBookDrawer = (): void => {
    if (!novel.value) return;
    notesDraft.value = novel.value.authorNotes ?? '';
    isBookDrawerOpen.value = true;
  };

  const handleSaveNotesDrawer = (nextNotes: string): void => {
    if (!novel.value) return;
    updateNovelInfo(novel.value.id, { authorNotes: nextNotes });
    toast.success('已保存自由设定笔记并同步更新 book.md 档案');
  };

  const handleUpdateNovelMeta = (patch: { premise?: string; cost?: string; endingAnchor?: string }): void => {
    if (!novel.value) return;
    updateNovelInfo(novel.value.id, patch);
  };

  const handleExportNovel = (format: 'md' | 'txt'): void => {
    if (!novel.value) return;
    const safeName = novel.value.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    const content = formatNovelExportText(novel.value, format, true, { includeEmptyOutlineChapters: false });
    downloadTextFile(`${safeName}.${format}`, content);
    toast.success(`已导出《${novel.value.title}》.${format}（已自动跳过未写空章）`);
  };

  const handleExportPlan = (): void => {
    if (!novel.value) return;
    const safeName = novel.value.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    const content = formatNovelPlanExportText(novel.value);
    downloadTextFile(`${safeName}_全书大纲规划.md`, content);
    toast.success(`已导出《${novel.value.title}》全书大纲与设定规划`);
  };

  const handleConvertToDrama = (): void => {
    if (!novel.value) return;
    void router.push({ name: 'drama-create', query: { novelId: novel.value.id } });
  };

  const handleOpenLinkedDrama = (): void => {
    const first = linkedDramas.value[0];
    if (first) {
      void router.push({ name: 'drama-detail', params: { dramaId: first.id } });
    }
  };

  const handleOpenAssistant = (tab: 'assistant' | 'book' = 'assistant'): void => {
    assistantTab.value = tab;
    isAssistantOpen.value = true;
  };

  const handleRetrySave = (): void => {
    if (retrySaveNovels()) {
      toast.success('已重新保存本地小说草稿');
    } else {
      toast.error(novelSaveError.value || '保存失败，请检查浏览器本地存储空间');
    }
  };

  onBeforeUnmount(() => {
    stopStreamTimer();
    stopReadingAloud();
  });

  return {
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
    openingTryFinalPreview,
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
  };
};
