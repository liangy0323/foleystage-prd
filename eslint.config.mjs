/**
 * ESLint Flat Config — FoleyStage PRD Studio
 *
 * 与主仓 FoleyStage/apps/renderer 保持同轨约束，确保高保真原型组件可直接平移至主仓。
 */
import { existsSync, readFileSync } from 'node:fs';
import js from '@eslint/js';
import ts from 'typescript-eslint';
import pluginVue from 'eslint-plugin-vue';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';

const autoImportsUrl = new URL('./auto-imports.d.ts', import.meta.url);
const autoImportDeclarations = existsSync(autoImportsUrl) ? readFileSync(autoImportsUrl, 'utf8') : '';
const importedSymbols = [...autoImportDeclarations.matchAll(/const (\w+): typeof import\('([^']+)'\)\./g)];
const autoImportGlobals = Object.fromEntries(importedSymbols.map(([, symbol]) => [symbol, 'readonly']));
const autoImportPaths = ['vue', 'pinia', 'vue-router']
  .map((name) => ({
    name,
    importNames: importedSymbols.filter(([, , from]) => from === name).map(([, symbol]) => symbol),
    allowTypeImports: true,
    message: '由 Rsbuild 自动导入，类型请使用 import type。',
  }))
  .filter((item) => item.importNames.length > 0);

export default ts.config(
  {
    ignores: [
      '**/dist/**',
      '**/.rstest/**',
      '**/node_modules/**',
      '**/pnpm-lock.yaml',
      '**/auto-imports.d.ts',
      '**/components.d.ts',
    ],
  },

  js.configs.recommended,
  ...ts.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  eslintConfigPrettier,

  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'no-undef': 'off',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-restricted-syntax': ['error', { selector: 'TSEnumDeclaration', message: '使用字面量联合类型代替枚举。' }],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
        },
      ],
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/ban-ts-comment': [
        'warn',
        {
          'ts-expect-error': 'allow-with-description',
          'ts-ignore': true,
          'ts-nocheck': true,
          'ts-check': false,
        },
      ],
    },
  },

  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: ts.parser,
        extraFileExtensions: ['.vue'],
      },
      globals: autoImportGlobals,
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
      'vue/component-api-style': ['error', ['script-setup']],
      'vue/define-emits-declaration': ['error', 'type-literal'],
      'vue/component-name-in-template-casing': ['error', 'kebab-case'],
      'vue/require-default-prop': 'off',
      'vue/no-v-html': 'error',
      'vue/max-attributes-per-line': 'off',
      'vue/attributes-order': 'off',
    },
  },

  {
    files: ['src/**/*.ts'],
    ignores: ['src/engine/**'],
    languageOptions: {
      globals: autoImportGlobals,
    },
  },

  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/engine/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: autoImportPaths,
          patterns: [
            {
              regex: '^@/components/base/base-[^/]+(?:/index(?:\\.vue)?)?$',
              allowTypeImports: true,
              message: '基础组件由模板自动导入，类型请使用 import type。',
            },
          ],
        },
      ],
    },
  },

  /**
   * 架构边界守卫：纯 TS 引擎层禁止依赖 Vue / Pinia / Router / Electron
   */
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', ...Object.keys(autoImportGlobals)],
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'vue', message: '纯 TS 内核 engine/ 必须与 Vue 解耦，禁止引入 vue。' },
            { name: 'pinia', message: '纯 TS 内核 engine/ 必须与 Pinia 解耦，禁止引入 pinia。' },
            { name: 'vue-router', message: '纯 TS 内核 engine/ 必须与 vue-router 解耦。' },
            { name: 'electron', message: '纯 TS 内核禁止直接依赖 electron。' },
          ],
        },
      ],
    },
  }
);
