import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'lookup', component: () => import('../views/PublicLookup.vue') },
    { path: '/admin/login', name: 'login', component: () => import('../views/LoginPage.vue') },
    { path: '/admin/dashboard', name: 'dashboard', component: () => import('../views/DashboardPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/list', name: 'list', component: () => import('../views/AssetListPage.vue'), meta: { requiresAuth: true, title: '资产列表' } },
    { path: '/admin/categories', name: 'categories', component: () => import('../views/CategoryPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/lost', name: 'lost', component: () => import('../views/LostAssetsPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/logs', name: 'logs', component: () => import('../views/SystemLogsPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/sites', name: 'sites', component: () => import('../views/UrlManagePage.vue'), meta: { requiresAuth: true } }
  ]
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !localStorage.getItem('qr_token')) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  // 登录后默认进入 dashboard
  if (to.path === '/admin') {
    return { name: 'dashboard' }
  }
})

export default router
