import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from '@rstest/core';
import { compile, compileString } from 'sass';

const files = readdirSync('src', { recursive: true, encoding: 'utf8' });
const sources = files
  .filter((file) => /\.(vue|ts|scss)$/.test(file))
  .map((file) => ({
    file,
    text: readFileSync(join('src', file), 'utf8'),
  }));

const inlineStyle = (text: string): string => text.match(/<style\b[^>]*>([\s\S]*?)<\/style>/)?.[1].trim() ?? '';

describe('工作台主题与组件边界', () => {
  it('原型只使用深色主题，焦点和最高一级创作足迹使用幕声青', () => {
    const { css } = compile('src/assets/styles/modules/theme.scss');
    expect(css).toContain('color-scheme: dark;');
    expect(css).not.toMatch(/data-theme|prefers-color-scheme|color-scheme:\s*[^;]*light/);
    expect(css).toContain('--color-primary: #2dd4bf');
    expect(css).toContain('--focus-ring-color: var(--color-primary)');
    expect(css).toContain('--heatmap-4: var(--color-primary)');
    expect(css).toContain('--font-size-xs: 12px');
    expect(css).toContain('--font-size-sm: 12px');
  });

  it('组件样式按长度拆分，颜色集中在主题且没有样式穿透', () => {
    for (const { file, text } of sources) {
      if (file.endsWith('.ts') || file.endsWith('theme.scss')) continue;
      const inline = inlineStyle(text);
      const css = file.endsWith('.scss') ? text : inline;
      expect(inline.split('\n').length, file).toBeLessThanOrEqual(50);
      expect(css, file).not.toMatch(/:deep\b|::v-deep|\/deep\/|>>>/);
      expect(css, file).not.toMatch(/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i);
    }
  });

  it('相邻样式块之间空一行，元素和修饰符在所属块内声明', () => {
    for (const { file, text } of sources) {
      if (file.endsWith('.ts')) continue;
      const scss = file.endsWith('.scss') ? text : inlineStyle(text);
      const lines = scss.split(/\r?\n/);
      const missingGaps = lines.flatMap((line, index) => {
        const previous = lines[index - 1]?.trimEnd() ?? '';
        if (!/[;}]$/.test(previous)) return [];
        // 逗号分隔的一组选择器只在第一行前留白。
        return /^\s*(?:[.&]|@(?:media|container|supports)\b)/.test(line) ? [index + 1] : [];
      });
      expect(missingGaps, file).toEqual([]);
      expect(scss, file).not.toMatch(/^\.[\w-]+(?:__|--)[\w-]+\s*\{/m);
    }
  });

  it('编译后的类名带模块前缀，最多包含一级元素和一级修饰符', () => {
    const bem = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
    for (const { file, text } of sources) {
      if (file.endsWith('.ts')) continue;
      const { css } = file.endsWith('.scss') ? compile(join('src', file)) : compileString(inlineStyle(text));
      const invalid = new Set<string>();
      // 只读取选择器，避免把声明中的小数、资源路径和注释当作类名。
      const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?<=^|[{}])([^{}]+)(?=\{)/g);
      for (const [, selector] of selectors) {
        for (const [, name] of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) {
          if (!bem.test(name)) invalid.add(name);
        }
      }
      expect([...invalid], file).toEqual([]);
    }
  });

  it('每个内置图像都有引用，包括按作品分配的头像', () => {
    const code = sources.map(({ text }) => text).join('\n');
    const images = files.filter((file) => /\.(svg|png|jpe?g|webp|avif|gif)$/i.test(file));
    const unused = images.filter((file) => !code.includes(file.replaceAll('\\', '/')));
    expect(unused).toEqual([]);
  });
});
