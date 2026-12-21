import { describe, expect, it } from '@rstest/core';
import { createPinia, setActivePinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';

import {
  buildChapterScriptFromProse,
  buildCreationRecordSummary,
  buildNovelBookMarkdown,
  buildOpeningTryPack,
  buildRealignOutlineDiff,
  countNovelChars,
  detectChapterOutlineDrift,
  evaluateBookDimensions,
  formatChapterHeading,
  formatNovelExportText,
  formatNovelPlanExportText,
  formatNovelWordCount,
  getChapterDisplayStatus,
  renderDramaSafeWorldBible,
  runNovelChapterLint,
  stripChapterIndexPrefix,
} from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type { NovelCharacter } from '@/types';
import { useDramaCreate } from '@/views/drama-create/composables/use-drama-create';
import { useNovelCreate } from '@/views/novel-create/composables/use-novel-create';

describe('小说本地确定性质量引擎、大纲偏离检测与导出', () => {
  const sampleCharacters: NovelCharacter[] = [
    { id: 'c1', name: '姐姐', color: '#2dd4bf', persona: '冷静', relations: '' },
    { id: 'c2', name: '老周', color: '#f59e0b', persona: '贪利', relations: '' },
    { id: 'c3', name: '差役', color: '#60a5fa', persona: '多疑', relations: '' },
    { id: 'c4', name: '船夫', color: '#a78bfa', persona: '急躁', relations: '' },
  ];

  it('准确检出高频 AI 套话、心理总结句与「为耳朵写作」听觉硬规则', () => {
    const longQuote = `“${'这一段连绵不绝的背景设定介绍一直讲个不停且没有任何停顿与打断动作'.repeat(5)}”`;
    const sample = [
      '屋里空气仿佛凝固，姐姐内心十分紧张，她心里明白今晚怕是走不脱了。',
      '姐姐开口道：“老周别急。”老周回道：“差役来了。”差役喊道：“船夫停船。”船夫骂道：“都别动。”',
      `老周叹道：${longQuote}`,
    ].join('\n');

    const report = runNovelChapterLint(sample, sampleCharacters, ['两文铜钱数两遍', '薄棺木板空响']);
    expect(report.wordCount).toBe(countNovelChars(sample));
    expect(report.clichePerThousand).toBeGreaterThan(0);
    expect(report.issues.some((item) => item.category === 'cliche')).toBe(true);
    expect(report.issues.some((item) => item.category === 'narration')).toBe(true);
    expect(report.issues.some((item) => item.id === 'audio-speakers-limit')).toBe(true);
    expect(report.issues.some((item) => item.title.includes('信息倾倒'))).toBe(true);
    expect(report.uniqueDetailsTotal).toBe(2);
    expect(report.uniqueDetailsUsed).toBe(0);
  });

  it('正确解耦纯章名与动态序号，并在包含声景与独有素材时不误报', () => {
    expect(stripChapterIndexPrefix('第 3 章 · 洛阳旧账')).toBe('洛阳旧账');
    expect(formatChapterHeading(2, '第 5 章 · 错名销册')).toBe('第 2 章 · 错名销册');

    const cleanText =
      '江风撞在木棚上呜呜直响，我把两文铜钱搁在桌沿，老周把铜钱数两遍收进抽屉。\n薄棺木板传来一声沉闷空响，“别敲了。”我盯着差役的手。';
    const report = runNovelChapterLint(cleanText, sampleCharacters, ['铜钱数两遍', '薄棺木板']);
    expect(report.clichePerThousand).toBe(0);
    expect(report.hasSoundCue).toBe(true);
    expect(report.uniqueDetailsUsed).toBe(2);
    expect(report.dialogueRatio).toBeGreaterThan(0);
    expect(formatNovelWordCount(12500)).toBe('1.3 万字');
  });

  it('拼装可读 book.md 与防剧透转剧档案，导出正文默认跳过未写空章且不做法律商用承诺', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const novel = store.novels[1];
    if (!novel) throw new Error('缺少示例原创小说《渡口两文钱》');

    const md = buildNovelBookMarkdown({
      title: '渡口两文钱',
      genre: '古风悬疑',
      pov: 'first',
      premise: '薄棺藏活人过江',
      cost: '再不能回乡认祖',
      endingAnchor: '弟弟随船离岸，账簿多出两文钱',
      uniqueDetails: ['老周总要把铜钱数两遍'],
      characters: sampleCharacters.slice(0, 2),
    });
    expect(md).toContain('# 《渡口两文钱》故事档案（book.md）');
    expect(md).toContain('主角代价：再不能回乡认祖');
    expect(md).toContain('暂定结局：弟弟随船离岸');

    const safeDramaBible = renderDramaSafeWorldBible(novel);
    expect(safeDramaBible).not.toContain('暂定结局');
    expect(safeDramaBible).not.toContain(novel.endingAnchor ?? '___');
    expect(safeDramaBible).not.toContain('寒江无名');

    const summary = buildCreationRecordSummary(novel);
    expect(summary).toContain('本地 AI 辅助原创');
    expect(summary).toContain('不构成法律意义上的权属证明或商业授权担保');
    expect(summary).not.toContain('可商用');

    // 《渡口两文钱》有 1 章正文 + 5 章纯规划空章：普通导出默认跳过未写空章，大纲导出保留全 6 章规划。
    const exportedMd = formatNovelExportText(novel, 'md', true);
    const exportedTxt = formatNovelExportText(novel, 'txt', true);
    expect(exportedMd).toContain('第 1 章 · 两枚铜钱');
    expect(exportedMd).not.toContain('第 2 章 · 错名销册');
    expect(exportedTxt).not.toContain('本章暂未动笔');

    const exportedPlan = formatNovelPlanExportText(novel);
    expect(exportedPlan).toContain('第 6 章 · 寒江无名');
  });

  it('精准检测正文偏离原章纲并仅对未写空章产出可应用的重整大纲 diff', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const ferry = store.novels.find((item) => item.id === 'novel-ferry-two-coins');
    if (!ferry || !ferry.chapters[0]) throw new Error('缺少《渡口两文钱》示例');

    // 模拟作者在第 1 章选了「十一」分支，老周掏出失踪孩童名册，但第 1 章章纲仍停在假丧事计划。
    store.updateNovelChapter(ferry.id, ferry.chapters[0].id, {
      content:
        '渡口收钱，活人两文，死人免钱。\n老周问：“里头那个，多大了？”\n“十一。”\n老周从桌底抽出一本卷边的失踪孩童名册，手指停在“十一岁”那一栏：“你指一个名姓出来，我就放船。”',
    });

    const drift = detectChapterOutlineDrift(ferry.chapters[0]);
    expect(drift).not.toBeNull();
    expect(drift?.suggestedTurn).toContain('失踪孩童名册');

    const diffs = buildRealignOutlineDiff(ferry);
    expect(diffs.length).toBeGreaterThanOrEqual(2);
    expect(diffs[0]?.chapterIndex).toBe(2);
    expect(diffs[0]?.canApply).toBe(true);
    expect(diffs[0]?.nextTitle).toBe('指认亡名');

    // 给第 3 章写入一段正文，验证 applyOutlineRealign 绝对不会静默覆盖已有正文的章节。
    const ch3 = ferry.chapters[2];
    if (!ch3) throw new Error('缺少第 3 章');
    const prevCh3Turn = ch3.sceneCard?.turn ?? '';
    store.updateNovelChapter(ferry.id, ch3.id, { content: '江雾里隐约传来船桨划水声。' });
    const applied = store.applyOutlineRealign(
      ferry.id,
      diffs.map((item) => ({ chapterId: item.chapterId, title: item.nextTitle, sceneCard: item.nextSceneCard }))
    );
    expect(applied).toBe(1);
    expect(ferry.chapters[1]?.title).toBe('指认亡名');
    expect(ferry.chapters[2]?.sceneCard?.turn).toBe(prevCh3Turn);
  });

  it('第 1 章空态破冰试写包同时产出普通开场与倒叙冷开场预览', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const ferry = store.novels[1];
    if (!ferry) throw new Error('缺少示例小说');
    const pack = buildOpeningTryPack(ferry);
    expect(pack.openingScene).toContain('活人两文');
    expect(pack.coldOpenCombinedScene).toContain(pack.coldOpenExcerpt);
    expect(pack.choices).toHaveLength(3);
  });
});

describe('原创小说大纲真源、调序、定稿去重与建剧联动', () => {
  it('支持纯章名调序、改纲标 stale 不覆写正文、定稿事实更新去重与删除不影响已有剧目快照', () => {
    setActivePinia(createPinia());
    const store = useAppStore();

    const created = store.createNovel({
      title: '深夜修钟人',
      genre: '都市奇谈',
      pov: 'third_limited',
      premise: '一只总在凌晨三点停摆的座钟，指针倒走时会响起失踪房客的脚步声',
      cost: '必须抹去自己留在房东账簿上的唯一住址记录',
      endingAnchor: '修钟人发现真正失踪的是三年前的自己',
      uniqueDetails: ['铜齿轮上卡着半截旧公交票'],
      coldOpenEnabled: true,
      worldBible: '',
      chapters: [
        {
          id: 'ch-clock-1',
          title: '第 1 章 · 三点零七分',
          content: '挂钟咔哒停住，门廊里传来湿鞋踩过水泥地的脚步声。',
          sceneCard: {
            goal: '修好三点停摆的旧座钟',
            obstacle: '机芯里卡着一张不该出现的旧车票',
            turn: '门外脚步声与座钟倒走节奏完全重合',
            exitHook: '车票背面的名字竟然是修钟人自己',
          },
        },
        {
          id: 'ch-clock-2',
          title: '旧车票',
          content: '',
          sceneCard: {
            goal: '核对旧车票上的乘车日期',
            obstacle: '车站档案室已停用',
            turn: '守门人说这趟夜班车三年前已停开',
            exitHook: '窗外再次响起同一段报站声',
          },
        },
      ],
    });

    expect(created.workspaceDir).toContain('\\novels\\');
    expect(created.chapters[0]?.title).toBe('三点零七分');
    expect(created.chapters[0]?.id).toBe('ch-clock-1');

    // 上下调序：整条章节记录移动且序号顺排，纯章名不被前缀污染。
    expect(store.moveNovelChapter(created.id, 'ch-clock-2', 'up')).toBe(true);
    expect(created.chapters[0]?.id).toBe('ch-clock-2');
    expect(created.chapters[0]?.index).toBe(1);
    expect(created.chapters[1]?.id).toBe('ch-clock-1');
    expect(created.chapters[1]?.index).toBe(2);
    expect(formatChapterHeading(created.chapters[1]!.index, created.chapters[1]!.title)).toBe('第 2 章 · 三点零七分');

    // 修改已有正文章节的大纲：正文逐字不动并自动标 outlineStale。
    const originalBody = created.chapters[1]!.content;
    store.updateNovelChapterOutline(created.id, 'ch-clock-1', {
      sceneCard: {
        goal: '拆开座钟机芯查明停摆原因',
        obstacle: '齿轮卡死且停电',
        turn: '发现机芯刻着自己的出生日期',
        exitHook: '门外脚步停在了门缝前',
      },
    });
    expect(created.chapters[1]?.content).toBe(originalBody);
    expect(created.chapters[1]?.outlineStale).toBe(true);
    store.clearChapterOutlineStale(created.id, 'ch-clock-1');
    expect(created.chapters[1]?.outlineStale).toBe(false);

    // 同一章连续两次定稿，confirmedFacts 只更新原条、不重复追加，且落入「已定事实」而非末尾。
    store.finalizeNovelChapter(created.id, 'ch-clock-1', {
      summary: '座钟在凌晨三点停摆并响起门廊湿鞋声',
      excerpt: '挂钟咔哒停住，门廊里传来湿鞋踩过水泥地的脚步声。',
      knowledgeNote: '仅修钟人听见',
    });
    store.finalizeNovelChapter(created.id, 'ch-clock-1', {
      summary: '座钟三点停摆，修钟人听见门外湿鞋脚步声',
      excerpt: '挂钟咔哒停住，门廊里传来湿鞋踩过水泥地的脚步声。',
      knowledgeNote: '仅修钟人知情',
    });
    expect(created.confirmedFacts).toHaveLength(1);
    expect(created.confirmedFacts?.[0]?.summary).toContain('修钟人听见门外湿鞋脚步声');
    expect(getChapterDisplayStatus(created.chapters[1]!).code).toBe('final');

    // 修改已定稿正文后，展示态切换为「定稿后有修改」。
    store.updateNovelChapter(
      created.id,
      'ch-clock-1',
      { content: `${originalBody}\n他抬手按住摆锤，窗玻璃上却映出另一张脸。` },
      { source: 'ai_rewrite', summary: '划词改写测试', saveVersion: true }
    );
    expect(getChapterDisplayStatus(created.chapters[1]!).code).toBe('final-edited');

    const v1 = created.chapters[1]?.versions?.find((item) => item.revision === 1);
    if (!v1) throw new Error('缺少 v1 版本快照');
    expect(store.restoreChapterVersion(created.id, 'ch-clock-1', v1.id)).toBe(true);
    expect(created.chapters[1]?.content).toBe(originalBody);

    const linkedDrama = store.createDramaWithCast({
      title: created.title,
      author: '本地原创',
      linkedNovelId: created.id,
      enableWebResearch: false,
      worldBible: renderDramaSafeWorldBible(created),
      characters: [],
    });
    expect(store.getDramasLinkedToNovel(created.id)).toHaveLength(1);

    expect(store.deleteNovelChapter(created.id, 'ch-clock-2')).toBe(true);
    expect(created.chapters).toHaveLength(1);
    expect(created.chapters[0]?.index).toBe(1);
    expect(store.deleteNovelChapter(created.id, 'ch-clock-1')).toBe(false);

    store.deleteNovel(created.id);
    expect(store.getNovelById(created.id)).toBeUndefined();
    expect(store.getDramaById(linkedDrama.id)).toBeDefined();
  });

  it('通过 /dramas/create?novelId=... 跳转建剧时自动预选小说、生成防剧透档案并继承小说已绑角色音色', async () => {
    const pinia = createPinia();
    const store = useAppStore(pinia);
    const targetNovel = store.novels[1];
    if (!targetNovel) throw new Error('缺少第二本示例原创小说');

    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/dramas/create', name: 'drama-create', component: { template: '<div />' } }],
    });
    await router.push({ name: 'drama-create', query: { novelId: targetNovel.id } });
    await router.isReady();

    const app = createSSRApp({
      setup() {
        const draft = useDramaCreate();
        expect(draft.linkedNovelId.value).toBe(targetNovel.id);
        expect(draft.title.value).toBe(targetNovel.title);
        draft.handleNextStep();
        expect(draft.worldBible.value).not.toContain(targetNovel.endingAnchor ?? '___');
        // 《渡口两文钱》的「姐姐（我）」在小说阶段已绑定设计音色 voice-design-sister，建剧自动继承。
        const sisterCast = draft.characters.value.find((c) => c.name.includes('姐姐'));
        expect(sisterCast?.voiceId).toBe('voice-design-sister');
        return () => null;
      },
    });
    app.use(pinia);
    app.use(router);
    await renderToString(app);
  });

  it('PRD 2.0 三阶段开书支持 10 维度 book.md 共创、原生联网文风检索、软校验与可选角色音色跳过', async () => {
    const pinia = createPinia();
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/novels/create', name: 'novel-create', component: { template: '<div />' } },
        { path: '/novels/:novelId', name: 'novel-detail', component: { template: '<div />' } },
      ],
    });
    await router.push({ name: 'novel-create' });
    await router.isReady();

    let draftApi: ReturnType<typeof useNovelCreate> | undefined;
    const app = createSSRApp({
      setup() {
        draftApi = useNovelCreate();
        return () => null;
      },
    });
    app.use(pinia);
    app.use(router);
    await renderToString(app);

    if (!draftApi) throw new Error('未能初始化 useNovelCreate');
    expect(draftApi.step.value).toBe(1);
    draftApi.handleApplySample(draftApi.samples[0]!);
    draftApi.handleStartIdeation();
    expect(draftApi.step.value).toBe(2);
    expect(draftApi.previewTab.value).toBe('preview');
    expect(draftApi.ideationRound.value).toBe(1);
    expect(draftApi.readyDimensionCount.value).toBe(10);

    // 验证原文编辑与 book.md 结构化字段同步
    draftApi.bookMarkdown.value = draftApi.bookMarkdown.value.replace('《渡口两文钱》', '《雨夜渡口》');
    expect(draftApi.draftTitle.value).toBe('雨夜渡口');

    // 清空书名与暗线，验证下一步自动生成暂定书名并弹出两层软校验（不阻断放行）
    draftApi.draftTitle.value = '';
    draftApi.draftSubplot.value = '';
    const checks = evaluateBookDimensions({
      theme: draftApi.draftTheme.value,
      premise: draftApi.draftPremise.value,
      subplot: '',
      pov: draftApi.pov.value,
      endingAnchor: draftApi.draftEnding.value,
      characters: draftApi.draftCharacters.value,
      chapters: draftApi.draftChapters.value,
      threads: draftApi.draftThreads.value,
      styleGuide: draftApi.draftStyleGuide.value,
      uniqueDetails: draftApi.draftUniqueDetails.value,
    });
    expect(checks.find((item) => item.key === 'subplot')?.status).toBe('missing');

    draftApi.handleProceedFromOutline();
    expect(draftApi.draftTitle.value).toContain('暂定');
    expect(draftApi.isCheckDialogOpen.value).toBe(true);
    draftApi.handleSkipChecksAndContinue();
    expect(draftApi.step.value).toBe(3);

    // 跳过阶段 3 直接建书后进入小说详情页
    await draftApi.finalizeNovelAndEnterDetail(true);
    expect(router.currentRoute.value.name).toBe('novel-detail');
  });

  it('单集定稿自动生成符合 MiniMax Speech 2.8 规范的剧本，且改剧本绝不反向修改原文', () => {
    setActivePinia(createPinia());
    const store = useAppStore();
    const novel = store.novels[0];
    if (!novel) throw new Error('缺少示例小说《雨夜刀声》');
    const draftChapter = novel.chapters[2];
    if (!draftChapter) throw new Error('缺少第 3 章草稿');

    const originalProse = draftChapter.content;
    expect(getChapterDisplayStatus({ content: '', status: 'draft' }).label).toBe('未开始');
    expect(getChapterDisplayStatus(draftChapter).code).toBe('draft');

    store.finalizeNovelChapter(novel.id, draftChapter.id);
    expect(draftChapter.status).toBe('final');
    expect(draftChapter.script?.cues.length).toBeGreaterThan(0);

    const generated = buildChapterScriptFromProse(draftChapter, novel);
    expect(generated.cues.every((cue) => cue.emotion !== ('whisper' as string))).toBe(true);

    // 单独修改剧本，验证原文一字未动
    const editedScript = {
      ...draftChapter.script!,
      cues: draftChapter.script!.cues.map((cue, idx) => (idx === 0 ? { ...cue, sfxCue: '远处闷雷轻滚' } : cue)),
    };
    store.updateChapterScript(novel.id, draftChapter.id, editedScript);
    expect(draftChapter.script?.cues[0]?.sfxCue).toBe('远处闷雷轻滚');
    expect(draftChapter.content).toBe(originalProse);
  });
});
