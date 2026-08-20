<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>遗失资产</h2>
          <p class="subtitle">登记为遗失的资产，等待失主认领</p>
        </div>
      </div>

      <div ref="tableWrap" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>SN</th>
              <th>TAG</th>
              <th>类别</th>
              <th>标签类别</th>
              <th>登记时间</th>
              <th>办结时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!devices.length && !ready" ref="measureRow" class="measure-row is-hidden" aria-hidden="true">
              <td class="mono">—</td>
              <td>—</td>
              <td>—</td>
              <td>—</td>
              <td class="mono">—</td>
              <td class="mono">—</td>
              <td>
                <span class="status closed"><span class="dot"></span>已办结</span>
              </td>
              <td>
                <div class="cell-actions">
                  <button class="btn btn-sm btn-primary" disabled>办结</button>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length && !ready && !loadError" class="state-row">
              <td :colspan="8">
                <Spinner text="正在加载遗失资产…" />
              </td>
            </tr>
            <tr v-for="row in devices" :key="row.ID">
              <td class="mono">{{ row.SN }}</td>
              <td>{{ row.TAG || '—' }}</td>
              <td>{{ row.TYPE || '—' }}</td>
              <td>{{ row['标签类别'] || '—' }}</td>
              <td class="mono">{{ row.LOST_TIME || '—' }}</td>
              <td class="mono">{{ row.CLOSED_TIME || '—' }}</td>
              <td>
                <span class="status" :class="row.STATUS === 1 ? 'closed' : 'pending'">
                  <span class="dot"></span>
                  {{ row.STATUS === 1 ? '已办结' : '待认领' }}
                </span>
              </td>
              <td>
                <div class="cell-actions">
                  <button v-if="row.STATUS === 0" class="btn btn-sm btn-primary" @click="closeDevice(row)">
                    办结
                  </button>
                  <button v-else class="btn btn-sm" @click="viewDetail(row)">
                    查看
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="loadError && ready" class="state-row">
              <td :colspan="8">
                <div class="state-card error-state">
                  <span class="state-icon">!</span>
                  <div class="state-body">
                    <p class="state-title">遗失资产加载失败</p>
                    <p class="state-desc">{{ loadError }}</p>
                  </div>
                  <button class="btn btn-primary btn-sm" @click="reload">重试</button>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length && ready && !loadError">
              <td :colspan="8" class="empty">
                暂无遗失资产记录
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pagination">
        <button class="btn btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
        <span>第 {{ page }} / {{ totalPages }} 页 · 共 {{ total }} 条 · 待处理 {{ pendingCount }} 条</span>
        <button class="btn btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
      </div>

      <!-- 详情弹窗 -->
      <div v-if="detailOpen" class="modal-overlay" @click.self="detailOpen = false">
        <div class="modal detail-modal">
          <div class="modal-header">
            <h3>资产详情</h3>
            <button class="modal-close" @click="detailOpen = false">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>
          <div class="detail-layout">
            <div class="timeline-col">
              <div class="tl-head">遗失流程</div>
              <ol class="timeline">
                <li class="tl-item done">
                  <span class="tl-node done">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  </span>
                  <div class="tl-body">
                    <span class="tl-name">登记丢失</span>
                    <span class="tl-time mono">{{ detailDevice?.LOST_TIME || '—' }}</span>
                  </div>
                </li>
                <li class="tl-item" :class="detailDevice?.STATUS === 1 ? 'done' : 'active'">
                  <span class="tl-node" :class="detailDevice?.STATUS === 1 ? 'done' : 'active'">
                    <svg v-if="detailDevice?.STATUS === 1" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    <span v-else class="tl-inner-dot"></span>
                  </span>
                  <div class="tl-body">
                    <span class="tl-name">待取回</span>
                    <span class="tl-time mono">{{ detailDevice?.STATUS === 1 ? detailDevice?.LOST_TIME || '—' : '进行中' }}</span>
                  </div>
                </li>
                <li class="tl-item" :class="detailDevice?.STATUS === 1 ? 'done' : 'todo'">
                  <span class="tl-node" :class="detailDevice?.STATUS === 1 ? 'done' : 'todo'">
                    <svg v-if="detailDevice?.STATUS === 1" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    <span v-else class="tl-inner-dot"></span>
                  </span>
                  <div class="tl-body">
                    <span class="tl-name">已办结</span>
                    <span class="tl-time mono">{{ detailDevice?.STATUS === 1 ? detailDevice?.CLOSED_TIME || '—' : '待办结' }}</span>
                  </div>
                </li>
              </ol>
            </div>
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
        </div>
      </div>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { setPendingLostCount } from '../lostBadge'
import { http, type Device } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'
import Spinner from '../components/Spinner.vue'

const devices = ref<any[]>([])
const pendingCount = ref(0)
const detailOpen = ref(false)
const detailDevice = ref<any>(null)
const tableWrap = ref<HTMLElement | null>(null)
const measureRow = ref<HTMLElement | null>(null)
const ready = ref(false)
const loadError = ref('')
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const totalPages = ref(1)

async function loadLostDevices() {
  try {
    const { data } = await http.get('/admin/lost-devices', {
      params: { page: page.value, limit: pageSize.value }
    })
    devices.value = data.devices || []
    total.value = data.total || 0
    totalPages.value = data.totalPages || 1
    pendingCount.value = data.pendingCount || 0
    setPendingLostCount(pendingCount.value)
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '加载失败，请稍后重试'
    ready.value = true
    showToast(loadError.value, { type: 'error' })
  }
}

function reload() {
  ready.value = false
  loadError.value = ''
  loadLostDevices()
}

function autoFitLimit() {
  const wrap = tableWrap.value
  const header = wrap?.querySelector('thead')
  const row = wrap?.querySelector('tbody tr')
  if (!wrap || !header || !row) return
  const headerHeight = header.getBoundingClientRect().height
  const rowHeight = row.getBoundingClientRect().height
  if (rowHeight <= 0 || wrap.clientHeight <= 0) return
  pageSize.value = Math.max(1, Math.floor((wrap.clientHeight - headerHeight + 1) / rowHeight))
  page.value = 1
}

function goPage(p: number) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  loadLostDevices()
}

async function closeDevice(row: any) {
  const ok = await confirmDialog({
    title: '办结遗失记录',
    message: `确定将 ${row.SN} 标记为已办结？\n\n办结后该资产将不再显示在待处理区，但会保留在列表中。`
  })
  if (!ok) return
  try {
    await http.post(`/admin/lost-devices/${row.ID}/close`)
    showToast('已标记为已办结')
    await loadLostDevices()
  } catch (e: any) {
    showToast(e.response?.data?.message || '操作失败，请稍后重试', { type: 'error' })
  }
}

function viewDetail(row: any) {
  detailDevice.value = row
  detailOpen.value = true
}

onMounted(async () => {
  await nextTick()
  autoFitLimit()
  loadLostDevices()
})
</script>

<style scoped>
.table-wrap th,
.table-wrap td {
  text-align: center;
}

.table-wrap .cell-actions {
  justify-content: center;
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
  flex-shrink: 0;
}

.status.pending { color: var(--warning-text); }
.status.pending .dot { background: var(--warning); }

.status.closed { color: var(--success-text); }
.status.closed .dot { background: var(--success); }

.measure-row td { border-bottom: 1px solid var(--hairline); }
.measure-row.is-hidden { visibility: hidden; }

.state-row td {
  text-align: center;
  padding: 32px 24px;
}

.state-card {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  text-align: left;
  padding: 18px 22px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
  max-width: 520px;
}
.state-card.error-state { border-color: var(--danger-border); }

.state-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--danger-soft);
  color: var(--danger-text);
  font-weight: 700;
  font-size: 15px;
  flex-shrink: 0;
}

.state-body { flex: 1; min-width: 0; }
.state-title { font-size: 14px; font-weight: 600; color: var(--ink); }
.state-desc { margin-top: 2px; font-size: 13px; color: var(--ink-subtle); }

.detail-modal {
  max-width: 720px;
}

.detail-layout {
  display: grid;
  grid-template-columns: 210px 1fr;
  gap: 20px;
  padding: 18px 20px;
}

.timeline-col {
  border-right: 1px solid var(--hairline);
  padding-right: 18px;
}

.tl-head {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ink-subtle);
  margin-bottom: 18px;
}

.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
}

.tl-item {
  position: relative;
  display: flex;
  gap: 12px;
  padding-bottom: 26px;
}
.tl-item:last-child { padding-bottom: 0; }

.tl-item::before {
  content: '';
  position: absolute;
  left: 13px;
  top: 30px;
  bottom: 3px;
  width: 2px;
  background: var(--hairline-strong);
}
.tl-item:last-child::before { display: none; }
.tl-item.done::before { background: var(--success); }
.tl-item.active::before { background: var(--primary); }

.tl-node {
  position: relative;
  z-index: 1;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #fff;
}
.tl-node.done { background: var(--success); box-shadow: 0 0 0 3px var(--success-bg); }
.tl-node.active { background: var(--primary); box-shadow: 0 0 0 3px var(--primary-soft); }
.tl-node.todo { background: var(--surface-3); border: 2px solid var(--hairline-strong); }

.tl-inner-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.tl-node.todo .tl-inner-dot { background: var(--ink-tertiary); }
.tl-node.active .tl-inner-dot { background: #fff; }

.tl-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 1px;
  min-width: 0;
}
.tl-name { font-size: 13.5px; font-weight: 600; color: var(--ink); }
.tl-time { font-size: 12px; color: var(--ink-subtle); }

.info-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

@media (max-width: 560px) {
  .detail-layout { grid-template-columns: 1fr; gap: 16px; }
  .timeline-col { border-right: 0; border-bottom: 1px solid var(--hairline); padding-right: 0; padding-bottom: 16px; }
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--hairline);
}

.modal-header h3 {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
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
  transition: background 0.15s, color 0.15s;
}

.modal-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.modal-body {
  padding: 20px;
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

.empty {
  text-align: center;
  padding: 32px 24px;
  color: var(--ink-subtle);
}
</style>