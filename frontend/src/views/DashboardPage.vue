<template>
  <AdminShell>
    <div class="content-inner dash-root">
      <div class="page-header">
        <div>
          <h2>总览</h2>
          <p class="subtitle">资产整体情况一览</p>
        </div>
        <button class="btn btn-ghost" @click="load">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
          刷新
        </button>
      </div>

      <div class="stat-grid">
        <div class="stat-card total">
          <div class="stat-top">
            <span class="stat-label">资产总数</span>
            <span class="stat-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8" /><path d="M1 3h22v5H1z" /><path d="M10 12h4" /></svg>
            </span>
          </div>
          <span class="stat-value">{{ stats.total }}</span>
        </div>
        <div class="stat-card ok">
          <div class="stat-top">
            <span class="stat-label">已登记</span>
            <span class="stat-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
            </span>
          </div>
          <span class="stat-value">{{ stats.registered }}</span>
          <span class="stat-sub">正常状态</span>
        </div>
        <div class="stat-card lost">
          <div class="stat-top">
            <span class="stat-label">丢失</span>
            <span class="stat-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
            </span>
          </div>
          <span class="stat-value">{{ stats.lost }}</span>
          <span class="stat-sub">需关注</span>
        </div>
      </div>

      <div class="dash-grid">
        <section class="panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>
            </span>
            各类别资产
          </h3>
          <ul v-if="stats.byType.length" class="bar-list">
            <li v-for="item in stats.byType" :key="item.name">
              <span class="bar-name" :title="item.name">{{ item.name }}</span>
              <span class="bar-track"><span class="bar-fill" :style="{ width: barWidth(item.count) }"></span></span>
              <span class="bar-count">{{ item.count }}</span>
            </li>
          </ul>
          <p v-else class="panel-empty">暂无类别</p>
        </section>

        <section class="panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
            </span>
            标签类别分布
          </h3>
          <div v-if="stats.byCategory.length" class="letter-grid">
            <div v-for="item in stats.byCategory" :key="item.name" class="letter-item">
              <span class="letter mono">{{ item.name }}</span>
              <span class="letter-count">{{ item.count }}</span>
            </div>
          </div>
          <p v-else class="panel-empty">暂无数据</p>
        </section>

        <section class="panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>
            </span>
            月度登记趋势
          </h3>
          <div v-if="stats.byMonth.length" class="month-chart">
            <div v-for="m in stats.byMonth" :key="m.month" class="month-col">
              <span class="month-count">{{ m.count }}</span>
              <span class="month-bar" :style="{ height: monthHeight(m.count) }"></span>
              <span class="month-label mono">{{ m.month.slice(2) }}</span>
            </div>
          </div>
          <p v-else class="panel-empty">暂无数据</p>
        </section>
      </div>

      <section class="panel recent-panel">
        <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
            </span>
            最近登记
          </h3>
        <div v-if="stats.recent.length" ref="recentWrap" class="recent-wrap">
        <table class="recent-table">
          <thead>
            <tr>
              <th>SN</th>
              <th>TAG</th>
              <th>类别</th>
              <th>TIME</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in visibleRecent" :key="r.ID">
              <td class="mono">{{ r.SN }}</td>
              <td class="mono">{{ r.TAG || '—' }}</td>
              <td>{{ r.TYPE || '—' }}</td>
              <td class="mono">{{ r.TIME || '—' }}</td>
              <td>
                <span class="status" :class="r.STATUS === 0 ? 'lost' : 'registered'">
                  <span class="dot"></span>{{ r.STATUS === 0 ? '丢失' : '已登记' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
        <p v-else class="panel-empty">暂无资产</p>
      </section>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { http } from '../api/http'
import AdminShell from '../components/AdminShell.vue'

interface Stats {
  total: number
  registered: number
  lost: number
  byType: { name: string; count: number }[]
  byCategory: { name: string; count: number }[]
  byMonth: { month: string; count: number }[]
  recent: { ID: number; SN: string; TAG: string; TYPE: string; TIME: string; STATUS: number }[]
}

const stats = ref<Stats>({ total: 0, registered: 0, lost: 0, byType: [], byCategory: [], byMonth: [], recent: [] })
const maxType = ref(1)
const maxMonth = ref(1)
const recentWrap = ref<HTMLElement | null>(null)
const recentLimit = ref(5)
let resizeTimer: number | undefined

const visibleRecent = computed(() => stats.value.recent.slice(0, recentLimit.value))

function fitRecent() {
  const wrap = recentWrap.value
  const row = wrap?.querySelector('tbody tr')
  if (!wrap || !row) return
  const header = wrap.querySelector('thead')
  const headerH = header ? header.getBoundingClientRect().height : 0
  const rowH = row.getBoundingClientRect().height
  const avail = wrap.clientHeight - headerH
  if (rowH <= 0 || avail <= 0) return
  recentLimit.value = Math.max(1, Math.min(stats.value.recent.length, Math.floor((avail - 4) / rowH)))
}

async function load() {
  const { data } = await http.get('/admin/stats')
  stats.value = data
  maxType.value = Math.max(1, ...(data.byType || []).map((x: { count: number }) => x.count))
  maxMonth.value = Math.max(1, ...(data.byMonth || []).map((x: { count: number }) => x.count))
  await nextTick()
  await new Promise((r) => setTimeout(r, 30))
  fitRecent()
}

function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    if (stats.value.recent.length) {
      nextTick().then(fitRecent)
    }
  }, 120)
}

onMounted(() => {
  load()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  clearTimeout(resizeTimer)
})

function barWidth(count: number) {
  return `${Math.max(4, Math.round((count / maxType.value) * 100))}%`
}

function monthHeight(count: number) {
  return `${Math.max(3, Math.round((count / maxMonth.value) * 60))}px`
}

</script>

<style scoped>
.stat-grid {
  flex: none;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 18px 20px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
}
.stat-top { display: flex; align-items: center; justify-content: space-between; }
.stat-label { font-size: 13px; color: var(--ink-subtle); letter-spacing: 0.3px; }
.stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: var(--primary-soft);
  color: var(--primary-hover);
}
.stat-card.ok .stat-icon { background: var(--success-bg); color: var(--success-text); }
.stat-card.lost .stat-icon { background: var(--danger-soft); color: var(--danger-text); }
.stat-value { font-size: 34px; font-weight: 650; letter-spacing: -1px; line-height: 1.1; }
.stat-sub { font-size: 12px; color: var(--ink-tertiary); }
.stat-card.ok .stat-value { color: var(--success-text); }
.stat-card.lost .stat-value { color: var(--danger-text); }

.dash-grid {
  flex: none;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}

.dash-root { overflow: hidden; }

.panel {
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  padding: 18px 20px;
}
.panel h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.2px;
  margin-bottom: 14px;
}
.panel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary-hover);
}
.panel-empty { font-size: 13px; color: var(--ink-tertiary); text-align: center; padding: 18px 0; }

.bar-list { list-style: none; display: flex; flex-direction: column; gap: 10px; }
.bar-list li { display: flex; align-items: center; gap: 10px; }
.bar-name { flex: 0 0 92px; font-size: 13px; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bar-track { flex: 1; height: 8px; border-radius: var(--radius-pill); background: var(--surface-3); overflow: hidden; }
.bar-fill { display: block; height: 100%; border-radius: var(--radius-pill); background: var(--primary); transition: width 300ms ease; }
.bar-count { flex: none; min-width: 28px; text-align: right; font-size: 13px; font-family: var(--font-mono); color: var(--ink-subtle); }

.letter-grid { display: flex; flex-wrap: wrap; gap: 8px; }
.letter-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  transition: background var(--transition), border-color var(--transition), transform var(--transition);
}
.letter-item:hover {
  background: var(--primary-soft);
  border-color: var(--primary-focus);
  transform: translateY(-1px);
}
.letter-item:hover .letter-count { color: var(--primary-hover); }
.letter { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; border-radius: 5px; background: var(--primary-soft); color: var(--primary-hover); font-weight: 600; font-size: 13px; }
.letter-count { font-size: 13px; color: var(--ink-muted); font-family: var(--font-mono); }

.month-chart { display: flex; align-items: flex-end; gap: 10px; height: 120px; }
.month-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; min-width: 0; transition: transform var(--transition); }
.month-col:hover { transform: translateY(-2px); }
.month-col:hover .month-count { color: var(--primary-hover); }
.month-bar { transition: height 300ms ease, filter var(--transition), background var(--transition); }
.month-col:hover .month-bar { filter: brightness(1.25); background: linear-gradient(180deg, var(--primary-hover), var(--primary-focus)); }
.month-count { font-size: 11px; color: var(--ink-tertiary); font-family: var(--font-mono); }
.month-bar { width: 60%; max-width: 26px; border-radius: 4px 4px 0 0; background: linear-gradient(180deg, var(--primary), var(--primary-focus)); }
.month-label { font-size: 11px; color: var(--ink-tertiary); }

.recent-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.recent-panel h3 { flex: none; }
.recent-wrap { flex: 1; min-height: 0; overflow: auto; }
.recent-table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
.recent-table th {
  text-align: left;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: var(--ink-subtle);
  border-bottom: 1px solid var(--hairline-strong);
}
.recent-table td { padding: 8px 12px; border-bottom: 1px solid var(--hairline); color: var(--ink-muted); }
.recent-table tr:last-child td { border-bottom: none; }

.status { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.status .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.status.registered { color: var(--success-text); }
.status.registered .dot { background: var(--success); }
.status.lost { color: var(--danger-text); }
.status.lost .dot { background: var(--danger); }

@media (max-width: 1080px) {
  .dash-root { overflow: auto; }
  .recent-panel { flex: none; }
  .dash-grid { grid-template-columns: 1fr; }
  .stat-grid { grid-template-columns: 1fr; }
}
</style>