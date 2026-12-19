import type { RouteRecordRaw } from 'vue-router';

/**
 * 音色克隆工坊路由：个人音色列表与两步采集克隆向导
 */
export const voiceCloneRoutes: RouteRecordRaw[] = [
  {
    path: 'voice-clone',
    name: 'voice-clone',
    component: () => import('@/views/voice-clone/index.vue'),
    meta: {
      title: '音色克隆',
    },
  },
  {
    path: 'voice-clone/create',
    name: 'voice-clone-create',
    component: () => import('@/views/voice-clone-create/index.vue'),
    meta: {
      title: '新建音色克隆',
      sidebar: 'voice-clone',
    },
  },
];
