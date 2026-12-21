import type { RouteRecordRaw } from 'vue-router';

/**
 * 素材工坊路由：全本地音效（11 大类）与背景音乐（12 情绪）统一管理与试听
 */
export const assetRoutes: RouteRecordRaw[] = [
  {
    path: 'assets',
    name: 'assets',
    component: () => import('@/views/asset-library/index.vue'),
    meta: {
      title: '素材',
      sidebar: 'assets',
    },
  },
];
