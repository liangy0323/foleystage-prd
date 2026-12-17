/// <reference types="@rsbuild/core/types" />

/**
 * 构建环境模式
 */
type RendererEnvMode = 'development' | 'production';

/**
 * Vue 单文件组件模块声明
 */
declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<object, object, unknown>;
  export default component;
}
