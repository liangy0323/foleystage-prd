import { expect, it } from '@rstest/core';
import { getMarkdownSummary } from '@/utils';
import { MdPreview } from 'md-editor-v3';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import '@/components/business/markdown-drawer/options';

const preview = (modelValue: string) =>
  renderToString(
    h(MdPreview, {
      id: 'archive-test',
      modelValue,
      noMermaid: true,
      noEcharts: true,
      noKatex: true,
      noHighlight: true,
    })
  );

it('插件预览渲染多级标题、加粗、引用和表格', async () => {
  const html = await preview('# 松间\n\n## 角色\n\n- **旁白**\n\n> 清冷\n\n|角色|声线|\n|---|---|\n|林澈|沉静|');
  expect(html).toMatch(/<h1\b[^>]*>松间<\/h1>/);
  expect(html).toMatch(/<h2\b[^>]*>角色<\/h2>/);
  expect(html).toContain('<strong>旁白</strong>');
  expect(html).toContain('<blockquote');
  expect(html).toContain('<table');
});

it('转换 Markdown 时原始 HTML 作为文本，远程图片只显示替代文字', async () => {
  const html = await preview('<span>示例</span>\n\n![封面](https://example.org/cover.png)');
  expect(html).toContain('&lt;span&gt;示例&lt;/span&gt;');
  expect(html).toContain('封面');
  expect(html).not.toContain('<img');
});

it('摘要跳过标题和检索信息并去掉行内标记', () => {
  expect(getMarkdownSummary('# 原文\n\n- 作者\n\n## 立意\n一封**迟到**的[信](https://example.org/)')).toBe(
    '一封迟到的信'
  );
  expect(getMarkdownSummary('# 手写档案')).toBe('');
});
