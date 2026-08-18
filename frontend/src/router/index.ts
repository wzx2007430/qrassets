import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'lookup', component: () => import('../views/PublicLookup.vue') },
    { path: '/admin/login', name: 'login', component: () => import('../views/LoginPage.vue') },
    { path: '/admin/dashboard', name: 'dashboard', component: () => import('../views/DashboardPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin', name: 'assets', component: () => import('../views/AssetListPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/categories', name: 'categories', component: () => import('../views/CategoryPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/lost', name: 'lost', component: () => import('../views/LostAssetsPage.vue'), meta: { requiresAuth: true } },
    { path: '/admin/sites', name: 'sites', component: () => import('../views/UrlManagePage.vue'), meta: { requiresAuth: true } }
  ]
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !localStorage.getItem('qr_token')) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
})

export default router
