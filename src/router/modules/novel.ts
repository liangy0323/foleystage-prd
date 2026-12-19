import type { RouteRecordRaw } from 'vue-router';

/**
 * 小说创作工坊路由：本地原创小说列表、两步开书向导与沉浸三栏写作台
 */
export const novelRoutes: RouteRecordRaw[] = [
  {
    path: 'novels',
    name: 'novels',
    component: () => import('@/views/novel-list/index.vue'),
    meta: {
      title: '小说创作',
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
    name: 'novel-editor',
    component: () => import('@/views/novel-editor/index.vue'),
    meta: {
      title: '小说写作台',
      sidebar: 'novels',
    },
  },
];
