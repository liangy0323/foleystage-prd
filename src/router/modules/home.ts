import type { RouteRecordRaw } from 'vue-router';

/**
 * 工作台首页，作为默认入口展示三大创作入口、最近创作与工作室概况
 */
export const homeRoute: RouteRecordRaw = {
  path: '',
  name: 'home',
  component: () => import('@/views/drama-list/index.vue'),
  meta: {
    title: '工作台',
  },
};
