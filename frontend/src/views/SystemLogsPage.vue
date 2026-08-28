<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>系统日志</h2>
          <p class="subtitle">记录添加、修改、删除、遗失登记 / 找回等每一次系统操作</p>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>TAG</th>
              <th>SN</th>
              <th>类别</th>
              <th>标签类别</th>
              <th>日志类型</th>
              <th>变动时间</th>
              <th class="th-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!logs.length && !ready && !loadError" class="state-row">
              <td :colspan="7">
                <Spinner text="正在加载系统日志…" />
              </td>
            </tr>
            <tr v-for="row in logs" :key="row.ID">
              <td>{{ row.TAG || '—' }}</td>
              <td class="mono">{{ row.SN || '—' }}</td>
              <td>{{ row.TYPE || '—' }}</td>
              <td>{{ row.CAT || '—' }}</td>
              <td>
                <span class="log-badge" :class="metaOf(row.ACTION)?.cls || 'info'">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" v-html="metaOf(row.ACTION)?.icon || ''"></svg>
                  {{ metaOf(row.ACTION)?.label || row.ACTION_LABEL }}
                </span>
              </td>
              <td class="mono">{{ row.TIME || '—' }}</td>
              <td>
                <div class="cell-actions">
                  <button class="btn btn-sm" @click="viewDetail(row)">详情</button>
                </div>
              </td>
            </tr>
            <tr v-if="loadError && ready" class="state-row">
              <td :colspan="7">
                <div class="state-card error-state">
                  <span class="state-icon">!</span>
                  <div class="state-body">
                    <p class="state-title">日志加载失败</p>
                    <p class="state-desc">{{ loadError }}</p>
                  </div>
                  <button class="btn btn-primary btn-sm" @click="reload">重试</button>
                </div>
              </td>
            </tr>
            <tr v-if="!logs.length && ready && !loadError">
              <td colspan="7" class="empty">暂无系统日志</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pagination">
        <button class="btn btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
        <span>第 {{ page }} / {{ totalPages }} 页 · 共 {{ total }} 条</span>
        <button class="btn btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
      </div>
    </div>

    <!-- 详情弹窗 -->
    <div v-if="detailOpen" class="modal-overlay" v-click-guard @click.self="detailOpen = false">
      <div class="modal detail-modal">
        <div class="modal-header">
          <h3>日志详情</h3>
          <button class="modal-close" @click="detailOpen = false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="modal-body" v-if="detail">
          <div class="detail-row">
            <span class="label">日志类型：</span>
            <span class="value">
              <span class="log-badge" :class="metaOf(detail.ACTION)?.cls || 'info'">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" v-html="metaOf(detail.ACTION)?.icon || ''"></svg>
                {{ metaOf(detail.ACTION)?.label || detail.ACTION_LABEL }}
              </span>
            </span>
          </div>
          <div class="detail-row">
            <span class="label">SN：</span>
            <span class="value mono">{{ detail.SN || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="label">TAG：</span>
            <span class="value">{{ detail.TAG || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="label">类别：</span>
            <span class="value">{{ detail.TYPE || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="label">标签类别：</span>
            <span class="value">{{ detail.CAT || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="label">变动时间：</span>
            <span class="value mono">{{ detail.TIME || '—' }}</span>
          </div>
          <div class="detail-row detail-note">
            <span class="label">变动说明：</span>
            <span class="value note-text">{{ detail.DETAIL || '—' }}</span>
          </div>
        </div>
      </div>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { http } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import Spinner from '../components/Spinner.vue'
import { showToast } from '../toast'

interface LogRow {
  ID: number
  SN: string
  TAG: string
  TYPE: string
  CAT: string
  ACTION: string
  ACTION_LABEL: string
  TIME: string
}

interface LogDetail extends LogRow {
  DETAIL: string
}

const ACTION_META: Record<string, { label: string; cls: string; icon: string }> = {
  add: { label: '添加资产', cls: 'ok', icon: '<path d="M12 5v14M5 12h14" />' },
  update: { label: '修改资产', cls: 'info', icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />' },
  delete: { label: '删除资产', cls: 'danger', icon: '<path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />' },
  import: { label: '批量导入', cls: 'info', icon: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />' },
  batch: { label: '批量修改', cls: 'info', icon: '<path d="M12 2L2 7l10 5 10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />' },
  lost: { label: '丢失登记', cls: 'warn', icon: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />' },
  recover: { label: '找回恢复', cls: 'ok', icon: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />' },
  close: { label: '办结记录', cls: 'ok', icon: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />' }
}

const logs = ref<LogRow[]>([])
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const totalPages = ref(1)
const ready = ref(false)
const loadError = ref('')
const detailOpen = ref(false)
const detail = ref<LogDetail | null>(null)

function metaOf(action: string) {
  return ACTION_META[action] || null
}

async function loadLogs() {
  try {
    const { data } = await http.get('/admin/logs', {
      params: { page: page.value, limit: pageSize.value }
    })
    logs.value = data.logs || []
    total.value = data.total || 0
    totalPages.value = data.totalPages || 1
    page.value = data.page || 1
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '日志加载失败，请稍后重试'
    ready.value = true
  }
}

function reload() {
  ready.value = false
  loadLogs()
}

function goPage(p: number) {
  if (p < 1 || p > totalPages.value) return
  page.value = p
  loadLogs()
}

async function viewDetail(row: LogRow) {
  try {
    const { data } = await http.get(`/admin/logs/${row.ID}`)
    detail.value = data
    detailOpen.value = true
  } catch (e: any) {
    showToast(e.response?.data?.message || '日志详情加载失败', { type: 'error' })
  }
}

onMounted(loadLogs)
</script>

<style scoped>
.table-wrap th,
.table-wrap td {
  text-align: center;
}
.table-wrap .cell-actions {
  justify-content: center;
}

.log-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  border: 1px solid transparent;
}

.log-badge.ok {
  color: var(--success-text);
  background: var(--success-bg);
  border-color: var(--success-border);
}
.log-badge.info {
  color: var(--primary-hover);
  background: var(--primary-soft);
  border-color: rgba(56, 189, 248, 0.35);
}
.log-badge.warn {
  color: var(--warning-text);
  background: rgba(251, 191, 36, 0.12);
  border-color: rgba(251, 191, 36, 0.35);
}
.log-badge.danger {
  color: var(--danger-text);
  background: var(--danger-soft);
  border-color: var(--danger-border);
}
html[data-theme='light'] .log-badge.info {
  color: var(--primary);
  border-color: rgba(14, 165, 233, 0.3);
}

.state-row td {
  text-align: center;
  padding: 44px 24px;
  border-bottom: 0;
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

.detail-modal { max-width: 560px; }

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

.modal-body { padding: 18px 20px; }

.detail-row {
  display: flex;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid var(--hairline);
}
.detail-row:last-child { border-bottom: none; }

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
.detail-row.detail-note { align-items: flex-start; }
.note-text {
  white-space: pre-wrap;
  line-height: 1.7;
  color: var(--ink-muted);
  font-size: 13.5px;
}
</style>
