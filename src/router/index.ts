import type { RouteRecordRaw } from 'vue-router';

import { assetRoutes } from './modules/assets';
import { dramaRoutes } from './modules/drama';
import { homeRoute } from './modules/home';
import { novelRoutes } from './modules/novel';
import { voiceCloneRoutes } from './modules/voice-clone';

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
     * 子页可指定要高亮的侧栏入口，默认使用当前路由名
     */
    sidebar?: 'home' | 'dramas' | 'voice-clone' | 'novels' | 'assets';
  }
}

/**
 * 根布局内聚合各页面与工坊的路由记录，未知地址回到创作平台
 */
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/index.vue'),
    children: [
      homeRoute,
      ...dramaRoutes,
      ...voiceCloneRoutes,
      ...novelRoutes,
      ...assetRoutes,
      { path: ':pathMatch(.*)*', redirect: { name: 'home' } },
    ],
  },
];

/**
 * 使用 Hash 路由，确保生产静态产物部署到 GitHub Pages 任意子路径时刷新零 404
 */
export const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

const appTitle = document.title;
router.afterEach((to, _from, failure) => {
  if (failure) return;
  const title = to.meta.title;
  document.title = typeof title === 'string' ? `${title} · ${appTitle}` : appTitle;
});
