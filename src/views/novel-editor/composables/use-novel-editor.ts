import { confirmDialog, toast } from '@/composables';
import {
  countNovelChars,
  formatChapterHeading,
  formatNovelExportText,
  formatNovelPlanExportText,
  formatNovelWordCount,
  getChapterDisplayStatus,
} from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type {
  MiniMaxScriptEmotion,
  NovelChapter,
  NovelChapterScriptCue,
  NovelEditorChatMessage,
  NovelEditorTab,
} from '@/types';
import { downloadTextFile } from '@/views/novel-list/composables/use-novel-list';

const stripTrailingPunct = (text: string): string => text.trim().replace(/[。！？.!?，,、]+$/g, '');

const pickLeadNames = (names: readonly string[]): [string, string] => {
  const filtered = names.map((item) => item.trim()).filter((item) => item && item !== '旁白');
  return [filtered[0] ?? '主角', filtered[1] ?? '对手'];
};

/**
 * PRD 2.0 §5.4 三栏单集编写与剧本共创状态引擎：
 * - 每次进入默认定位到当前最新一集（显式 query.chapter 优先）
 * - 单集三态：未开始 / 草稿 / 定稿（定稿自动生成 MiniMax Speech 2.8 剧本）
 * - 去掉采纳中间步骤，AI 直接写入正文并自动沉淀历史版本快照
 * - 「原文 / 剧本」双 Tab 右侧 AI 对话作用域硬隔离（改原文后再定稿二次确认；改剧本绝不反向改原文）
 */
export const useNovelEditor = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { novelSaveStatus, novelSaveError } = storeToRefs(appStore);
  const {
    getNovelById,
    retrySaveNovels,
    updateNovelInfo,
    addNovelChapter,
    deleteNovelChapter,
    updateNovelChapter,
    finalizeNovelChapter,
    restoreChapterVersion,
    regenerateChapterScript,
    updateChapterScript,
  } = appStore;

  const novelId = computed(() => String(route.params.novelId ?? ''));
  const novel = computed(() => getNovelById(novelId.value));

  const activeChapterId = ref('');
  const activeTab = ref<NovelEditorTab>('prose');
  const isChaptersOpen = ref(true);
  const isPartnerOpen = ref(true);
  const isBookDrawerOpen = ref(false);
  const notesDraft = ref('');

  // 流式直接写入状态（无采纳中间流，写入前自动存历史快照）
  const isWritingStream = ref(false);
  const streamStatusLabel = ref('');

  // 右侧 AI 搭档按 Tab 严格分域的两条独立对话流与输入框
  const proseMessagesMap = reactive<Record<string, NovelEditorChatMessage[]>>({});
  const scriptMessagesMap = reactive<Record<string, NovelEditorChatMessage[]>>({});
  const proseInput = ref('');
  const scriptInput = ref('');
  const isPartnerTyping = ref(false);
  const thinkingLabel = ref('AI 正在思考…');

  let streamTimer: ReturnType<typeof setInterval> | undefined;
  let partnerTimer: ReturnType<typeof setTimeout> | undefined;
  let initializedNovelId = '';

  const stopStreamTimer = (): void => {
    if (streamTimer) {
      clearInterval(streamTimer);
      streamTimer = undefined;
    }
    isWritingStream.value = false;
    streamStatusLabel.value = '';
  };

  const stopPartnerTimer = (): void => {
    if (partnerTimer) {
      clearTimeout(partnerTimer);
      partnerTimer = undefined;
    }
    isPartnerTyping.value = false;
  };

  watch(
    [novel, () => route.query.chapter],
    ([project, chapterQuery]) => {
      if (!project) {
        activeChapterId.value = '';
        return;
      }
      const chapters = project.chapters;
      const queryId = typeof chapterQuery === 'string' ? chapterQuery : '';
      const switchedBook = initializedNovelId !== project.id;
      // PRD 2.0 §5.4：每次进入默认自动定位到当前最新的一集（若 URL 显式传 chapter 则优先）。
      const latestId = chapters.at(-1)?.id ?? '';
      const resolved = switchedBook
        ? (chapters.find((ch) => ch.id === queryId)?.id ?? latestId)
        : (chapters.find((ch) => ch.id === queryId)?.id ??
          chapters.find((ch) => ch.id === activeChapterId.value)?.id ??
          latestId);

      if (switchedBook || resolved !== activeChapterId.value) {
        if (switchedBook) initializedNovelId = project.id;
        stopStreamTimer();
        stopPartnerTimer();
        activeChapterId.value = resolved;
        activeTab.value = 'prose';
      }
    },
    { immediate: true }
  );

  const activeChapter = computed(() => novel.value?.chapters.find((item) => item.id === activeChapterId.value));

  const activeChapterState = computed(() =>
    activeChapter.value ? getChapterDisplayStatus(activeChapter.value) : { code: 'empty' as const, label: '未开始' }
  );

  // 仅当本章已生成剧本时出现「原文 / 剧本」切换 Tab
  const hasScriptTab = computed(() =>
    Boolean(activeChapter.value?.script && activeChapter.value.script.cues.length > 0)
  );

  watch(hasScriptTab, (available) => {
    if (!available && activeTab.value === 'script') {
      activeTab.value = 'prose';
    }
  });

  const activeChapterWordCount = computed(() => countNovelChars(activeChapter.value?.content ?? ''));

  const totalBookWords = computed(() =>
    (novel.value?.chapters ?? []).reduce((sum, chapter) => sum + countNovelChars(chapter.content), 0)
  );

  const saveStatusText = computed(() => {
    if (novelSaveStatus.value === 'saving') return '保存中…';
    if (novelSaveStatus.value === 'error') return '保存失败';
    if (novelSaveStatus.value === 'saved') return '已自动保存';
    return '本地自动保存';
  });

  // 历史版本下拉选项（按最新到最旧）
  const versionOptions = computed(() => {
    const versions = activeChapter.value?.versions ?? [];
    return versions.map((ver) => ({
      value: ver.id,
      label: `v${ver.revision} · ${ver.summary}`,
      description: `${countNovelChars(ver.content)} 字 · ${ver.createdAt}`,
    }));
  });

  const activePartnerMessages = computed<NovelEditorChatMessage[]>(() => {
    const chId = activeChapterId.value;
    if (!chId) return [];
    if (activeTab.value === 'script') {
      return scriptMessagesMap[chId] ?? [];
    }
    return proseMessagesMap[chId] ?? [];
  });

  const activePartnerInput = computed({
    get: () => (activeTab.value === 'script' ? scriptInput.value : proseInput.value),
    set: (val: string) => {
      if (activeTab.value === 'script') scriptInput.value = val;
      else proseInput.value = val;
    },
  });

  const pushChatMessage = (scope: NovelEditorTab, msg: Omit<NovelEditorChatMessage, 'id' | 'scope'>): void => {
    const chId = activeChapterId.value;
    if (!chId) return;
    const bucket = scope === 'script' ? scriptMessagesMap : proseMessagesMap;
    bucket[chId] ??= [];
    bucket[chId].push({
      id: `chat-${scope}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scope,
      ...msg,
    });
  };

  const buildGeneratedProse = (chapter: NovelChapter, isRewrite: boolean): string => {
    const [hero, rival] = pickLeadNames((novel.value?.characters ?? []).map((item) => item.name));
    const soundCue = stripTrailingPunct(novel.value?.uniqueDetails?.[0] ?? '') || '檐角雨水砸落青石的沉闷声响';
    const goal = stripTrailingPunct(chapter.sceneCard?.goal ?? '') || '在对方起疑前稳住局面';
    const obstacle = stripTrailingPunct(chapter.sceneCard?.obstacle ?? '') || `${rival}不动声色堵死了退路`;
    const turn = stripTrailingPunct(chapter.sceneCard?.turn ?? '') || `${hero}借眼前细节反将一军`;
    const hook = stripTrailingPunct(chapter.sceneCard?.exitHook ?? '') || '门外突然响起第三串不合拍的脚步声';
    const opening = isRewrite
      ? `冷风顺着门缝钻进屋里，油灯火苗猛地一矮。`
      : `夜色沉得发闷，外头只剩${soundCue}，一声压着一声。`;

    return [
      `${opening}${hero}指节轻轻抵住桌沿，盘算着如何${goal}。`,
      `偏偏${obstacle}，连炭盆里偶尔爆起的一点火星都显得格外刺耳。`,
      `“这笔旧账，你真以为翻篇就能算完？”${rival}抬起眼皮，语气听不出喜怒，“门外那位可等不了半炷香。”`,
      `${hero}没有退半步，反手将局面直接推向了「${turn}」。瓷底擦过木案的一声轻响刚落，${rival}按在桌上的手指猛然停住。`,
      `屋里静了两息，谁也没有先开口。几乎就在这时，${hook}。`,
    ].join('\n');
  };

  const streamDirectWriteProse = (
    chapter: NovelChapter,
    targetText: string,
    options: { mode: 'write' | 'rewrite'; summary: string; onDone?: () => void }
  ): void => {
    if (!novel.value) return;
    stopStreamTimer();

    // 写入前若原本已有正文，自动沉淀历史版本快照，确保随时可回滚不丢稿。
    if (chapter.content.trim()) {
      updateNovelChapter(
        novel.value.id,
        chapter.id,
        { content: chapter.content },
        {
          source: 'human',
          summary: options.mode === 'rewrite' ? 'AI 重写前自动备份' : 'AI 改写前自动备份',
          saveVersion: true,
        }
      );
    }

    if (options.mode === 'rewrite') {
      updateNovelChapter(novel.value.id, chapter.id, { content: '' }, { source: 'ai_rewrite', saveVersion: false });
    }

    isWritingStream.value = true;
    streamStatusLabel.value = options.mode === 'rewrite' ? '正在清空并从 0 重写本章…' : 'AI 正在直接起草本章正文…';

    let cursor = 0;
    const chunkSize = Math.max(12, Math.ceil(targetText.length / 16));
    const novelIdSnapshot = novel.value.id;
    const chapterIdSnapshot = chapter.id;

    streamTimer = setInterval(() => {
      cursor = Math.min(targetText.length, cursor + chunkSize);
      const isFinalTick = cursor >= targetText.length;
      updateNovelChapter(
        novelIdSnapshot,
        chapterIdSnapshot,
        { content: targetText.slice(0, cursor) },
        {
          source: options.mode === 'rewrite' ? 'ai_rewrite' : 'ai_generate',
          summary: options.summary,
          saveVersion: isFinalTick,
        }
      );
      if (isFinalTick) {
        stopStreamTimer();
        options.onDone?.();
      }
    }, 32);
  };

  const handleSelectChapter = (chapterId: string): void => {
    if (chapterId === activeChapterId.value) return;
    stopStreamTimer();
    stopPartnerTimer();
    activeChapterId.value = chapterId;
    activeTab.value = 'prose';
    void router.replace({
      query: { ...route.query, chapter: chapterId },
    });
  };

  const handleAddChapter = (): void => {
    if (!novel.value) return;
    const created = addNovelChapter(novel.value.id);
    if (!created) return;
    handleSelectChapter(created.id);
    toast.success(`已新建「${formatChapterHeading(created.index, created.title)}」`);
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
      message: `确定删除「${label}」吗？删除后其余章节序号将自动顺排，不会影响已建有声剧快照。`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    if (deleteNovelChapter(novel.value.id, chapter.id)) {
      if (activeChapterId.value === chapter.id) {
        const fallback = novel.value.chapters.at(-1)?.id ?? '';
        activeChapterId.value = fallback;
        activeTab.value = 'prose';
        void router.replace({ query: { ...route.query, chapter: fallback || undefined } });
      }
      toast.success(`已删除「${label}」`);
    }
  };

  const handleTitleInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      title: (event.target as HTMLInputElement).value,
    });
  };

  const handleContentInput = (event: Event): void => {
    if (!novel.value || !activeChapter.value) return;
    updateNovelChapter(novel.value.id, activeChapter.value.id, {
      content: (event.target as HTMLTextAreaElement).value,
    });
  };

  /**
   * 未开始状态「AI 帮写」：直接流式写入正文（无采纳中间步骤）
   */
  const handleAiWriteChapter = (targetChapter?: NovelChapter): void => {
    const ch = targetChapter ?? activeChapter.value;
    if (!novel.value || !ch) return;
    if (ch.id !== activeChapterId.value) handleSelectChapter(ch.id);
    activeTab.value = 'prose';
    const generated = buildGeneratedProse(ch, false);
    streamDirectWriteProse(ch, generated, {
      mode: 'write',
      summary: 'AI 帮写初稿',
      onDone: () => {
        pushChatMessage('prose', {
          role: 'assistant',
          content: `已结合 book.md 设定与章纲为你起草「${formatChapterHeading(ch.index, ch.title)}」初稿并直接写入稿纸。你可以随时手改，或继续在右侧告诉我怎么调整节奏，满意后点「定稿」即可同步生成有声剧剧本。`,
          effectBadge: '已直接写入正文并留存历史版本',
        });
        toast.success('已完成初稿起草并保存历史版本');
      },
    });
  };

  /**
   * 草稿 / 定稿原文状态「重写」：清空当前文本，从 0 重新输出（原稿自动入历史版本）
   */
  const handleAiRewriteChapter = async (targetChapter?: NovelChapter): Promise<void> => {
    const ch = targetChapter ?? activeChapter.value;
    if (!novel.value || !ch) return;
    if (ch.id !== activeChapterId.value) handleSelectChapter(ch.id);
    activeTab.value = 'prose';

    if (ch.content.trim()) {
      const confirmed = await confirmDialog({
        title: '重写本章正文',
        message:
          '重写会清空当前正文并让 AI 从 0 重新输出。原有正文将自动备份到顶部「历史版本」，随时可一键回退。确认继续吗？',
        type: 'warning',
        confirmText: '确认重写',
      });
      if (!confirmed) return;
    }

    const regenerated = buildGeneratedProse(ch, true);
    streamDirectWriteProse(ch, regenerated, {
      mode: 'rewrite',
      summary: 'AI 从 0 重写本章',
      onDone: () => {
        pushChatMessage('prose', {
          role: 'assistant',
          content: `已把原稿备份至「历史版本」，并为你重新起草了一版「${formatChapterHeading(ch.index, ch.title)}」。`,
          effectBadge: '已从 0 重写正文（旧稿已入历史版本）',
        });
        toast.success('已完成本章重写（旧稿可在「历史版本」恢复）');
      },
    });
  };

  /**
   * 草稿「定稿」或定稿后修改「再次定稿」：
   * - 首次定稿：状态转定稿并同步生成有声剧剧本，出现「原文 / 剧本」切换 Tab
   * - 定稿后改过原文再次定稿：弹出二次确认框告知「剧本需要重新生成，是否确定」
   */
  const handleFinalizeChapter = async (targetChapter?: NovelChapter): Promise<void> => {
    const ch = targetChapter ?? activeChapter.value;
    if (!novel.value || !ch) return;
    if (!ch.content.trim()) {
      toast.warning('请先写出本章正文后再定稿');
      return;
    }
    if (ch.id !== activeChapterId.value) handleSelectChapter(ch.id);

    const alreadyHadScript = Boolean(ch.script && ch.script.cues.length > 0);
    if (alreadyHadScript) {
      const confirmed = await confirmDialog({
        title: '重新生成有声剧剧本',
        message: '检测到本集已存在有声剧剧本，再次定稿将按最新原文重新生成剧本（覆盖原剧本排版与标注），是否确定？',
        type: 'warning',
        confirmText: '确定重生成剧本',
      });
      if (!confirmed) return;
    }

    finalizeNovelChapter(novel.value.id, ch.id);
    toast.success(
      alreadyHadScript
        ? `「${formatChapterHeading(ch.index, ch.title)}」已重新定稿并刷新有声剧剧本`
        : `「${formatChapterHeading(ch.index, ch.title)}」已定稿，已同步生成有声剧剧本`
    );
    activeTab.value = 'script';
  };

  /**
   * 左侧定稿状态「⋯ → 重写剧本」：按当前原文与 MiniMax 剧本规范重写本集剧本（绝不改原文）
   */
  const handleRewriteScript = async (targetChapter?: NovelChapter): Promise<void> => {
    const ch = targetChapter ?? activeChapter.value;
    if (!novel.value || !ch) return;
    if (!ch.content.trim()) {
      toast.warning('当前章节暂无原文，无法生成剧本');
      return;
    }
    if (ch.id !== activeChapterId.value) handleSelectChapter(ch.id);

    const confirmed = await confirmDialog({
      title: '重写本集有声剧剧本',
      message: `将依据「${formatChapterHeading(ch.index, ch.title)}」当前原文和内置 MiniMax Speech 2.8 剧本规范重新拆解说话人、情绪、BGM 与音效，不会修改原文正文。确认继续？`,
      type: 'info',
      confirmText: '确认重写剧本',
    });
    if (!confirmed) return;

    regenerateChapterScript(novel.value.id, ch.id);
    activeTab.value = 'script';
    pushChatMessage('script', {
      role: 'assistant',
      content:
        '已按当前原文与 MiniMax Speech 2.8 剧本规范重新生成全集剧本（说话人、情绪、句中语气词、BGM 与音效落点已刷新），原文保持一字未动。',
      effectBadge: '已重写剧本（未改原文）',
    });
    toast.success('已重新生成本集剧本');
  };

  const handleRestoreHistoryVersion = async (versionId: string): Promise<void> => {
    if (!novel.value || !activeChapter.value || !versionId) return;
    const target = activeChapter.value.versions?.find((v) => v.id === versionId);
    if (!target) return;
    const confirmed = await confirmDialog({
      title: `恢复至历史版本 v${target.revision}`,
      message: `确定恢复到 v${target.revision}（${target.summary}）吗？恢复前当前正文也会自动留存一份快照，绝不丢稿。`,
      type: 'warning',
      confirmText: '确认恢复',
    });
    if (!confirmed) return;
    if (restoreChapterVersion(novel.value.id, activeChapter.value.id, versionId)) {
      toast.success(`已恢复到 v${target.revision} 的正文内容`);
    }
  };

  const handleUpdateCueField = (
    cueId: string,
    patch: Partial<Pick<NovelChapterScriptCue, 'speakerName' | 'text' | 'emotion' | 'bgmMood' | 'sfxCue'>>
  ): void => {
    if (!novel.value || !activeChapter.value?.script) return;
    const nextCues = activeChapter.value.script.cues.map((cue) => (cue.id === cueId ? { ...cue, ...patch } : cue));
    updateChapterScript(novel.value.id, activeChapter.value.id, {
      ...activeChapter.value.script,
      cues: nextCues,
    });
  };

  /**
   * 右侧 AI 搭档发送消息 —— 严格按当前 Tab（prose / script）硬隔离上下文与写入权限！
   */
  const handleSendPartnerMessage = (overrideText?: string): void => {
    if (!novel.value || !activeChapter.value || isPartnerTyping.value) return;
    const scope: NovelEditorTab = activeTab.value;
    const raw = (overrideText ?? activePartnerInput.value).trim();
    if (!raw) return;
    if (!overrideText) activePartnerInput.value = '';

    pushChatMessage(scope, { role: 'user', content: raw });
    isPartnerTyping.value = true;
    thinkingLabel.value =
      scope === 'script'
        ? '剧本导演正在原文范围内调优说话人、情绪与音效（绝不改原文）…'
        : 'AI 编剧正在结合 book.md 调整本章原文并留存历史快照…';

    const chapterSnap = activeChapter.value;
    const novelSnap = novel.value;

    clearTimeout(partnerTimer);
    partnerTimer = setTimeout(() => {
      isPartnerTyping.value = false;

      if (scope === 'script') {
        // 严格单向保护：聊剧本绝不可反向改原文！
        if (/改原文|重写原文|改剧情|改结局|删掉原文/.test(raw)) {
          pushChatMessage('script', {
            role: 'assistant',
            content:
              '当前处于 **「剧本」Tab 作用域**，按硬隔离规则我只能在现有原文范围内调整说话人、情绪、语气词、停顿、BGM 与音效，**绝不会反向修改原文**。\n\n如需调整剧情或原文表述，请切回中间顶部的 **「原文」Tab** 再告诉我，改完后点「再次定稿」即可重新生成剧本。',
            effectBadge: '作用域保护 · 原文未改动',
          });
          return;
        }

        if (!chapterSnap.script) return;
        const nextCues = chapterSnap.script.cues.map((cue, idx) => {
          if (/压紧|节奏|停顿|气口/.test(raw)) {
            return {
              ...cue,
              text: cue.text.includes('<#') ? cue.text : cue.text.replace('，', '，<#0.25#>'),
              deliveryNote: 'pitch=0 · 抢口压紧节奏，句间气口缩至 120ms',
            };
          }
          if (/音效|雨声|雷|门|刀|氛围|bgm|配乐/i.test(raw)) {
            return idx === 0
              ? {
                  ...cue,
                  bgmMood: '低频暗涌氛围垫底 + 持续夜雨底噪（-24dB，开口自动闪避）',
                  sfxCue: cue.sfxCue || '远处闷雷轻滚 + 檐角滴水声',
                }
              : cue;
          }
          if (/情绪|压低|冷|怒|笑|叹/.test(raw) && cue.speakerName !== '旁白') {
            const nextEmotion: MiniMaxScriptEmotion = /怒|冷/.test(raw)
              ? 'angry'
              : /笑/.test(raw)
                ? 'disgusted'
                : 'sad';
            return {
              ...cue,
              emotion: nextEmotion,
              text: cue.text.includes('(') ? cue.text : cue.text.replace('，', '，(sighs)'),
            };
          }
          return idx === 1
            ? {
                ...cue,
                deliveryNote: `pitch=0 · 按导演要求微调：${raw.slice(0, 20)}`,
              }
            : cue;
        });

        updateChapterScript(novelSnap.id, chapterSnap.id, {
          ...chapterSnap.script,
          overallBgm: /bgm|配乐|雨声|氛围/i.test(raw)
            ? '暗夜低频弦乐 + 持续细雨空气底噪（-24dB，对白自动闪避）'
            : chapterSnap.script.overallBgm,
          cues: nextCues,
        });

        pushChatMessage('script', {
          role: 'assistant',
          content: `已按「${raw}」在原文范围内完成本集剧本精修（遵循 MiniMax Speech 2.8 句中拐点与 pitch=0 规范）。左侧原文一字未动，你可以直接在中间剧本卡片逐条核对。`,
          effectBadge: `已更新 ${nextCues.length} 条剧本 Cue（未改原文）`,
        });
        toast.success('已按导演意见微调剧本（原文未改动）');
        return;
      }

      // 作用域 === 'prose'：面向小说正文，直接写入并自动留存历史版本快照
      if (!chapterSnap.content.trim()) {
        handleAiWriteChapter(chapterSnap);
        return;
      }
      if (/重写|推翻|从头/.test(raw)) {
        void handleAiRewriteChapter(chapterSnap);
        return;
      }

      // 先备份当前正文再增量润色/续写
      const current = chapterSnap.content.trimEnd();
      let nextBody: string;
      let summary: string;

      if (/续写|接两句|往下写/.test(raw)) {
        const [hero, rival] = pickLeadNames(novelSnap.characters.map((c) => c.name));
        nextBody = `${current}\n油灯爆出一记轻响，${hero}没有急着接话，只抬手把凉透的茶盏往${rival}面前推了半寸：“话说到这份上，咱们不如打开天窗。”`;
        summary = 'AI 续写两句';
      } else if (/环境|声景|细节|画面/.test(raw)) {
        nextBody = `${current}\n檐角积水顺着残瓦砸在青石上，门轴又被夜风推得吱呀一颤，把屋里短促的沉默拉得更紧。`;
        summary = 'AI 补充声景细节';
      } else {
        nextBody = `${current}\n（已按「${raw.slice(0, 22)}」收紧段尾动作，留出对白停顿与张力。）`;
        summary = `AI 调整：${raw.slice(0, 14)}`;
      }

      updateNovelChapter(
        novelSnap.id,
        chapterSnap.id,
        { content: current },
        { source: 'human', summary: 'AI 调整前自动备份', saveVersion: true }
      );
      updateNovelChapter(
        novelSnap.id,
        chapterSnap.id,
        { content: nextBody },
        { source: 'ai_rewrite', summary, saveVersion: true }
      );

      pushChatMessage('prose', {
        role: 'assistant',
        content: `已按你的要求直接更新本章原文，并在写入前把旧稿存入「历史版本」。${
          chapterSnap.status === 'final' ? '由于本章已定稿，确认原文改完后可点击「再次定稿」刷新有声剧剧本。' : ''
        }`,
        effectBadge: '已写入原文（旧稿已存历史版本）',
      });
    }, 340);
  };

  const handleClearPartnerChat = (): void => {
    const chId = activeChapterId.value;
    if (!chId) return;
    if (activeTab.value === 'script') scriptMessagesMap[chId] = [];
    else proseMessagesMap[chId] = [];
  };

  const handleOpenBookDrawer = (): void => {
    if (!novel.value) return;
    notesDraft.value = novel.value.authorNotes ?? '';
    isBookDrawerOpen.value = true;
  };

  const handleSaveNotesDrawer = (nextNotes: string): void => {
    if (!novel.value) return;
    updateNovelInfo(novel.value.id, { authorNotes: nextNotes });
    toast.success('已保存自由设定笔记并同步更新 book.md');
  };

  const handleExportNovel = (format: 'md' | 'txt'): void => {
    if (!novel.value) return;
    const safeName = novel.value.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    downloadTextFile(`${safeName}.${format}`, formatNovelExportText(novel.value, format, true));
    toast.success(`已导出《${novel.value.title}》.${format}`);
  };

  const handleExportPlan = (): void => {
    if (!novel.value) return;
    const safeName = novel.value.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    downloadTextFile(`${safeName}_book_大纲.md`, formatNovelPlanExportText(novel.value));
    toast.success(`已导出《${novel.value.title}》book.md 档案`);
  };

  const handleBackToDetail = (): void => {
    if (novel.value) {
      void router.push({ name: 'novel-detail', params: { novelId: novel.value.id } });
    } else {
      void router.push({ name: 'novels' });
    }
  };

  const handleRetrySave = (): void => {
    if (retrySaveNovels()) toast.success('已重新保存本地草稿');
    else toast.error(novelSaveError.value || '保存失败');
  };

  onBeforeUnmount(() => {
    stopStreamTimer();
    stopPartnerTimer();
  });

  return {
    novel,
    activeChapterId,
    activeChapter,
    activeChapterState,
    activeTab,
    hasScriptTab,
    activeChapterWordCount,
    totalBookWords,
    novelSaveStatus,
    novelSaveError,
    saveStatusText,
    isChaptersOpen,
    isPartnerOpen,
    isBookDrawerOpen,
    notesDraft,
    isWritingStream,
    streamStatusLabel,
    versionOptions,
    activePartnerMessages,
    activePartnerInput,
    isPartnerTyping,
    thinkingLabel,
    formatChapterHeading,
    formatNovelWordCount,
    getChapterDisplayStatus,
    countNovelChars,
    stopStreamTimer,
    handleSelectChapter,
    handleAddChapter,
    handleDeleteChapter,
    handleTitleInput,
    handleContentInput,
    handleAiWriteChapter,
    handleAiRewriteChapter,
    handleFinalizeChapter,
    handleRewriteScript,
    handleRestoreHistoryVersion,
    handleUpdateCueField,
    handleSendPartnerMessage,
    handleClearPartnerChat,
    handleOpenBookDrawer,
    handleSaveNotesDrawer,
    handleExportNovel,
    handleExportPlan,
    handleBackToDetail,
    handleRetrySave,
  };
};
