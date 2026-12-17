import { defineConfig, mergeRsbuildConfig, type RsbuildConfig } from '@rsbuild/core';

import { getBaseConfig } from './rsbuild.base.config';

/**
 * 纯 Web 原型开发配置，默认端口 4177（与主仓 FoleyStage 的 3177 错开 1000，支持双仓并行对照）。
 */
export default defineConfig(() => {
  const port = Number(process.env.PORT ?? '4177');
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const devConfig: RsbuildConfig = {
    server: {
      port,
      strictPort: false,
      compress: false,
      open: false,
    },
    dev: {
      hmr: true,
      progressBar: true,
      lazyCompilation: false,
    },
  };

  return mergeRsbuildConfig(getBaseConfig('development'), devConfig);
});
