import { describe, expect, it } from '@rstest/core';
import { computed } from 'vue';
import { useLibraryPages } from '@/composables';
import { createPinia } from 'pinia';
import { makeSfxPreview } from '@/engine/sfx-preview';
import { checkEpisode } from '@/engine/episode-production';
import { BGM_MOODS, SFX_CATEGORIES, useAppStore, useAssetsStore } from '@/stores';
import {
  applyScriptPreviewAiInstruction,
  EXTERNAL_SCRIPT_SAMPLE_TEXT,
  parseSourceTextToWorkbenchState,
} from '@/views/drama-workbench/mock-episode-script';

describe('素材工坊与外部剧本两步预览流', () => {
  it('内置素材库完整覆盖 11 大类音效与 12 类情绪背景音乐，支持导入与按来源移出', async () => {
    const pinia = createPinia();
    const assetsStore = useAssetsStore(pinia);

    // 11 大类音效与 12 情绪背景音乐均有开箱基础包覆盖
    for (const category of SFX_CATEGORIES) {
      expect(assetsStore.sfxItems.some((item) => item.category === category)).toBe(true);
    }
    for (const mood of BGM_MOODS) {
      expect(assetsStore.bgmItems.some((item) => item.mood === mood)).toBe(true);
    }

    // 移出基础包目录时保留其余条目
    const builtinSfx = assetsStore.sfxItems.find((item) => item.source === 'builtin')!;
    await assetsStore.removeAssets('sfx', [builtinSfx.id]);
    expect(assetsStore.sfxItems).not.toContain(builtinSfx);

    // 本地导入后立即可被剧本匹配，并支持更新和删除
    const importedSfx = await assetsStore.importSfxAsset({
      name: '瓷碗 · 落地摔碎',
      category: '日常',
      keywords: ['瓷碗摔碎', '摔碗'],
      loop: false,
      durationSec: 1.9,
      fileName: '瓷碗摔碎.wav',
    });
    expect(importedSfx.source).toBe('local');
    expect(assetsStore.matchSfxAsset('瓷碗摔碎')?.id).toBe(importedSfx.id);
    await assetsStore.removeAssets('sfx', [importedSfx.id]);
    expect(assetsStore.matchSfxAsset('瓷碗摔碎')).toBeUndefined();
  });

  it('独立音效保留生成描述与来源，三个本地演示预设均有可播放的 PCM 数据', async () => {
    const store = useAssetsStore(createPinia());
    for (const kind of ['door', 'rain', 'steps'] as const) {
      const file = makeSfxPreview(kind, 2);
      const buffer = await file.arrayBuffer();
      expect(new TextDecoder().decode(buffer.slice(0, 4))).toBe('RIFF');
      expect(new DataView(buffer).getUint32(40, true)).toBe(22050 * 2 * 2);
      expect(new Int16Array(buffer, 44).some((value) => value !== 0)).toBe(true);
    }
    const item = await store.importSfxAsset({
      name: '木门轻敲两下',
      category: '门窗',
      loop: false,
      keywords: [],
      prompt: '间隔半秒',
      durationSec: 2,
      fileName: '敲门.wav',
    });
    expect(store.sfxItems[0]).toMatchObject({ id: item.id, source: 'qwen', prompt: '间隔半秒', durationSec: 2 });
    await store.removeAssets('sfx', [item.id]);
    expect(store.sfxItems.some((x) => x.id === item.id)).toBe(false);
  });

  it('全选只勾选已加载的素材，删除保留其他来源和其余页', async () => {
    const store = useAssetsStore(createPinia());
    const bgmCount = store.bgmItems.length;
    for (let i = 0; i < 83; i++) {
      await store.importSfxAsset({
        name: '音效' + i,
        keywords: [],
        category: '天气',
        loop: false,
        fileName: i + '.wav',
      });
    }
    const pages = useLibraryPages(
      computed(() => store.sfxItems),
      50
    );
    const first = pages.rows.value.map((item) => item.id);
    expect(first).toHaveLength(50);
    pages.toggleAll();
    pages.loadMore();
    expect(pages.rows.value).toHaveLength(100);
    expect(pages.allSelected.value).toBe(false);
    expect(pages.selected.value.map((item) => item.id)).toEqual(first);
    const remaining = store.sfxItems.slice(50);
    await expect(store.removeAssets('bgm', first)).rejects.toThrow();
    await store.removeAssets('sfx', first);
    expect(store.sfxItems).toEqual(remaining);
    expect(store.bgmItems).toHaveLength(bgmCount);
    pages.resetPage();
    expect(pages.selectedIds.value.size).toBe(0);
    pages.loadMore();
    expect(pages.hasMore.value).toBe(false);
  });

  it('外部剧本先拆解出含待补素材的预览草案，支持底部 AI 微调并在本地导入补齐后消除阻塞', async () => {
    const pinia = createPinia();
    const appStore = useAppStore(pinia);
    const assetsStore = useAssetsStore(pinia);
    const drama = appStore.dramas[0]!;

    const draftEpisode = {
      id: 'ep-preview-test',
      dramaId: drama.id,
      index: 9,
      title: '第 9 集 · 三更旧账',
      sourceText: EXTERNAL_SCRIPT_SAMPLE_TEXT,
      stage: 'draft' as const,
      status: 'draft' as const,
      lineCount: 0,
      flaggedCount: 0,
      durationText: '00:00',
      estimatedCost: '¥0.00',
      updatedAt: '刚刚',
    };

    const preview = parseSourceTextToWorkbenchState(draftEpisode, drama.characters);
    expect(preview.lines.length).toBeGreaterThanOrEqual(4);

    // 示例文本包含“瓷碗”摔碎，初始状态未命中本地素材库，应被标出缺失
    const bowlPin = preview.lines.flatMap((line) => line.sfxPins).find((pin) => pin.name === '瓷碗摔碎');
    expect(bowlPin).toBeDefined();
    expect(assetsStore.matchSfxAsset(bowlPin!.name, bowlPin!.assetId)).toBeUndefined();

    // 通过底部 AI 对话微调气口与背景音乐
    const gapBefore = preview.lines[0]!.gapSec;
    const aiRes = applyScriptPreviewAiInstruction(
      preview,
      drama.characters,
      '把对话气口整体收紧 20%，并把第 1 段背景音乐换成悬疑',
      assetsStore.sfxItems,
      assetsStore.bgmItems
    );
    expect(aiRes.changedCount).toBeGreaterThanOrEqual(2);
    expect(preview.lines[0]!.gapSec).toBeLessThan(gapBefore);
    expect(preview.bgmSegments[0]!.mood).toBe('悬疑');

    // 本地导入缺失音效并绑定回该落点后，checkEpisode 不再报「音效素材缺失」
    const imported = await assetsStore.importSfxAsset({
      name: '瓷碗摔碎',
      category: '日常',
      keywords: ['瓷碗摔碎'],
      loop: false,
      durationSec: 1.8,
      fileName: '瓷碗摔碎.ogg',
    });
    bowlPin!.assetId = imported.id;

    const issues = checkEpisode(preview, drama.characters, assetsStore.sfxItems);
    expect(issues.some((issue) => issue.label === '音效素材缺失')).toBe(false);
  });
});
