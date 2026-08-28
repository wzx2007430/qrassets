<template>
  <AdminShell>
    <div class="content-inner dash-root">
      <div class="ops-head">
        <div>
          <h1>资产监控中心</h1>
          <p class="subtitle">整体状态一览 · 数据实时统计</p>
        </div>
        <div class="ops-head-actions">
          <button class="btn btn-ghost" @click="load">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>
            刷新
          </button>
        </div>
      </div>

<template v-if="loading">
        <div class="stat-grid">
          <div class="stat-card skel-card" v-for="i in 3" :key="'sk' + i">
            <div class="skel-block" style="width: 76px; height: 13px"></div>
            <div class="skel-block" style="width: 132px; height: 36px"></div>
            <div class="skel-block" style="width: 96px; height: 11px"></div>
          </div>
        </div>

        <div class="ops-grid">
          <section class="panel skel-panel">
            <div class="skel-block" style="width: 190px; height: 26px"></div>
            <div class="skel-block skel-chart"></div>
            <div class="skel-block" style="width: 210px; height: 14px"></div>
          </section>
          <section class="panel skel-panel">
            <div class="skel-block" style="width: 150px; height: 26px"></div>
            <div class="skel-feed">
              <div class="skel-feed-row" v-for="i in 5" :key="'sf' + i">
                <div class="skel-block" style="width: 26px; height: 26px; border-radius: 8px"></div>
                <div class="skel-block" style="flex: 1; height: 12px"></div>
                <div class="skel-block" style="width: 42px; height: 10px"></div>
              </div>
            </div>
          </section>
        </div>

        <div class="ops-grid">
          <section class="panel skel-panel skel-tall">
            <div class="skel-block" style="width: 130px; height: 26px"></div>
            <div class="skel-feed">
              <div class="skel-feed-row" v-for="i in 6" :key="'sl' + i">
                <div class="skel-block" style="width: 26px; height: 26px; border-radius: 8px"></div>
                <div class="skel-block" style="flex: 1; height: 12px"></div>
                <div class="skel-block" style="width: 42px; height: 10px"></div>
              </div>
            </div>
          </section>
          <section class="panel skel-panel skel-tall">
            <div class="skel-block" style="width: 150px; height: 26px"></div>
            <div class="skel-bars">
              <div class="skel-bar" v-for="i in 16" :key="'sb' + i">
                <div class="skel-block" style="width: 86px; height: 12px"></div>
                <div class="skel-block" style="flex: 1; height: 8px; border-radius: 5px"></div>
                <div class="skel-block" style="width: 34px; height: 10px"></div>
              </div>
            </div>
          </section>
        </div>

        <section class="panel ops-table skel-panel skel-table-min">
          <div class="skel-block" style="width: 170px; height: 26px"></div>
          <div class="skel-table">
            <div class="skel-tr skel-head">
              <div class="skel-block" style="height: 11px" v-for="i in 7" :key="'sh' + i"></div>
            </div>
            <div class="skel-tr" v-for="i in 8" :key="'sr' + i">
              <div class="skel-block" style="height: 10px" v-for="j in 7" :key="'sc' + j"></div>
            </div>
          </div>
        </section>
      </template>
      <template v-else>

      <div class="stat-grid">
        <div class="stat-card total">
          <div class="stat-top">
            <span class="stat-label">资产总数</span>
            <span class="stat-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8" /><path d="M1 3h22v5H1z" /><path d="M10 12h4" /></svg>
            </span>
          </div>
          <span class="stat-num">{{ displayTotal.toLocaleString() }}</span>
          <span class="stat-delta" v-if="monthNew"><b>+{{ monthNew }}</b> 最近月份登记</span>
          <span class="stat-delta" v-else>累计登记资产</span>
        </div>
        <div class="stat-card ok">
          <div class="stat-top">
            <span class="stat-label">已登记</span>
            <span class="stat-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
            </span>
          </div>
          <span class="stat-num">{{ displayRegistered.toLocaleString() }}</span>
          <span class="stat-delta">正常状态</span>
        </div>
        <div class="stat-card lost">
          <div class="stat-top">
            <span class="stat-label">遗失待处理</span>
            <span class="stat-icon">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
            </span>
          </div>
          <span class="stat-num">{{ displayLost.toLocaleString() }}</span>
          <span class="stat-delta" v-if="stats.lost">需关注 · 待办结</span>
          <span class="stat-delta" v-else>无待处理</span>
        </div>
      </div>

      <div class="ops-grid">
        <section class="panel trend-panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="4" /><polyline points="6 9 12 15 18 9" /></svg>
            </span>
            资产数量趋势
            <span class="hint">单位：台 · 近 12 个月</span>
          </h3>
          <div class="chart-wrap" ref="chartWrapEl">
            <svg v-if="trendRows.length" :key="'chart-' + trendRows[0].month" :viewBox="chartViewBox" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="ops-trend-a" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color="var(--primary)" stop-opacity="0.26" />
                  <stop offset="1" stop-color="var(--primary)" stop-opacity="0" />
                </linearGradient>
              </defs>
              <line class="chart-axis" :x1="CHART_PAD" :y1="CHART_BASE" :x2="chartWidth - CHART_PAD" :y2="CHART_BASE" />
              <path class="chart-area area-a" :d="chartArea" fill="url(#ops-trend-a)" />
              <path class="chart-line line-a" :d="chartLine" :style="{ '--dash': chartDash }" />
              <g v-for="(pt, i) in chartPoints" :key="'dot-' + i" class="chart-dot-group">
                <circle class="chart-dot-hit" :cx="pt.x" :cy="pt.y" r="11" />
                <circle class="chart-dot" :cx="pt.x" :cy="pt.y" r="3" :style="{ '--i': i }" />
                <g class="chart-tip" :transform="'translate(' + pt.tipX + ',' + pt.tipY + ')'">
                  <rect width="78" height="36" rx="6" />
                  <text x="39" y="15" text-anchor="middle" class="tip-month">{{ pt.tipMonth }}</text>
                  <text x="39" y="30" text-anchor="middle" class="tip-count">{{ pt.tipCount }}</text>
                </g>
              </g>
              <text v-for="(t, i) in chartAxisLabels" :key="'ax-' + i" class="chart-axis-text" :x="t.x" :y="190" :text-anchor="t.anchor">{{ t.label }}</text>
            </svg>
            <p v-else class="panel-empty">暂无资产登记记录</p>
          </div>
          <div v-if="trendRows.length" class="chart-legend">
            <span><i class="lg-a"></i>资产总数</span>
            <span class="legend-max" v-if="trendMax">当前 {{ trendMax.toLocaleString() }} 台</span>
          </div>
        </section>

        <section class="panel feed-panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
            </span>
            实时动态
            <span class="hint">每 30 秒自动同步</span>
          </h3>
          <TransitionGroup v-if="feed.length" name="feed" tag="div" class="feed-list">
            <div v-for="f in feed" :key="f.key" class="feed-item">
              <div class="feed-ic" :class="f.kind">
                <svg v-if="f.kind === 'bad'" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                <svg v-else-if="f.kind === 'ok'" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                <svg v-else width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              </div>
              <div class="feed-txt"><b>{{ f.sn }}</b>{{ f.text }}</div>
              <div class="feed-time">{{ f.time }}</div>
            </div>
          </TransitionGroup>
          <p v-else class="panel-empty">暂无动态</p>
        </section>
      </div>

      <div class="ops-grid">
        <section class="panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
            </span>
            遗失资产
            <span class="hint">待处理 {{ lostPendingTotal }}</span>
          </h3>
          <div v-if="lostPending.length" class="feed-list static lost-feed">
            <div v-for="r in lostPendingVisible" :key="r.ID" class="feed-item">
              <div class="feed-ic bad">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
              </div>
              <div class="feed-txt"><b>{{ r.SN }}</b> · {{ r.TAG || '—' }}</div>
              <div class="feed-time">{{ shortTime(r.LOST_TIME) }}</div>
              <button class="btn btn-sm btn-ghost feed-detail" @click="viewLostDetail(r)">详情</button>
            </div>
          </div>
          <div v-else class="feed-list static lost-feed">
            <div v-for="r in recentLost" :key="r.ID" class="feed-item">
              <div class="feed-ic ok">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
              </div>
              <div class="feed-txt"><b>{{ r.SN }}</b> · {{ r.TAG || '—' }}</div>
              <div class="feed-time">{{ shortTime(r.CLOSED_TIME) }}</div>
              <button class="btn btn-sm btn-ghost feed-detail" @click="viewLostDetail(r)">详情</button>
            </div>
            <p v-if="!recentLost.length" class="panel-empty">暂无遗失资产</p>
          </div>
          <p v-if="lostPending.length" class="lost-tip">共 {{ lostPendingTotal }} 条待处理 · 点击「详情」可查看并办结</p>
          <p v-else class="lost-tip">当前没有待处理的遗失资产，以上为最近办结记录</p>
        </section>

        <section class="panel">
          <h3>
            <span class="panel-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
            </span>
            类别占比
            <span class="hint">共 {{ stats.byType.length }} 类</span>
          </h3>
          <ul v-if="stats.byType.length" class="bar-list">
            <li v-for="(item, i) in stats.byType" :key="item.name" class="bar-row">
              <span class="bar-name" :title="item.name">{{ item.name }}</span>
              <span class="bar-track"><span class="bar-fill" :style="barStyle(item.count, i)"></span></span>
              <span class="bar-count">{{ item.count }}</span>
            </li>
          </ul>
          <p v-else class="panel-empty">暂无类别</p>
        </section>
      </div>

      <section class="panel ops-table">
        <h3>
          <span class="panel-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8" /><path d="M1 3h22v5H1z" /><path d="M10 12h4" /></svg>
          </span>
          资产列表
          <span class="hint">最近登记</span>
        </h3>
        <div v-if="stats.recent.length" class="recent-wrap">
          <table class="recent-table">
            <thead>
              <tr>
                <th>SN</th>
                <th>TAG</th>
                <th>类别</th>
                <th>标签类别</th>
                <th>登记时间</th>
                <th>状态</th>
                <th class="th-ops">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in visibleRecent" :key="r.ID">
                <td class="mono sn">{{ r.SN }}</td>
                <td class="mono">{{ r.TAG || '—' }}</td>
                <td>{{ r.TYPE || '—' }}</td>
                <td><span class="chip chip-dim">{{ letterOf(r.SN) }}</span></td>
                <td class="mono">{{ r.TIME || '—' }}</td>
                <td>
                  <span class="chip" :class="r.STATUS === 0 ? 'chip-bad' : 'chip-ok'"><span class="dot"></span>{{ r.STATUS === 0 ? '丢失' : '已登记' }}</span>
                </td>
                <td>
                  <div class="cell-act">
                    <RouterLink v-if="r.STATUS === 0" class="btn btn-ghost btn-sm" to="/admin/lost">办结</RouterLink>
                    <RouterLink v-else class="btn btn-ghost btn-sm" to="/admin">编辑</RouterLink>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="panel-empty">暂无资产</p>
        <div class="ops-more">
          <RouterLink class="btn btn-ghost ops-more-btn" to="/admin">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
            查看更多
          </RouterLink>
        </div>
      </section>
      </template>
    </div>
      <div v-if="detailOpen" class="modal-overlay" v-click-guard @click.self="detailOpen = false">
        <div ref="modalFocusEl" tabindex="-1" class="modal detail-modal">
          <div class="modal-header">
            <h3>遗失资产详情</h3>
            <button class="modal-close" @click="detailOpen = false">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
          <div class="detail-layout">
            <LostFlowTimeline
              :lost-time="detailDevice?.LOST_TIME"
              :closed-time="detailDevice?.CLOSED_TIME"
              :closed="detailDevice?.STATUS === 1"
            />
            <div class="info-col">
            <div class="detail-row">
              <span class="label">SN：</span>
              <span class="value mono">{{ detailDevice?.SN }}</span>
            </div>
            <div class="detail-row">
              <span class="label">TAG：</span>
              <span class="value">{{ detailDevice?.TAG || '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">类别：</span>
              <span class="value">{{ detailDevice?.TYPE || '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">标签类别：</span>
              <span class="value">{{ detailDevice?.['标签类别'] || '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">登记时间：</span>
              <span class="value mono">{{ detailDevice?.LOST_TIME || '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">办结时间：</span>
              <span class="value mono">{{ detailDevice?.CLOSED_TIME || '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="label">状态：</span>
              <span class="value">
                <span class="status" :class="detailDevice?.STATUS === 1 ? 'closed' : 'pending'">
                  <span class="dot"></span>{{ detailDevice?.STATUS === 1 ? '已办结' : '待认领' }}
                </span>
              </span>
            </div>
            <div class="detail-row" v-if="detailDevice?.NOTE">
              <span class="label">备注：</span>
              <span class="value">{{ detailDevice?.NOTE }}</span>
            </div>
            <div class="detail-row" v-if="detailDevice?.N1">
              <span class="label">N1：</span>
              <span class="value">{{ detailDevice?.N1 }}</span>
            </div>
            <div class="detail-row" v-if="detailDevice?.N2">
              <span class="label">N2：</span>
              <span class="value">{{ detailDevice?.N2 }}</span>
            </div>
            </div>
          </div>
          <div class="modal-actions">
            <button class="btn" @click="detailOpen = false">关闭</button>
            <button v-if="detailDevice?.STATUS === 0" class="btn btn-primary" :disabled="closing" @click="closeLost(detailDevice)">{{ closing ? '办结中…' : '办结' }}</button>
          </div>
        </div>
      </div>

  </AdminShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { http } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import LostFlowTimeline from '../components/LostFlowTimeline.vue'
import { confirmDialog } from '../confirm'
import { showToast } from '../toast'

interface Stats {
  total: number
  registered: number
  lost: number
  byType: { name: string; count: number }[]
  byCategory: { name: string; count: number }[]
  byMonth: { month: string; count: number }[]
  recent: { ID: number; SN: string; TAG: string; TYPE: string; TIME: string; STATUS: number }[]
}

interface FeedItem {
  key: string
  kind: 'bad' | 'ok' | 'add'
  sn: string
  text: string
  time: string
}

interface LostRecord {
  ID: number
  SN: string
  TAG: string
  TYPE: string
  TIME: string
  LOST_TIME: string | null
  CLOSED_TIME: string | null
  STATUS: number
  NOTE?: string
  N1?: string
  N2?: string
  '标签类别'?: string
}

interface TrendRow {
  month: string
  count: number
}

const stats = ref<Stats>({ total: 0, registered: 0, lost: 0, byType: [], byCategory: [], byMonth: [], recent: [] })
const displayTotal = ref(0)
const displayRegistered = ref(0)
const displayLost = ref(0)
const maxType = ref(1)
const maxMonth = ref(1)
const feed = ref<FeedItem[]>([])
const lostPending = ref<LostRecord[]>([])
const lostPendingTotal = ref(0)
const recentLost = ref<LostRecord[]>([])
const detailOpen = ref(false)
const detailDevice = ref<LostRecord | null>(null)
const closing = ref(false)
const modalFocusEl = ref<HTMLElement | null>(null)
let lastFocusEl: HTMLElement | null = null
const chartWrapEl = ref<HTMLDivElement | null>(null)
const trendRows = ref<TrendRow[]>([])
const loading = ref(true)
const TREND_MONTHS = 12
const recentLimit = 8
let pollTimer: number | undefined
let chartResizeObserver: ResizeObserver | undefined
let countRafId = 0

const visibleRecent = computed(() => stats.value.recent.slice(0, recentLimit))
const lostPendingVisible = computed(() => lostPending.value.slice(0, 3))
const monthNew = computed(() => (stats.value.byMonth.length ? stats.value.byMonth[stats.value.byMonth.length - 1].count : 0))
const trendMax = computed(() => {
  const rows = trendRows.value
  return rows.length ? Math.max(...rows.map((r) => r.count)) : 0
})

const chartWidth = ref(560)
const CHART_H = 200
const CHART_PAD = 8
const CHART_BASE = CHART_H - 26
const chartViewBox = computed(() => String(chartWidth.value) + ' ' + String(CHART_H))

const chartSeries = computed(() => {
  const rows = trendRows.value
  if (!rows.length) return { pts: [] as number[][], max: 1 }
  const max = Math.max(1, ...rows.map((r) => r.count))
  const spread = chartWidth.value - CHART_PAD * 2
  const step = rows.length > 1 ? spread / (rows.length - 1) : 0
  const pts = rows.map((r, i) => {
    const x = rows.length > 1 ? CHART_PAD + i * step : chartWidth.value / 2
    const y = CHART_PAD + (1 - r.count / max) * (CHART_BASE - CHART_PAD)
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
  })
  return { pts, max }
})

function toPath(pts: number[][]) {
  return pts.map((q, i) => (i ? 'L' : 'M') + q[0] + ',' + q[1]).join('')
}

function areaOf(pts: number[][]) {
  if (pts.length < 2) return ''
  const lastX = pts[pts.length - 1][0]
  return toPath(pts) + 'L' + lastX + ',' + CHART_BASE + 'L' + CHART_PAD + ',' + CHART_BASE + 'Z'
}

const chartLine = computed(() => toPath(chartSeries.value.pts))
const chartArea = computed(() => areaOf(chartSeries.value.pts))
const chartPoints = computed(() => {
  const pts = chartSeries.value.pts
  const rows = trendRows.value
  const w = chartWidth.value
  return rows.map((r, i) => {
    const x = pts[i][0]
    const y = pts[i][1]
    const above = y - 46 >= 4
    return {
      x,
      y,
      tipX: Math.min(Math.max(2, x - 39), Math.max(2, w - 80)),
      tipY: above ? y - 46 : y + 14,
      tipMonth: r.month,
      tipCount: r.count.toLocaleString() + ' 台'
    }
  })
})
const chartAxisLabels = computed(() => {
  const pts = chartSeries.value.pts
  return trendRows.value.map((r, i) => ({
    x: pts[i] ? pts[i][0] : 0,
    label: r.month.slice(2),
    anchor: i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'
  }))
})

const chartDash = computed(() => {
  const pts = chartSeries.value.pts
  let len = 0
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  }
  return String(Math.max(1, Math.ceil(len * 1.5)))
})

function barScale(count: number) {
  return Math.max(0.02, count / maxType.value)
}

function barStyle(count: number, i: number) {
  return { '--w': barScale(count), '--i': i }
}

function letterOf(sn: string) {
  return String(sn || '').charAt(1).toUpperCase() || '—'
}

function onModalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    detailOpen.value = false
    return
  }
  if (e.key !== 'Tab' || !detailOpen.value) return
  const modal = modalFocusEl.value
  if (!modal) return
  const focusables = Array.from(modal.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
  if (!focusables.length) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault()
    first.focus()
  }
}

function viewLostDetail(r: LostRecord) {
  lastFocusEl = document.activeElement as HTMLElement | null
  detailDevice.value = r
  detailOpen.value = true
}

watch(detailOpen, async (open) => {
  if (open) {
    document.addEventListener('keydown', onModalKeydown)
    await nextTick()
    modalFocusEl.value?.focus()
  } else {
    document.removeEventListener('keydown', onModalKeydown)
    lastFocusEl?.focus()
  }
})

async function closeLost(r: LostRecord | null) {
  if (!r || closing.value) return
  const ok = await confirmDialog({
    title: '办结遗失记录',
    message: '确定将 ' + r.SN + '（' + (r.TAG || '—') + '）标记为已办结并恢复登记？'
  })
  if (!ok) return
  closing.value = true
  try {
    await http.post('/admin/lost-devices/' + r.ID + '/close')
    showToast('已办结并恢复登记', { type: 'success' })
    detailOpen.value = false
    refreshAfterClose()
  } catch (e: any) {
    showToast(e.response?.data?.message || '办结失败，请稍后重试', { type: 'error' })
  } finally {
    closing.value = false
  }
}

function shortTime(t: string | null) {
  return t ? t.slice(5) : '—'
}

function lastMonths(n: number): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'))
  }
  return out
}

function buildTrend() {
  const map = new Map<string, number>()
  for (const m of stats.value.byMonth || []) map.set(m.month, m.count)
  const months = lastMonths(TREND_MONTHS)
  const counts = months.map((month) => map.get(month) || 0)
  const rows: TrendRow[] = []
  let tail = 0
  for (let i = counts.length - 1; i >= 0; i--) {
    rows[i] = { month: months[i], count: Math.max(0, stats.value.total - tail) }
    tail += counts[i]
  }
  trendRows.value = rows
}

function buildFeed(records: LostRecord[]) {
  const lostItems: FeedItem[] = records
    .map((r) => {
      const time = r.STATUS === 0 ? r.LOST_TIME : r.CLOSED_TIME
      return {
        key: 'lr-' + r.ID,
        kind: (r.STATUS === 0 ? 'bad' : 'ok') as FeedItem['kind'],
        sn: r.SN,
        text: r.STATUS === 0 ? ' 上报拾到，登记为丢失' : ' 办结，已恢复登记',
        time: time || ''
      }
    })
    .filter((f) => f.time)
  const addItems: FeedItem[] = stats.value.recent.slice(0, 6).map((r) => ({
    key: 'dev-' + r.ID,
    kind: 'add',
    sn: r.SN,
    text: ' 已添加至资产库',
    time: r.TIME || ''
  }))
  feed.value = [...lostItems, ...addItems].slice(0, 5)
}

function syncChartWidth() {
  const w = chartWrapEl.value?.clientWidth
  if (w) chartWidth.value = Math.round(w)
}

async function fetchDashboard() {
  const [statsRes, lostRes, closedRes] = await Promise.all([
      http.get('/admin/stats'),
      http.get('/admin/lost-devices', { params: { page: 1, limit: 5000 } }),
      http.get('/admin/lost-devices/closed', { params: { page: 1, limit: 3 } })
    ])
  stats.value = statsRes.data
  maxType.value = Math.max(1, ...(stats.value.byType || []).map((x: { count: number }) => x.count))
  maxMonth.value = Math.max(1, ...(stats.value.byMonth || []).map((x: { count: number }) => x.count))
  buildTrend()
  const records: LostRecord[] = lostRes.data.devices || []
  buildFeed(records.slice(0, 8))
  lostPending.value = records.filter((r) => r.STATUS === 0)
  lostPendingTotal.value = Number(lostRes.data.pendingCount) || lostPending.value.length
  recentLost.value = (closedRes.data.devices || []).slice(0, 3)
}

async function load() {
  try {
    await fetchDashboard()
    animateCount()
  } catch {
    // 忽略加载失败，保持现状
  } finally {
    loading.value = false
    nextTick(() => {
      syncChartWidth()
      if (typeof ResizeObserver !== 'undefined' && !chartResizeObserver && chartWrapEl.value) {
        chartResizeObserver = new ResizeObserver(syncChartWidth)
        chartResizeObserver.observe(chartWrapEl.value)
      }
    })
  }
}

// 办结后的轻量刷新：更新数据与计数，但不从头播放数字动画
async function refreshAfterClose() {
  try {
    await fetchDashboard()
    displayTotal.value = stats.value.total
    displayRegistered.value = stats.value.registered
    displayLost.value = stats.value.lost
  } catch {
    // 忽略加载失败，保持现状
  }
}

async function poll() {
  if (document.visibilityState !== 'visible') return
  try {
    const [statsRes, lostRes, closedRes] = await Promise.all([
      http.get('/admin/stats'),
      http.get('/admin/lost-devices', { params: { page: 1, limit: 8 } }),
      http.get('/admin/lost-devices/closed', { params: { page: 1, limit: 3 } })
    ])
    const records: LostRecord[] = lostRes.data.devices || []
    const have = new Set(feed.value.map((f) => f.key))
    const fresh: FeedItem[] = []
    for (const r of records) {
      const time = r.STATUS === 0 ? r.LOST_TIME : r.CLOSED_TIME
      if (!time) continue
      const key = 'lr-' + r.ID
      if (!have.has(key)) {
        fresh.push({ key, kind: r.STATUS === 0 ? 'bad' : 'ok', sn: r.SN, text: r.STATUS === 0 ? ' 上报拾到，登记为丢失' : ' 办结，已恢复登记', time })
      }
    }
    if (fresh.length) {
      feed.value = [...fresh, ...feed.value].slice(0, 5)
    }
    stats.value = statsRes.data
    maxType.value = Math.max(1, ...(stats.value.byType || []).map((x: { count: number }) => x.count))
    maxMonth.value = Math.max(1, ...(stats.value.byMonth || []).map((x: { count: number }) => x.count))
    buildTrend()
    displayTotal.value = stats.value.total
    displayRegistered.value = stats.value.registered
    displayLost.value = stats.value.lost
    lostPending.value = records.filter((r) => r.STATUS === 0)
    lostPendingTotal.value = Number(lostRes.data.pendingCount) || lostPending.value.length
    recentLost.value = (closedRes.data.devices || []).slice(0, 3)
  } catch {
    // 忽略轮询失败，保持现状
  }
}

function animateCount() {
  cancelAnimationFrame(countRafId)
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    displayTotal.value = stats.value.total
    displayRegistered.value = stats.value.registered
    displayLost.value = stats.value.lost
    return
  }
  const from = { total: 0, registered: 0, lost: 0 }
  const to = { total: stats.value.total, registered: stats.value.registered, lost: stats.value.lost }
  const duration = 600
  const start = performance.now()
  const ease = (t: number) => 1 - Math.pow(1 - t, 3)
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / duration)
    displayTotal.value = Math.round(from.total + (to.total - from.total) * ease(p))
    displayRegistered.value = Math.round(from.registered + (to.registered - from.registered) * ease(p))
    displayLost.value = Math.round(from.lost + (to.lost - from.lost) * ease(p))
    if (p < 1) countRafId = requestAnimationFrame(step)
  }
  countRafId = requestAnimationFrame(step)
}

onMounted(() => {
  syncChartWidth()
  if (typeof ResizeObserver !== 'undefined' && chartWrapEl.value) {
    chartResizeObserver = new ResizeObserver(syncChartWidth)
    chartResizeObserver.observe(chartWrapEl.value)
  }
  load()
  pollTimer = window.setInterval(poll, 30000)
})

onBeforeUnmount(() => {
  if (pollTimer !== undefined) window.clearInterval(pollTimer)
  cancelAnimationFrame(countRafId)
  chartResizeObserver?.disconnect()
  document.removeEventListener('keydown', onModalKeydown)
})
</script>

<style scoped>
.dash-root {
  max-width: 1400px;
  width: 100%;
  margin: 0 auto;
}

.dash-root > * {
  flex: none;
}

.ops-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}
.ops-head h1 {
  font-size: 23px;
  font-weight: 680;
  letter-spacing: -0.4px;
  line-height: 1.25;
  font-family: var(--font-display);
}
.ops-head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}

.stat-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 16px 18px 15px 20px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  overflow: hidden;
  animation: rise-in 300ms var(--ease-out) backwards;
  transition: border-color var(--transition), box-shadow var(--transition), transform var(--transition);
}
.stat-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--primary);
}
.stat-card.ok::before { background: var(--success); }
.stat-card.lost::before { background: var(--danger); }
.stat-card:nth-child(2) { animation-delay: 60ms; }
.stat-card:nth-child(3) { animation-delay: 120ms; }

.stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.stat-label { font-size: 13px; color: var(--ink-subtle); letter-spacing: 0.3px; }
.stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
}
.stat-card.ok .stat-icon { background: var(--success-bg); color: var(--success-text); }
.stat-card.lost .stat-icon { background: var(--danger-soft); color: var(--danger-text); }
.stat-num {
  font-size: 34px;
  font-weight: 650;
  letter-spacing: -1px;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.stat-card.ok .stat-num { color: var(--success-text); }
.stat-card.lost .stat-num { color: var(--danger-text); }
.stat-delta { font-size: 11px; color: var(--ink-tertiary); }
.stat-delta b { color: var(--primary); font-weight: 600; }

.ops-grid {
  display: grid;
  grid-template-columns: 1.9fr 1fr;
  gap: 14px;
}

.panel {
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--surface-1);
  padding: 16px 18px;
  animation: rise-in 320ms var(--ease-out) backwards;
}
.ops-grid:first-of-type .panel:nth-child(2) { animation-delay: 90ms; }
.ops-grid:last-of-type .panel:nth-child(2) { animation-delay: 120ms; }

.panel h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 620;
  margin-bottom: 12px;
  color: var(--ink);
}
.panel h3 .hint {
  margin-left: auto;
  font-size: 11px;
  font-weight: 500;
  color: var(--ink-tertiary);
}
.panel-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
}

.panel-empty { font-size: 13px; color: var(--ink-tertiary); text-align: center; padding: 22px 0; }

.trend-panel,
.feed-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* chart */
.chart-wrap { flex: 1; min-height: 190px; height: auto; }
.chart-wrap svg { width: 100%; height: 100%; display: block; }
.chart-line {
  fill: none;
  stroke: var(--primary);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: var(--dash, 800);
  stroke-dashoffset: var(--dash, 800);
  animation: dash-draw 1.4s var(--ease-in-out) forwards;
}
.chart-axis {
  stroke: var(--hairline-strong);
  stroke-width: 1;
  opacity: 0.85;
}
.chart-axis-text {
  fill: var(--ink-tertiary);
  font-size: 10.5px;
  font-family: var(--font-mono);
}
.chart-area { opacity: 0; animation: chart-fade 700ms var(--ease-out) 400ms forwards; }
.chart-dot {
  fill: var(--primary);
  opacity: 0;
  animation: chart-fade 300ms var(--ease-out) forwards;
  animation-delay: calc(1.5s + var(--i, 0) * 40ms);
  transition: r 140ms var(--ease-out);
}
.chart-dot-group { cursor: pointer; }
.chart-dot-hit { fill: transparent; }
.chart-dot-group:hover .chart-dot { r: 4.5; }
.chart-tip {
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms var(--ease-out);
}
.chart-dot-group:hover .chart-tip { opacity: 1; }
.chart-tip rect { fill: var(--surface-3); stroke: var(--hairline-strong); }
.chart-tip .tip-month { fill: var(--ink-tertiary); font-size: 10.5px; font-family: var(--font-mono); }
.chart-tip .tip-count { fill: var(--ink); font-size: 12px; font-weight: 600; font-family: var(--font-mono); }

/* skeleton */
.skel-block {
  border-radius: 6px;
  background: var(--surface-2);
  position: relative;
  overflow: hidden;
}
.skel-block::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.07), transparent);
  animation: skel-shimmer 1.4s var(--ease-in-out) infinite;
}
@keyframes skel-shimmer {
  to { transform: translateX(100%); }
}
.skel-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  justify-content: center;
  min-height: 131px;
}
.skel-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 296px;
}
.skel-panel.skel-tall { min-height: 557px; }
.skel-panel.skel-table-min { min-height: 465px; }
.skel-chart {
  flex: 1;
  min-height: 197px;
  border-radius: 10px;
}
.skel-feed {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex: 1;
  padding: 2px 0;
}
.skel-feed-row {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 45px;
  border-bottom: 1px dashed var(--hairline);
}
.skel-feed-row:last-child { border-bottom: 0; }
.skel-bars {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  flex: 1;
  padding: 4px 0;
}
.skel-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 29px;
}
.skel-table { display: flex; flex-direction: column; }
.skel-tr {
  display: grid;
  grid-template-columns: 1.1fr 1.4fr 1fr 0.8fr 0.9fr 0.8fr 1fr;
  gap: 12px;
  align-items: center;
  height: 41px;
  border-bottom: 1px solid var(--hairline);
}
.skel-tr:last-child { border-bottom: 0; }
.skel-head { height: 36px; border-bottom-color: var(--hairline-strong); }
@media (prefers-reduced-motion: reduce) {
  .skel-block::after { animation: none; }
}
.chart-legend {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 10px;
  font-size: 11.5px;
  color: var(--ink-tertiary);
}
.chart-legend i {
  display: inline-block;
  width: 16px;
  height: 3px;
  border-radius: 2px;
  margin-right: 6px;
  vertical-align: middle;
}
.chart-legend i.lg-a { background: var(--primary); }
.chart-legend .legend-max { margin-left: auto; font-family: var(--font-mono); color: var(--ink-subtle); }

/* feed */
.feed-list { display: flex; flex-direction: column; }
.feed-panel .feed-list {
  flex: 1;
  min-height: 0;
}
.feed-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 2px;
  border-bottom: 1px dashed var(--hairline);
}
.feed-item:last-child { border-bottom: 0; }
.feed-ic {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  font-size: 12px;
}
.feed-ic.bad { background: var(--danger-soft); color: var(--danger-text); }
.feed-ic.ok { background: var(--success-bg); color: var(--success-text); }
.feed-ic.add { background: var(--primary-soft); color: var(--primary); }
.feed-txt {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--ink-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.feed-txt b { color: var(--ink); font-weight: 600; }
.feed-time { font-size: 11px; color: var(--ink-tertiary); font-family: var(--font-mono); white-space: nowrap; }

.feed-detail {
  flex: none;
  padding: 2px 10px;
  font-size: 11.5px;
}
.lost-feed {
  /* 与无待处理状态保持同高：3 行 × 44px */
  min-height: 132px;
}
.lost-feed .panel-empty {
  margin: auto 0;
}
.lost-tip {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--hairline);
  font-size: 11.5px;
  color: var(--ink-tertiary);
  text-align: center;
}

.feed-enter-active {
  transition: opacity 280ms var(--ease-out), transform 280ms var(--ease-out);
}
.feed-leave-active {
  transition: opacity 180ms var(--ease-out);
}
.feed-enter-from {
  opacity: 0;
  transform: translateX(14px);
}
.feed-leave-to { opacity: 0; }

/* bars */
.bar-list { list-style: none; display: flex; flex-direction: column; gap: 11px; }
.bar-row {
  display: grid;
  grid-template-columns: 92px 1fr 40px;
  gap: 12px;
  align-items: center;
  font-size: 12.5px;
}
.bar-name { color: var(--ink-subtle); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bar-track { height: 8px; border-radius: 5px; background: var(--surface-2); overflow: hidden; }
.bar-fill {
  display: block;
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, var(--primary), var(--live));
  transform: scaleX(var(--w, 1));
  transform-origin: left;
  animation: bar-grow 480ms var(--ease-out) backwards;
  animation-delay: calc(var(--i) * 70ms);
}
.bar-count { text-align: right; color: var(--ink-subtle); font-family: var(--font-mono); }

/* chips */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 550;
  white-space: nowrap;
}
.chip .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.chip-ok { color: var(--success-text); background: var(--success-bg); }
.chip-bad { color: var(--danger-text); background: var(--danger-soft); }
.chip-dim { color: var(--ink-subtle); background: var(--surface-2); }

/* recent table */
.ops-table { overflow: hidden; }
.recent-wrap { overflow-x: auto; }
.recent-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.recent-table th {
  text-align: left;
  font-weight: 600;
  color: var(--ink-tertiary);
  font-size: 11px;
  letter-spacing: 0.6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--hairline-strong);
  white-space: nowrap;
}
.recent-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--hairline);
  color: var(--ink-subtle);
  white-space: nowrap;
}
.recent-table tbody tr { transition: background var(--transition); }
.recent-table tbody tr:hover { background: var(--surface-2); }
.recent-table tr:last-child td { border-bottom: 0; }
.recent-table td.sn { color: var(--ink); font-weight: 600; font-size: 12px; }
.recent-table .th-ops { text-align: right; }
.cell-act { display: flex; gap: 6px; justify-content: flex-end; }
.ops-more {
  display: flex;
  justify-content: center;
  margin-top: 12px;
}
.ops-more-btn {
  min-width: 132px;
}

/* lost detail modal */
.modal.detail-modal {
  width: min(800px, 100%);
  max-width: 100%;
  max-height: 95vh;
}
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hairline);
}
.modal-header h3 {
  margin: 0;
  font-size: 16px;
}
.modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: var(--ink-subtle);
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
}
.modal-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}
.detail-layout {
  display: grid;
  grid-template-columns: 210px 1fr;
  gap: 20px;
  padding: 18px 20px;
}

.info-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

@media (max-width: 560px) {
  .detail-layout { grid-template-columns: 1fr; gap: 16px; }
}
.detail-row {
  display: flex;
  padding: 10px 0;
  border-bottom: 1px solid var(--hairline);
}
.detail-row:last-child {
  border-bottom: none;
}
.detail-row .label {
  flex: 0 0 80px;
  font-size: 13px;
  color: var(--ink-subtle);
}
.detail-row .value {
  flex: 1;
  font-size: 14px;
  color: var(--ink);
  word-break: break-word;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.status .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.status.pending {
  color: var(--warning-text);
}
.status.pending .dot {
  background: var(--warning);
}
.status.closed {
  color: var(--success-text);
}
.status.closed .dot {
  background: var(--success);
}

@keyframes rise-in {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
}
@keyframes bar-grow {
  from { transform: scaleX(0); }
}
@keyframes dash-draw {
  from { stroke-dashoffset: var(--dash, 800); }
  to { stroke-dashoffset: 0; }
}
@keyframes chart-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (hover: hover) and (pointer: fine) {
  .stat-card:hover {
    border-color: var(--hairline-strong);
    box-shadow: var(--shadow-card);
    transform: translateY(-2px);
  }
}

@media (max-width: 1080px) {
  .stat-grid { grid-template-columns: 1fr; }
  .ops-grid { grid-template-columns: 1fr; }
}
</style>
