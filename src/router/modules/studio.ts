import type { RouteRecordRaw } from 'vue-router';

declare module 'vue-router' {
  /**
   * 各工作区共享的页面标题与导航归属
   */
  interface RouteMeta {
    /**
     * 页面标题栏使用的默认名称
     */
    title?: string;
    /**
     * 子页可指定要高亮的侧栏入口，默认使用当前路由名。
     */
    sidebar?: 'home' | 'dramas' | 'voice-clone' | 'novels';
  }
}

/**
 * 按工坊懒加载工作台页面。子路由通过元信息指定所属导航项。
 */
export const studioRoutes: RouteRecordRaw[] = [
  {
    path: '',
    name: 'home',
    component: () => import('@/views/drama-list/index.vue'),
    meta: {
      title: '创作平台',
    },
  },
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
  {
    path: 'voice-clone',
    name: 'voice-clone',
    component: () => import('@/views/voice-clone/index.vue'),
    meta: {
      title: '音色克隆',
    },
  },
  {
    path: 'novels',
    name: 'novels',
    component: () => import('@/views/novel-list/index.vue'),
    meta: {
      title: '小说创作',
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
