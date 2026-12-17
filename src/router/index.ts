import { createRouter, createWebHashHistory } from 'vue-router';

import { studioRoutes } from './modules/studio';

/**
 * 使用 Hash 路由，确保生产静态产物部署到 GitHub Pages 任意子路径时刷新零 404。
 */
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/index.vue'),
      children: studioRoutes,
    },
  ],
});

const appTitle = document.title;
router.afterEach((to, _from, failure) => {
  if (failure) return;
  const title = to.meta.title;
  document.title = typeof title === 'string' ? `${title} · ${appTitle}` : appTitle;
});
