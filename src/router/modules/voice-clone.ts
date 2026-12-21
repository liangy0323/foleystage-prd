import type { RouteRecordRaw } from 'vue-router';

/**
 * 音色设计工坊路由：统一三 Tab 音色管理（我的音色 / 内置声音 / 音色克隆）与采集克隆向导
 */
export const voiceCloneRoutes: RouteRecordRaw[] = [
  {
    path: 'voice-clone',
    name: 'voice-clone',
    component: () => import('@/views/voice-clone/index.vue'),
    meta: {
      title: '音色设计',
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
