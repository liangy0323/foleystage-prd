import type { RouteRecordRaw } from 'vue-router';

/**
 * 原创小说工坊路由：本地原创小说列表、三阶段开书向导、小说详情页与单集编写台
 */
export const novelRoutes: RouteRecordRaw[] = [
  {
    path: 'novels',
    name: 'novels',
    component: () => import('@/views/novel-list/index.vue'),
    meta: {
      title: '原创小说',
    },
  },
  {
    path: 'novels/create',
    name: 'novel-create',
    component: () => import('@/views/novel-create/index.vue'),
    meta: {
      title: '新建原创小说',
      sidebar: 'novels',
    },
  },
  {
    path: 'novels/:novelId',
    name: 'novel-detail',
    component: () => import('@/views/novel-detail/index.vue'),
    meta: {
      title: '小说详情',
      sidebar: 'novels',
    },
  },
  {
    path: 'novels/:novelId/write',
    name: 'novel-editor',
    component: () => import('@/views/novel-editor/index.vue'),
    meta: {
      title: '单集编写',
      sidebar: 'novels',
    },
  },
];
