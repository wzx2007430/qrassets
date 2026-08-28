<template>
  <main class="admin-shell">
    <aside class="rail" :class="{ open: railOpen }">
      <RouterLink class="rail-mark" to="/admin/dashboard" title="Wxuann QR Service">
        <span class="mark-badge">QR</span>
        <span class="rail-label mark-name">QR Service</span>
      </RouterLink>
      <nav class="rail-nav">
        <RouterLink class="rail-item" to="/admin/dashboard" title="总览">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></svg>
          <span class="rail-label">总览</span>
        </RouterLink>
        <RouterLink class="rail-item" to="/admin/list" title="资产列表">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8" /><path d="M1 3h22v5H1z" /><path d="M10 12h4" /></svg>
          <span class="rail-label">资产列表</span>
        </RouterLink>
        <RouterLink class="rail-item" to="/admin/lost" title="遗失资产">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          <span v-if="pendingLostCount > 0" class="rail-badge">{{ pendingLostCount > 99 ? '99+' : pendingLostCount }}</span>
          <span class="rail-label">遗失资产</span>
        </RouterLink>
        <RouterLink class="rail-item" to="/admin/logs" title="系统日志">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3 6h.01" /><path d="M3 12h.01" /><path d="M3 18h.01" /></svg>
          <span class="rail-label">系统日志</span>
        </RouterLink>
        <RouterLink class="rail-item" to="/admin/categories" title="类别管理">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
          <span class="rail-label">类别管理</span>
        </RouterLink>
        <RouterLink class="rail-item" to="/admin/sites" title="网站管理">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
          <span class="rail-label">网站管理</span>
        </RouterLink>
      </nav>
      <div class="rail-bottom">
        <button class="rail-toggle" :class="{ open: railOpen }" :title="railOpen ? '收起侧栏' : '展开侧栏'" :aria-label="railOpen ? '收起侧栏' : '展开侧栏'" @click="railOpen = !railOpen">
          <svg v-if="railOpen" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 6 9 12 15 18" /></svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18" /></svg>
          <span class="rail-label">收起</span>
        </button>
        <button class="rail-item" aria-label="切换主题" title="切换主题" @click="toggleTheme">
          <svg v-if="!isLight" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
          <span class="rail-label">切换主题</span>
        </button>
                <button class="rail-item" aria-label="退出登录" title="退出登录" @click="logout">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
          <span class="rail-label">退出登录</span>
        </button>
        <div class="rail-powered">QRService</div>
      </div>
    </aside>
    <div class="ops-main">
      <header class="ops-top">
        <div class="ops-crumb">{{ pageTitle }}<b v-if="crumbSuffix"> / {{ crumbSuffix }}</b></div>
        <form class="ops-search" role="search" @submit.prevent="goSearch">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
          <input ref="searchInput" v-model="searchText" class="ops-search-input" maxlength="100" aria-label="搜索资产 / 序列号" placeholder="搜索资产 / 序列号…" />
          <kbd>⌘K</kbd>
        </form>
        <div class="ops-live" :class="{ ok: serviceOk }">
          <span class="live-dot"></span>实时同步
        </div>
          <div class="version-badge latest">{{ APP_VERSION }}</div>
      </header>
      <section class="content">
        <slot />
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { APP_VERSION } from '../config/version'
import { useRoute, useRouter } from 'vue-router'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { pendingLostCount, setPendingLostCount } from '../lostBadge'
import { railOpen } from '../railState'
import { http } from '../api/http'
import { setManualTheme, watchThemeAttribute } from '../theme'

const router = useRouter()
const route = useRoute()
const isLight = ref(false)
let stopThemeWatch: (() => void) | undefined
const serviceOk = ref(false)
const searchText = ref('')
const searchInput = ref<HTMLInputElement | null>(null)

const pageTitles: Record<string, string> = {
  '/admin/dashboard': '总览',
  '/admin': '资产列表',
  '/admin/categories': '类别管理',
  '/admin/lost': '遗失资产',
  '/admin/logs': '系统日志',
  '/admin/sites': '网站管理'
}
const pageTitle = computed(() => pageTitles[route.path] ?? '管理后台')
const crumbSuffix = computed(() => (route.path === '/admin/dashboard' ? '实时监控' : ''))

async function refreshLostBadge() {
  try {
    const { data } = await http.get('/admin/lost-devices', { params: { page: 1, limit: 1 } })
    setPendingLostCount(Number(data.pendingCount || 0))
    serviceOk.value = true
  } catch {
    // 忽略加载失败，保持徽标现状
  }
}

function toggleTheme() {
  setManualTheme(!isLight.value)
}

function goSearch() {
  const q = searchText.value.trim()
  router.push({ path: '/admin', query: q ? { q } : {} })
}

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
  }
}

onMounted(() => {
  stopThemeWatch = watchThemeAttribute((light) => {
    isLight.value = light
  })
  refreshLostBadge()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  stopThemeWatch?.()
  window.removeEventListener('keydown', onKeydown)
})

function logout() {
  localStorage.removeItem('qr_token')
  router.replace('/admin/login')
}

router.afterEach(() => {
  refreshLostBadge()
  if (route.path === '/admin' && typeof route.query.q === 'string') {
    searchText.value = route.query.q
  }
})
</script>

<style scoped>
.rail {
  width: 62px;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 16px 0 12px;
  border-right: 1px solid var(--hairline);
  background: var(--surface-1);
  transition: width 180ms var(--ease-out);
}
.rail.open {
  width: 208px;
}

.rail-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-bottom: 14px;
  text-decoration: none;
}
.mark-badge {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: linear-gradient(135deg, var(--primary), var(--live));
  color: #06121c;
  font-weight: 800;
  font-size: 13px;
  letter-spacing: 0.2px;
  box-shadow: 0 4px 14px rgba(56, 189, 248, 0.28);
}
.mark-name {
  display: none;
  font-size: 13px;
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
}
.rail.open .mark-name {
  display: inline;
}
.rail.open .rail-mark {
  width: 100%;
  justify-content: flex-start;
  padding: 0 16px;
}

.rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0 10px;
}
.rail.open .rail-nav {
  align-items: stretch;
}

.rail-item {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: var(--ink-tertiary);
  cursor: pointer;
  transition: background 150ms var(--ease-out), color 150ms var(--ease-out);
}
.rail.open .rail-item {
  width: 100%;
  justify-content: flex-start;
  padding: 0 12px;
}
.rail-item:hover { background: var(--surface-2); color: var(--ink-subtle); }
.rail-item.router-link-active { background: var(--primary-soft); color: var(--primary); }
.rail-item:focus-visible { outline: none; box-shadow: var(--focus-ring); }

.rail-label {
  display: none;
  font-size: 13px;
  color: var(--ink-subtle);
  white-space: nowrap;
}
.rail.open .rail-label {
  display: inline;
}
.rail.open .rail-item.router-link-active .rail-label,
.rail.open .rail-item:hover .rail-label {
  color: var(--primary);
}

.rail-toggle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  color: var(--ink-tertiary);
  cursor: pointer;
  transition: background 150ms var(--ease-out), color 150ms var(--ease-out);
}
.rail.open .rail-toggle {
  width: 100%;
  justify-content: flex-start;
  padding: 0 12px;
}
.rail-toggle:hover {
  background: var(--surface-2);
  color: var(--ink);
}
.rail-toggle:focus-visible {
  outline: none;
  box-shadow: var(--focus-ring);
}

.rail-badge {
  position: absolute;
  top: 5px;
  right: 4px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 8px;
  background: var(--danger);
  color: #fff;
  font-size: 9.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: badge-in 220ms var(--ease-out);
}
.rail.open .rail-badge {
  right: 10px;
}

.rail-bottom {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.rail.open .rail-bottom {
  align-items: stretch;
  padding: 0 10px;
}
.rail.open .rail-bottom .rail-item {
  width: 100%;
  justify-content: flex-start;
  padding: 0 12px;
}

.rail-powered {
  font-size: 9px;
  letter-spacing: 0.4px;
  color: var(--ink-tertiary);
  margin-top: 2px;
  user-select: none;
}

  .version-badge {
    font-size: 10px;
    font-weight: 700;
    color: #22c55e;
    background: rgba(34, 197, 94, 0.12);
    border: 1px solid rgba(34, 197, 94, 0.45);
    padding: 2px 9px;
    border-radius: 9px;
    letter-spacing: 0.4px;
    user-select: none;
    white-space: nowrap;
    font-family: var(--font-mono);
    margin-left: auto;
  }

  .version-badge.latest {
    color: #22c55e;
    background: rgba(34, 197, 94, 0.12);
    border-color: rgba(34, 197, 94, 0.45);
  }

  .version-badge.outdated {
    color: #eab308;
    background: rgba(234, 179, 8, 0.12);
    border-color: rgba(234, 179, 8, 0.45);
  }

.ops-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
}

.ops-top {
  flex: none;
  height: 54px;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 24px;
  border-bottom: 1px solid var(--hairline);
  background: var(--surface-1);
  background: color-mix(in srgb, var(--surface-1) 82%, transparent);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
}

.ops-crumb {
  font-size: 12.5px;
  color: var(--ink-tertiary);
  white-space: nowrap;
}
.ops-crumb b { color: var(--ink); font-weight: 600; }

.ops-search {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  max-width: 440px;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--hairline);
  border-radius: 9px;
  background: var(--surface-2);
  color: var(--ink-tertiary);
  transition: border-color 150ms var(--ease-out), box-shadow 150ms var(--ease-out);
}
.ops-search:hover { border-color: var(--hairline-strong); }
.ops-search:focus-within {
  border-color: var(--primary-focus);
  box-shadow: var(--focus-ring);
}
.ops-search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-size: 12.5px;
  outline: none;
}
.ops-search-input::placeholder { color: var(--ink-tertiary); }
.ops-search-input:focus,
.ops-search-input:focus-visible {
  outline: none;
  box-shadow: none;
}
.ops-search kbd {
  font-family: var(--font-mono);
  font-size: 10.5px;
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--hairline-strong);
  background: var(--surface-1);
  color: var(--ink-subtle);
}

.ops-live {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--ink-subtle);
  white-space: nowrap;
}
.ops-live .live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--warning);
}
.ops-live.ok .live-dot {
  background: var(--success);
  animation: live-pulse 2.4s var(--ease-in-out) infinite;
}
.ops-live:not(.ok) .live-dot { animation: none; }

@keyframes live-pulse {
  0%, 100% { opacity: 0.45; }
  50% { opacity: 1; }
}
@keyframes badge-in {
  from { opacity: 0; transform: scale(0.7); }
  to { opacity: 1; transform: scale(1); }
}

@media (max-width: 720px) {
  .ops-top { padding: 0 14px; gap: 12px; }
  .ops-search { max-width: 200px; }
  .ops-search kbd { display: none; }
}
</style>
