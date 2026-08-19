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
            <tr v-if="!devices.length && !ready" ref="measureRow" class="measure-row" aria-hidden="true">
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
            <tr v-if="!devices.length && ready">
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
          <div class="modal-body">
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
  </AdminShell>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { setPendingLostCount } from '../lostBadge'
import { http, type Device } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'

const devices = ref<any[]>([])
const pendingCount = ref(0)
const detailOpen = ref(false)
const detailDevice = ref<any>(null)
const tableWrap = ref<HTMLElement | null>(null)
const measureRow = ref<HTMLElement | null>(null)
const ready = ref(false)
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
  } catch (e: any) {
    showToast(e.response?.data?.message || '加载失败，请稍后重试', { type: 'error' })
  }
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

.detail-modal {
  max-width: 520px;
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