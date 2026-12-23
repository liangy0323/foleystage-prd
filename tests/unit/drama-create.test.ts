import { expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAppStore } from '@/stores';
import { COVER_PRESETS, projectAvatar, rolePortraits } from '@/utils';
import { newRole, prepareCast, sampleBook } from '@/engine/production';
import { draftNarrator, narratorAudition } from '@/engine/role-suggestions';
import { buildWorkbenchStateFromChapterScript } from '@/views/drama-workbench/mock-episode-script';
import { useDramaCreate } from '@/views/drama-create/composables/use-drama-create';

it('空剧创建即有独立旁白，跨作品只共用头像，补充角色和制作单集沿用原旁白', () => {
  const store = useAppStore(createPinia());
  const input = { title: '月光', author: '', enableWebResearch: false, worldBible: '', characters: [] };
  const first = store.createDramaWithCast(input);
  const second = store.createDramaWithCast(input);
  expect(first.episodes).toHaveLength(0);
  expect(first.characters).toHaveLength(1);
  const narrator = first.characters[0]!;
  const other = second.characters[0]!;
  expect(narrator).toMatchObject({ roleType: 'narrator', name: '旁白', voiceId: '' });
  expect(narrator.id).not.toBe(other.id);
  const portrait = rolePortraits(first.characters).get(narrator.id);
  expect(portrait).toBeTruthy();
  expect(rolePortraits([{ ...other, avatar: 'custom.webp' }]).get(other.id)).toBe(portrait);
  store.updateDramaCharacters(first.id, [newRole('林夏'), { ...narrator, voiceId: 'voice-narrator-deep' }]);
  store.updateDramaCharacters(first.id, [newRole('林夏')]);
  const cast = store.getDramaById(first.id)!.characters;
  expect(cast[0]).toMatchObject({ id: narrator.id, voiceId: 'voice-narrator-deep' });
  expect(other.voiceId).toBe('');
  const lines = prepareCast('旁白：天黑了。\n风停了。', cast);
  expect(lines.map((line) => line.roleId)).toEqual([narrator.id, narrator.id]);
  expect(cast).toHaveLength(2);
});

it('整本建剧沿用初稿中已选声的旁白，重复提取和同名别称不会抢走旁白台词', () => {
  const store = useAppStore(createPinia());
  const narrator = { ...newRole('旁白', 'narrator'), voiceId: 'voice-narrator-deep' };
  const work = store.createDramaWithCast({
    title: '回声',
    author: '',
    enableWebResearch: false,
    worldBible: '',
    characters: [newRole('周远'), narrator, newRole('旁白', 'narrator')],
  });
  expect(work.characters.map((role) => role.name)).toEqual(['旁白', '周远']);
  expect(work.characters[0]).toMatchObject({ id: narrator.id, voiceId: narrator.voiceId });
  work.characters[1]!.aliases = '旁白';
  expect(prepareCast('旁白：又有人来了。', work.characters)[0]?.roleId).toBe(narrator.id);
});

it('旁白称呼和风格随本剧保存，改名后仍能识别原署名，试镜只读旁白台词', () => {
  const store = useAppStore(createPinia());
  const excerpts = sampleBook.split('\n\n');
  const narrator = draftNarrator(excerpts);
  expect(narrator.persona).toContain('旧宅');
  expect(narratorAudition(narrator, excerpts)).toBe('夜里十一点，停了七年的钟，忽然走了。');
  const edited = draftNarrator(excerpts, narrator);
  edited.name = '茶馆先生';
  edited.persona = '话赶话地说，包袱到嘴边先停一拍。';
  expect(narrator.persona).not.toBe(edited.persona);
  const input = { title: '一壶茶', author: '', enableWebResearch: false, worldBible: '' };
  const a = store.createDramaWithCast({ ...input, characters: [edited] });
  const b = store.createDramaWithCast({ ...input, characters: [] });
  const saved = a.characters[0]!;
  expect(draftNarrator(excerpts, saved)).toMatchObject({ name: edited.name, persona: edited.persona });
  expect(b.characters[0]).toMatchObject({ name: '旁白', persona: '', voiceId: '' });
  const lines = prepareCast(
    '林夏：不对吧，您刚才不是还说谁也没有来过的吗？\n旁白（轻声）：【音效：开门】这天茶馆里进来了一个人，偏偏他又没带钱。\n茶馆先生：好戏开场。',
    a.characters
  );
  expect(lines.slice(1).map((line) => line.roleId)).toEqual([saved.id, saved.id]);
  expect(narratorAudition(saved, [lines])).toBe('这天茶馆里进来了一个人，偏偏他又没带钱。');
  expect(lines.slice(1).map((line) => line.delivery)).toEqual(['轻声', '']);
});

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
