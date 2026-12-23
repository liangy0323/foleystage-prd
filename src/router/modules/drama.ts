import type { RouteRecordRaw } from 'vue-router';

/**
 * 两个创作入口共享作品、单集与导演台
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
    beforeEnter: ({ query }) => query.from === 'import' || { name: 'dramas' },
    component: () => import('@/views/work-create/index.vue'),
    meta: {
      title: '新建有声剧',
      sidebar: 'dramas',
    },
  },
  {
    path: 'drama/:dramaId/new',
    name: 'episode-create',
    component: () => import('@/views/work-create/index.vue'),
    meta: { title: '添加单集', sidebar: 'dramas' },
  },
  {
    path: 'drama/:dramaId',
    name: 'drama-detail',
    component: () => import('@/views/work-space/index.vue'),
    meta: {
      title: '作品空间',
      sidebar: 'dramas',
    },
  },
  {
    path: 'drama/:dramaId/episode/:episodeId',
    name: 'episode',
    component: () => import('@/views/episode-studio/index.vue'),
    meta: {
      title: '有声剧导演台',
      sidebar: 'dramas',
    },
  },
];
