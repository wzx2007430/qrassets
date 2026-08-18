<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>遗失资产</h2>
          <p class="subtitle">登记为遗失的资产，等待失主认领</p>
        </div>
      </div>

      <div class="tabs">
        <button 
          class="tab-btn" 
          :class="{ active: currentTab === 'pending' }" 
          @click="currentTab = 'pending'; loadLostDevices()"
        >
          <svg v-if="pendingCount > 0" class="tab-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          待处理
        </button>
        <button 
          class="tab-btn" 
          :class="{ active: currentTab === 'closed' }" 
          @click="currentTab = 'closed'; loadClosedDevices()"
        >
          已办结
        </button>
      </div>

      <div class="table-wrap">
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
            <tr v-for="row in devices" :key="row.ID">
              <td class="mono">{{ row.SN }}</td>
              <td>{{ row.TAG || '—' }}</td>
              <td>{{ row.TYPE || '—' }}</td>
              <td>{{ row['标签类别'] || '—' }}</td>
              <td class="mono">{{ row.LOST_TIME || '—' }}</td>
              <td class="mono">{{ row.CLOSED_TIME || '—' }}</td>
              <td>
                <span class="status" :class="row.IS_CLOSED === 1 ? 'closed' : 'pending'">
                  <span class="dot"></span>
                  {{ row.IS_CLOSED === 1 ? '已办结' : '待认领' }}
                </span>
              </td>
              <td>
                <div class="cell-actions">
                  <button v-if="row.IS_CLOSED === 0" class="btn btn-sm btn-primary" @click="closeDevice(row)">
                    办结
                  </button>
                  <button v-else class="btn btn-sm" @click="viewDetail(row)">
                    查看
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length">
              <td :colspan="8" class="empty">
                {{ currentTab === 'pending' ? '暂无待处理的遗失资产' : '暂无已办结的遗失资产记录' }}
              </td>
            </tr>
          </tbody>
        </table>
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
import { onMounted, ref } from 'vue'
import { http, type Device } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'

const devices = ref<any[]>([])
const currentTab = ref<'pending' | 'closed'>('pending')
const pendingCount = ref(0)
const closedCount = ref(0)
const detailOpen = ref(false)
const detailDevice = ref<any>(null)

async function loadLostDevices() {
  try {
    const { data } = await http.get('/admin/lost-devices')
    devices.value = data.devices || []
    pendingCount.value = devices.value.length
  } catch (e: any) {
    showToast(e.response?.data?.message || '加载失败，请稍后重试', { type: 'error' })
  }
}

async function loadClosedDevices() {
  try {
    const { data } = await http.get('/admin/lost-devices/closed')
    devices.value = data.devices || []
    closedCount.value = devices.value.length
  } catch (e: any) {
    showToast(e.response?.data?.message || '加载失败，请稍后重试', { type: 'error' })
  }
}

async function closeDevice(row: any) {
  const ok = await confirmDialog({
    title: '办结遗失记录',
    message: `确定将 ${row.SN} 标记为已办结？\n\n办结后该资产将不再显示在待处理列表中，但会保留在历史记录中。`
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

onMounted(() => {
  loadLostDevices()
})
</script>

<style scoped>
.tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--hairline);
  padding-bottom: 0;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: transparent;
  border: 1px solid transparent;
  border-bottom: 2px solid transparent;
  border-radius: 6px 6px 0 0;
  color: var(--ink-subtle);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}

.tab-btn:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.tab-btn.active {
  color: var(--primary-hover);
  border-bottom-color: var(--primary);
  background: var(--primary-soft);
}

.tab-icon {
  color: var(--danger-text);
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