import { expect, it } from '@rstest/core';
import { createPinia } from 'pinia';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAppStore } from '@/stores';
import { COVER_PRESETS, projectAvatar } from '@/utils';
import { useDramaCreate } from '@/views/drama-create/composables/use-drama-create';

it('手选封面跨步骤保留，恢复默认后跟随关联小说', async () => {
  const pinia = createPinia();
  const novel = useAppStore(pinia).novels[0];
  const app = createSSRApp({
    setup() {
      const draft = useDramaCreate();
      expect(draft.coverPreviewUrl.value).toBe(COVER_PRESETS[0].src);
      draft.linkedNovelId.value = novel.id;
      draft.handleNovelChange(novel.id);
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
