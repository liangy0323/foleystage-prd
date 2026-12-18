import { pluginSass } from '@rsbuild/plugin-sass';
import { pluginVue } from '@rsbuild/plugin-vue';
import { resolve } from 'node:path';
import AutoImport from 'unplugin-auto-import/rspack';
import Components from 'unplugin-vue-components/rspack';

import type { RsbuildConfig } from '@rsbuild/core';

/**
 * 生成 FoleyStage PRD 原型仓共用的 Rsbuild 构建配置。
 *
 * 生产态使用相对路径 './'，可直接部署至 GitHub Pages 子路径或任意静态托管服务。
 */
export const getBaseConfig = (mode: RendererEnvMode): RsbuildConfig => {
  const isDev = mode === 'development';
  const assetPrefix = isDev ? '/' : './';
  const contentSecurityPolicy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    isDev
      ? "connect-src 'self' ws://127.0.0.1:* http://127.0.0.1:* ws://localhost:* http://localhost:*"
      : "connect-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  return {
    source: {
      entry: {
        index: resolve(process.cwd(), './src/index.ts'),
      },
    },
    output: {
      assetPrefix,
      sourceMap: {
        js: isDev ? 'cheap-module-source-map' : false,
      },
      distPath: {
        root: resolve(process.cwd(), './dist'),
        css: 'css',
        cssAsync: 'css',
        js: 'js',
        jsAsync: 'js',
        font: 'font',
        image: 'images',
      },
      filenameHash: !isDev,
      filename: {
        css: isDev ? '[name].css' : '[name]-[contenthash:8].css',
        js: isDev ? '[name].js' : '[name]-[contenthash:8].js',
        image: '[hash][ext][query]',
        font: '[name][ext]',
      },
    },
    resolve: {
      extensions: ['.vue', '.ts', '.js', '.mjs'],
      alias: {
        '@': resolve(process.cwd(), './src'),
      },
    },
    plugins: [pluginVue(), pluginSass()],
    tools: {
      rspack: {
        module: {
          rules: [{ test: /\.frag$/, resourceQuery: /^\?raw$/, type: 'asset/source' }],
        },
        plugins: [
          AutoImport({
            imports: ['vue', 'pinia', 'vue-router', { 'vue-router': ['createRouter', 'createWebHashHistory'] }],
            exclude: [/[/\\]node_modules[/\\]/, /[/\\]\.git[/\\]/, /[/\\]src[/\\]engine[/\\]/],
            dts: resolve(process.cwd(), './auto-imports.d.ts'),
            dtsMode: 'overwrite',
          }),
          Components({
            globs: ['src/components/base/base-*/index.vue'],
            types: [],
            syncMode: 'overwrite',
            dts: resolve(process.cwd(), './components.d.ts'),
          }),
        ],
      },
    },
    html: {
      template: resolve(process.cwd(), './index.html'),
      title: 'FoleyStage · 幕声原型工坊',
      favicon: resolve(process.cwd(), './public/favicon.svg'),
      meta: {
        'Content-Security-Policy': {
          'http-equiv': 'Content-Security-Policy',
          content: contentSecurityPolicy,
        },
      },
    },
  };
};
