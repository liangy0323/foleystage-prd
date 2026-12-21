import { expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAppStore } from '@/stores';
import { COVER_PRESETS, projectAvatar } from '@/utils';
import { buildWorkbenchStateFromChapterScript } from '@/views/drama-workbench/mock-episode-script';
import { useDramaCreate } from '@/views/drama-create/composables/use-drama-create';

it('手选封面跨步骤保留，恢复默认后跟随关联小说', async () => {
  const pinia = createPinia();
  // 《渡口两文钱》仅部分角色已绑音色，进入第二步补配音色
  const novel = useAppStore(pinia).novels[1]!;
  const app = createSSRApp({
    setup() {
      const draft = useDramaCreate();
      expect(draft.createSource.value).toBe('novel');
      expect(draft.coverPreviewUrl.value).toBe(COVER_PRESETS[0].src);
      draft.linkedNovelId.value = novel.id;
      draft.handleNovelChange(novel.id);
      expect(draft.canSkipStepTwo.value).toBe(false);
      expect(draft.coverPreviewUrl.value).toBe(projectAvatar(novel.id));
      novel.coverUrl = 'novel.webp';
      expect(draft.coverPreviewUrl.value).toBe(novel.coverUrl);

      const preset = COVER_PRESETS[3].src;
      draft.handleSelectPreset(preset);
      draft.handleNextStep();
      expect(draft.step.value).toBe(2);
      draft.handlePreviousStep();
      expect(draft.coverPreviewUrl.value).toBe(preset);
      draft.linkedNovelId.value = null;
      expect(draft.coverPreviewUrl.value).toBe(preset);
      draft.linkedNovelId.value = novel.id;
      draft.handleClearCover();
      expect(draft.coverPreviewUrl.value).toBe(novel.coverUrl);
      expect(draft.canResetCover.value).toBe(false);
      return () => null;
    },
  });
  app.use(pinia);
  app.use(createRouter({ history: createMemoryHistory(), routes: [] }));
  await renderToString(app);
});

it('新建有声剧支持双 Tab 分流：原创小说角色音色齐备时一步直建进入空详情页', async () => {
  const pinia = createPinia();
  const store = useAppStore(pinia);
  const readyNovel = store.novels[0]!; // 《雨夜刀声》4/4 角色均已绑定可用音色
  const beforeDramaCount = store.dramas.length;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/drama/create', name: 'drama-create', component: { template: '<div />' } },
      { path: '/drama/:dramaId', name: 'drama-detail', component: { template: '<div />' } },
    ],
  });
  await router.push({ name: 'drama-create' });
  await router.isReady();

  let draftApi: ReturnType<typeof useDramaCreate> | undefined;
  const app = createSSRApp({
    setup() {
      draftApi = useDramaCreate();
      return () => null;
    },
  });
  app.use(pinia);
  app.use(router);
  await renderToString(app);

  if (!draftApi) throw new Error('未能初始化 useDramaCreate');
  expect(draftApi.createSource.value).toBe('novel');
  draftApi.linkedNovelId.value = readyNovel.id;
  draftApi.handleNovelChange(readyNovel.id);
  expect(draftApi.canSkipStepTwo.value).toBe(true);

  draftApi.handleNextStep();
  await Promise.resolve();
  expect(store.dramas.length).toBe(beforeDramaCount + 1);
  const createdDrama = store.dramas[0]!;
  expect(createdDrama.linkedNovelId).toBe(readyNovel.id);
  expect(createdDrama.episodes.length).toBe(0);
  expect(createdDrama.characters.every((c) => Boolean(c.voiceId))).toBe(true);

  // 原创小说已定稿章节剧本可直接继承为已拆本的导演台画本
  const finalizedChapter = readyNovel.chapters.find((ch) => ch.status === 'final' && ch.script);
  expect(finalizedChapter?.script).toBeTruthy();
  const ep = store.createEpisode(createdDrama.id, {
    title: '第 1 集 · 破庙夜雨',
    sourceText: finalizedChapter!.content,
    sourceChapterId: finalizedChapter!.id,
  });
  expect(ep).toBeTruthy();
  const wb = buildWorkbenchStateFromChapterScript(ep!, finalizedChapter!.script!, createdDrama.characters);
  expect(wb.isParsed).toBe(true);
  expect(wb.lines.length).toBe(finalizedChapter!.script!.cues.length);
});

it('建剧与详情保存保留 Markdown 原文，导演档案和作品简介相互独立', () => {
  const store = useAppStore(createPinia());
  const input = {
    title: '雾港来信',
    author: '',
    enableWebResearch: false,
    worldBible: '# 雾港来信\n\n一封**迟到**的信。\n',
    characters: [],
  };
  const drama = store.createDramaWithCast(input);
  expect(store.getDramaById(drama.id)?.worldBible).toBe(input.worldBible);
  expect(drama.description).toBe('');
  store.updateDramaInfo(drama.id, { author: '林川', description: '港口往事' });
  const next = '# 雾港来信\n\n> 新的旁白。\n';
  store.updateDramaBible(drama.id, next);
  expect(store.getDramaById(drama.id)?.worldBible).toBe(next);
  expect(store.getDramaById(drama.id)?.description).toBe('港口往事');
  expect(store.getDramaById(drama.id)?.author).toBe('林川');

  const other = useAppStore(createPinia());
  const custom = other.createDramaWithCast({ ...input, description: '独立简介' });
  other.updateDramaBible(custom.id, next);
  expect(other.getDramaById(custom.id)?.description).toBe('独立简介');
});
