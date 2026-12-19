import type { RouteRecordRaw } from 'vue-router';

/**
 * 有声剧工坊路由：列表、两步建剧向导、剧目详情与单集导演台
 */
export const dramaRoutes: RouteRecordRaw[] = [
  {
    path: 'dramas',
    name: 'dramas',
    component: () => import('@/views/drama-hub/index.vue'),
    meta: {
      title: '有声剧',
    },
  },
  {
    path: 'dramas/create',
    name: 'drama-create',
    component: () => import('@/views/drama-create/index.vue'),
    meta: {
      title: '新建有声剧',
      sidebar: 'dramas',
    },
  },
  {
    path: 'drama/:dramaId',
    name: 'drama-detail',
    component: () => import('@/views/drama-detail/index.vue'),
    meta: {
      title: '有声剧详情',
      sidebar: 'dramas',
    },
  },
  {
    path: 'drama/:dramaId/episode/:episodeId',
    name: 'episode',
    component: () => import('@/views/drama-workbench/index.vue'),
    meta: {
      title: '有声剧导演台',
      sidebar: 'dramas',
    },
  },
];
