import { expect, it } from '@rstest/core';
import { createRenderer, h } from 'vue';

import BasePoster from '@/components/base/base-poster/index.vue';

it('同一个封面节点在方形和横版间切换，移除比例后恢复方形', () => {
  // 记录 Vue 写入的样式，直接验证同一个节点的更新，无需加载图片或模拟网络。
  const renderer = createRenderer<Record<string, unknown>, Record<string, unknown>>({
    createElement: () => ({}),
    createComment: () => ({}),
    createText: () => ({}),
    insert: (child, parent) => {
      parent.child = child;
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
