import { expect, it } from '@rstest/core';
import { createRenderer, h } from 'vue';

import BasePoster from '@/components/base/base-poster/index.vue';
import { COVER_PRESETS } from '@/utils';

const createMockRenderer = () =>
  createRenderer<Record<string, unknown>, Record<string, unknown>>({
    createElement: (tag) => ({ tag, children: [] as Record<string, unknown>[] }),
    createComment: () => ({ tag: '#comment' }),
    createText: () => ({ tag: '#text' }),
    insert: (child, parent) => {
      parent.child = child;
      if (Array.isArray(parent.children)) parent.children.push(child);
    },
    patchProp: (node, key, _, value) => {
      node[key] = value;
    },
    remove: () => undefined,
    setText: () => undefined,
    setElementText: () => undefined,
    parentNode: () => null,
    nextSibling: () => null,
  });

it('同一个封面节点在方形和横版间切换，移除比例后恢复方形', () => {
  // 记录 Vue 写入的样式，直接验证同一个节点的更新，无需加载图片或模拟网络。
  const renderer = createMockRenderer();
  const container: Record<string, unknown> = {};
  renderer.render(h(BasePoster), container);
  const poster = container.child;
  expect(poster).toMatchObject({ style: { aspectRatio: '1 / 1' } });

  for (const [input, expected] of [
    ['16 / 9', '16 / 9'],
    ['4:3', '4/3'],
    [1.5, '1.5'],
    [undefined, '1 / 1'],
  ] as const) {
    renderer.render(h(BasePoster, { aspectRatio: input }), container);
    expect(container.child).toBe(poster);
    expect(poster).toMatchObject({ style: { aspectRatio: expected } });
  }
  renderer.render(null, container);
});

it('未传入 src 与 fallback 时从内置水彩头像中随机兜底', () => {
  const renderer = createMockRenderer();
  const container: Record<string, unknown> = {};
  renderer.render(h(BasePoster), container);
  const poster = container.child as { children: Array<{ tag?: string; src?: string }> };
  const img = poster.children.find((node) => node.tag === 'img');
  const presetSrcs = COVER_PRESETS.map((item) => item.src);
  expect(presetSrcs).toContain(img?.src);
  renderer.render(null, container);
});
