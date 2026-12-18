import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from '@rstest/core';
import { compile } from 'sass';

const files = readdirSync('src', { recursive: true, encoding: 'utf8' });
const sources = files
  .filter((file) => /\.(vue|ts|scss)$/.test(file))
  .map((file) => ({
    file,
    text: readFileSync(join('src', file), 'utf8'),
  }));

describe('工作台主题与组件边界', () => {
  it('深浅色均使用幕声青，焦点与最强一级足迹跟随主题', () => {
    const { css } = compile('src/assets/styles/modules/theme.scss');
    const rules = css.split('}');
    const dark = rules.find((rule) => rule.includes(':root'));
    const light = rules.find((rule) => rule.includes('data-theme='));
    expect(dark).toContain('--color-primary: #2dd4bf');
    expect(light).toContain('--color-primary: #0d8a7e');
    expect(dark).toContain('--focus-ring-color: var(--color-primary)');
    expect(dark).toContain('--heatmap-4: var(--color-primary)');
  });

  it('组件样式按长度拆分，颜色集中在主题且没有样式穿透', () => {
    for (const { file, text } of sources) {
      if (file.endsWith('.ts') || file.endsWith('theme.scss')) continue;
      const inline = text.match(/<style\b[^>]*>([\s\S]*?)<\/style>/)?.[1].trim() ?? '';
      const css = file.endsWith('.scss') ? text : inline;
      expect(inline.split('\n').length, file).toBeLessThanOrEqual(50);
      expect(css, file).not.toMatch(/:deep\b|::v-deep|\/deep\/|>>>/);
      expect(css, file).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i);
    }
  });

  it('每个内置图像都有引用，包括按作品分配的头像', () => {
    const code = sources.map(({ text }) => text).join('\n');
    const images = files.filter((file) => /\.(svg|png|jpe?g|webp|avif|gif)$/i.test(file));
    const unused = images.filter((file) => !code.includes(file.replaceAll('\\', '/')));
    expect(unused).toEqual([]);
  });
});
