<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>资产列表</h2>
        </div>
        <button class="btn btn-primary" @click="openAdd">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          添加资产
        </button>
      </div>

      <div class="toolbar">
        <form class="search-form" @submit.prevent="search">
          <input v-model="query" class="input search-input" maxlength="100" placeholder="搜索 ID / SN / TAG / TYPE / 备注…" />
          <button class="btn btn-primary" type="submit">搜索</button>
          <button class="btn btn-ghost" type="button" @click="clearFilters">清除</button>
          <div ref="filterWrap" class="filter-wrap">
            <button type="button" class="btn" :class="{ 'btn-active': activeFilterCount }" @click="openFilterPanel">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>
              筛选{{ activeFilterCount ? `（${activeFilterCount}）` : '' }}
            </button>
            <Transition name="sd-drop">
              <div v-if="filterOpen" class="filter-panel" @click.stop>
                <div class="field">
                  <label class="field-label">标签类别</label>
                  <SelectDropdown v-model="filterDraft.cat" :options="filterCatOptions" />
                </div>
                <div class="field">
                  <label class="field-label">类别</label>
                  <SelectDropdown v-model="filterDraft.type" :options="filterTypeOptions" />
                </div>
                <div class="field">
                  <label class="field-label">登记时间</label>
                  <MonthPicker v-model="filterDraft.time" placeholder="全部" clearable />
                </div>
                <div class="filter-actions">
                  <button type="button" class="btn btn-ghost btn-sm" @click="resetFilters">重置</button>
                  <button type="button" class="btn btn-primary btn-sm" @click="applyFilters">应用</button>
                </div>
              </div>
            </Transition>
          </div>
        </form>
        <button class="btn" @click="openImportExport">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
          导入 / 导出
        </button>
        <button class="btn" :disabled="!selectedIds.length" @click="openBatch">批量修改{{ selectedIds.length ? `（${selectedIds.length}）` : '' }}</button>
        <span class="count">共 {{ total }} 条</span>
      </div>

      <div ref="tableWrap" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="th-check"><input type="checkbox" :checked="allSelected" :indeterminate="someSelected" @change="toggleAll" aria-label="全选" /></th>
              <th v-for="col in columns" :key="col">
                <button class="th-sort" @click="toggleSort(col)">
                  {{ col }}
                  <span v-if="sort === col" class="sort-arrow">{{ dir === 'asc' ? '↑' : '↓' }}</span>
                </button>
              </th>
              <th class="th-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!devices.length && !ready" ref="measureRow" class="measure-row is-hidden" aria-hidden="true">
              <td class="td-check"><input type="checkbox" disabled aria-hidden="true" tabindex="-1" /></td>
              <td v-for="col in measureColumns" :key="col" :class="{ mono: col === 'ID' || col === 'SN' }">
                <span v-if="col === 'STATUS'" class="status registered"><span class="dot"></span>已登记</span>
                <template v-else>—</template>
              </td>
              <td>
                <div class="cell-actions">
                  <span class="btn-tooltip-wrap"><button class="btn btn-ghost btn-sm" disabled>修改</button></span>
                  <span class="btn-tooltip-wrap"><button class="btn btn-danger btn-sm" disabled>删除</button></span>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length && !ready && !loadError" class="state-row">
              <td :colspan="columns.length + 2">
                <Spinner text="正在加载资产数据…" />
              </td>
            </tr>
            <tr v-for="row in devices" :key="row.ID">
              <td class="td-check"><input type="checkbox" :value="row.ID" v-model="selectedIds" :aria-label="`选择 ${row.SN}`" /></td>
              <td v-for="col in columns" :key="col" :class="{ mono: col === 'ID' || col === 'SN' }" :title="cell(row, col)">
                <span v-if="col === 'STATUS'" class="status" :class="row.STATUS === 0 ? 'lost' : 'registered'">
                  <span class="dot"></span>{{ cell(row, col) }}
                </span>
                <template v-else>{{ cell(row, col) || '—' }}</template>
              </td>
              <td>
                <div class="cell-actions">
                  <span class="btn-tooltip-wrap" :class="{ frozen: row.STATUS === 0 }">
                    <button class="btn btn-ghost btn-sm" :disabled="row.STATUS === 0" @click="openEdit(row)">修改</button>
                    <span v-if="row.STATUS === 0" class="btn-tooltip">物品遗失暂时无法操作</span>
                  </span>
                  <span class="btn-tooltip-wrap" :class="{ frozen: row.STATUS === 0 }">
                    <button class="btn btn-danger btn-sm" :disabled="row.STATUS === 0" @click="remove(row)">删除</button>
                    <span v-if="row.STATUS === 0" class="btn-tooltip">物品遗失暂时无法操作</span>
                  </span>
                </div>
              </td>
            </tr>
            <tr v-if="loadError && ready" class="state-row">
              <td :colspan="columns.length + 2">
                <div class="state-card error-state">
                  <span class="state-icon">!</span>
                  <div class="state-body">
                    <p class="state-title">资产数据加载失败</p>
                    <p class="state-desc">{{ loadError }}</p>
                  </div>
                  <button class="btn btn-primary btn-sm" @click="reload">重试</button>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length && ready && !loadError">
              <td :colspan="columns.length + 2" class="empty">{{ query || appliedFilters.cat || appliedFilters.type || appliedFilters.time ? '未找到匹配记录' : '暂无数据' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="pagination">
        <button class="btn btn-sm" :disabled="page <= 1" @click="goPage(page - 1)">上一页</button>
        <span>第 {{ page }} / {{ totalPages }} 页</span>
        <button class="btn btn-sm" :disabled="page >= totalPages" @click="goPage(page + 1)">下一页</button>
      </div>
    </div>

    <div v-if="modalOpen" class="modal-overlay" @click.self="modalOpen = false">
      <form class="modal modal-add" @submit.prevent="save">
        <h3>{{ editing ? '修改资产' : '添加资产' }}</h3>
        <div class="modal-grid">
        <div class="modal-col-left">
          <div class="field">
            <label class="field-label">SN</label>
            <input v-model="form.SN" class="input mono" disabled />
            <span class="field-hint">{{ editing ? 'SN 生成后不可修改' : '添加时自动生成' }}</span>
          </div>
          <div v-if="!editing" class="field" :class="{ 'has-error': tried && !form.cat }">
            <label class="field-label">标签类别 <span class="req">*</span></label>
            <SelectDropdown v-model="form.cat" :options="letterOptions" placeholder="请选择" />
          </div>
          <div class="field">
            <label class="field-label">状态</label>
            <SelectDropdown v-model="form.STATUS" :options="statusOptions" />
          </div>
          <div class="field" :class="{ 'has-error': tried && !form.TYPE.trim() }">
            <label class="field-label">TYPE <span class="req">*</span></label>
            <SelectDropdown v-model="form.TYPE" :options="typeOptions" placeholder="请选择类别" />
          </div>
          <div class="field" :class="{ 'has-error': tried && !form.TAG.trim() }">
            <label class="field-label">TAG <span class="req">*</span></label>
            <input v-model="form.TAG" class="input" maxlength="255" placeholder="请输入 TAG" />
          </div>
          <div class="field" :class="{ 'has-error': tried && !form.TIME }">
            <label class="field-label">TIME <span class="req">*</span></label>
            <MonthPicker v-model="form.TIME" placeholder="请选择月份" />
          </div>
        </div>
        <div class="modal-col-right">
          <div class="field field-area">
            <div class="field-head">
              <label class="field-label">NOTE</label>
              <label class="switch">
                <input type="checkbox" v-model="form.SHOW_NOTE" :true-value="1" :false-value="0" />
                <span class="switch-track"><span class="switch-thumb"></span></span>
                <span class="switch-text">查询页展示</span>
              </label>
            </div>
            <textarea v-model="form.NOTE" class="input" maxlength="1000000"></textarea>
          </div>
          <div class="field field-area">
            <div class="field-head">
              <label class="field-label">N1</label>
              <label class="switch">
                <input type="checkbox" v-model="form.SHOW_N1" :true-value="1" :false-value="0" />
                <span class="switch-track"><span class="switch-thumb"></span></span>
                <span class="switch-text">查询页展示</span>
              </label>
            </div>
            <textarea v-model="form.N1" class="input" maxlength="1000000"></textarea>
          </div>
          <div class="field field-area">
            <div class="field-head">
              <label class="field-label">N2</label>
              <label class="switch">
                <input type="checkbox" v-model="form.SHOW_N2" :true-value="1" :false-value="0" />
                <span class="switch-track"><span class="switch-thumb"></span></span>
                <span class="switch-text">查询页展示</span>
              </label>
            </div>
            <textarea v-model="form.N2" class="input" maxlength="1000000"></textarea>
          </div>
        </div>
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>
        <div class="modal-actions">
          <button type="button" class="btn" :disabled="saving" @click="modalOpen = false">取消</button>
          <button class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </form>
    </div>

    <div v-if="batchOpen" class="modal-overlay" @click.self="batchOpen = false">
      <form class="modal" @submit.prevent="saveBatch">
        <h3>批量修改（{{ selectedIds.length }} 项）</h3>
        <div class="field">
          <label class="field-label">状态</label>
          <SelectDropdown v-model="batchForm.STATUS" :options="batchStatusOptions" />
        </div>
        <div class="field">
          <label class="field-label">TYPE</label>
          <SelectDropdown v-model="batchForm.TYPE" :options="batchTypeOptions" />
        </div>
        <div class="field">
          <label class="field-label">标签类别</label>
          <SelectDropdown v-model="batchForm.cat" :options="batchCatOptions" :disabled="hasLostSelected" />
          <p v-if="hasLostSelected" class="field-hint">所选资产包含丢失资产，无法修改标签类别</p>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" :disabled="batchSaving" @click="batchOpen = false">取消</button>
          <button class="btn btn-primary" type="submit" :disabled="batchSaving">{{ batchSaving ? '修改中…' : '确定修改' }}</button>
        </div>
      </form>
    </div>

    <div v-if="importExportOpen" class="modal-overlay" @click.self="closeImportExport">
      <div class="modal modal-import-export">
        <div class="modal-head">
          <h3>导入 / 导出</h3>
          <button type="button" class="btn btn-ghost btn-sm" @click="closeImportExport">关闭</button>
        </div>

        <section class="io-section">
          <div class="io-title">导出设置</div>
          <div class="io-grid">
            <div class="field">
              <label class="field-label">导出格式</label>
              <SelectDropdown v-model="exportFormat" :options="exportFormatOptions" />
            </div>
            <div class="field">
              <label class="field-label">导出范围</label>
              <SelectDropdown v-model="exportScope" :options="exportScopeOptions" />
            </div>
          </div>
          <div class="io-actions">
            <button class="btn btn-primary" :disabled="exportBusy" @click="runExport">
              {{ exportBusy ? '导出中…' : '开始导出' }}
            </button>
          </div>
        </section>

        <section class="io-section">
          <div class="io-title">导入资产</div>
          <div
            class="dropzone"
            :class="{ 'drag-active': dragActive }"
            @dragover.prevent="dragActive = true"
            @dragleave.prevent="dragActive = false"
            @drop.prevent="handleDrop"
            @click="fileInput?.click()"
          >
            <input ref="fileInput" type="file" accept=".xlsx,.xls,.csv" class="visually-hidden" @change="handleFile" />
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            <div class="dropzone-text">拖拽文件到这里，或点击选择文件</div>
            <div class="dropzone-hint">支持 .xlsx / .xls / .csv，单次最多 5000 行</div>
          </div>

          <div v-if="pendingImportRows.length" class="io-grid import-category-grid">
            <div class="field">
              <label class="field-label">导入类别</label>
              <SelectDropdown v-model="importCategory" :options="importCategoryOptions" />
            </div>
          </div>

          <div class="io-actions import-actions">
            <button class="btn btn-primary" :disabled="!pendingImportRows.length || !importCategory || importBusy" @click.stop="uploadImport">
              {{ importBusy ? '导入中…' : '开始导入' }}
            </button>
            <button class="btn" :disabled="importBusy" @click.stop="downloadTemplate">下载导入模板</button>
            <button class="btn btn-ghost" :disabled="importBusy" @click.stop="resetImport">清空</button>
          </div>

          <div v-if="importProgress > 0 && importProgress < 100" class="progress-wrap">
            <div class="progress-bar"><span :style="{ transform: `scaleX(${importProgress / 100})` }"></span></div>
            <div class="progress-text">{{ importPhase }}</div>
          </div>
          <p v-if="importMessage" class="import-message" :class="importMessageType">{{ importMessage }}</p>
        </section>
      </div>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { http, type Device } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import SelectDropdown from '../components/SelectDropdown.vue'
import MonthPicker from '../components/MonthPicker.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'
import Spinner from '../components/Spinner.vue'

const devices = ref<Device[]>([])
const columns = ref<string[]>([])
const measureColumns = ['ID', 'SN', '标签类别', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2']
const categories = ref<string[]>([])
const typeCategories = ref<string[]>([])
const categoryCodeMap = ref<Map<string, string>>(new Map())

const filterCatOptions = computed(() => [
  { label: '全部', value: '' },
  ...categories.value.map((c) => ({ label: c, value: c }))
])
const filterTypeOptions = computed(() => [
  { label: '全部', value: '' },
  ...typeCategories.value.map((c) => ({ label: c, value: c }))
])

const activeFilterCount = computed(
  () => (appliedFilters.value.cat ? 1 : 0) + (appliedFilters.value.type ? 1 : 0) + (appliedFilters.value.time ? 1 : 0)
)
const statusOptions = [
  { label: '已登记', value: 1 },
  { label: '丢失', value: 0 }
]
const batchStatusOptions = [
  { label: '保持不变', value: '' },
  { label: '已登记', value: '1' },
  { label: '丢失', value: '0' }
]
const batchTypeOptions = computed(() => [
  { label: '保持不变', value: '' },
  ...typeCategories.value.map((c) => ({ label: c, value: c }))
])
const batchCatOptions = computed(() => [
  { label: '保持不变', value: '' },
  ...letters.map((l) => ({ label: l, value: l }))
])
const typeOptions = computed(() => {
  const set = new Set<string>(typeCategories.value)
  if (form.value.TYPE && !set.has(form.value.TYPE)) set.add(form.value.TYPE)
  return [...set].map((c) => ({ label: c, value: c }))
})
const route = useRoute()
const query = ref('')
const appliedFilters = ref({ cat: '', type: '', time: '' })

watch(
  () => route.query.q,
  (q) => {
    const v = typeof q === 'string' ? q : ''
    if (v !== query.value) {
      query.value = v
      page.value = 1
      loadDevices()
    }
  }
)
const filterDraft = ref({ cat: '', type: '', time: '' })
const filterOpen = ref(false)

const filterWrap = ref<HTMLElement | null>(null)
const sort = ref('ID')
const dir = ref<'asc' | 'desc'>('asc')
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const totalPages = ref(1)
const tableWrap = ref<HTMLElement | null>(null)
const measureRow = ref<HTMLElement | null>(null)
const ready = ref(false)
const loadError = ref('')
const modalOpen = ref(false)
const editing = ref<Device | null>(null)
const saving = ref(false)
const formError = ref('')
const tried = ref(false)
const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
const letterOptions = letters.map((l) => ({ label: l, value: l }))

const importExportOpen = ref(false)
const exportBusy = ref(false)
const exportFormat = ref<'xlsx' | 'csv'>('xlsx')
const exportScope = ref<'filtered' | 'selected'>('filtered')
const importBusy = ref(false)
const importProgress = ref(0)
const importPhase = ref('')
const importMessage = ref('')
const importMessageType = ref<'error' | 'success'>('success')
const dragActive = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const importCategory = ref('')
const pendingImportRows = ref<Record<string, unknown>[]>([])

const importHeaders = ['TAG', 'TYPE', 'TIME', 'NOTE', 'N1', 'N2']
const requiredImportHeaders = ['TAG', 'TYPE', 'TIME', 'NOTE', 'N1', 'N2']
const timePattern = /^\d{4}-(0[1-9]|1[0-2])$/
const importCategoryOptions = letters.map((letter) => ({ label: letter, value: letter }))
const exportFormatOptions = [
  { label: 'Excel（.xlsx）', value: 'xlsx' },
  { label: 'CSV（.csv）', value: 'csv' }
]
const exportScopeOptions = computed(() => {
  const options = [{ label: '当前筛选结果', value: 'filtered' }]
  if (selectedIds.value.length) {
    options.unshift({ label: `已选 ${selectedIds.value.length} 项`, value: 'selected' })
  }
  return options
})

const form = ref({
  ID: 0,
  SN: '',
  cat: 'A',
  STATUS: 1,
  TYPE: '',
  TAG: '',
  TIME: '',
  NOTE: '',
  N1: '',
  N2: '',
  SHOW_NOTE: 1,
  SHOW_N1: 1,
  SHOW_N2: 1
})

function cell(row: Device, col: string): string {
  if (col === 'STATUS') {
    return row.STATUS === 0 ? '丢失' : '已登记'
  }
  const value = (row as unknown as Record<string, unknown>)[col]
  return value == null ? '' : String(value)
}

async function loadTypeCategories() {
  const { data } = await http.get('/admin/categories')
  const items = data.categories as { name: string; code: string }[]
  typeCategories.value = items.map((c) => c.name)
  categoryCodeMap.value = new Map(items.map((c) => [c.code, c.name]))
}

async function loadDevices() {
  try {
    const { data } = await http.get('/admin/devices', {
      params: {
        page: page.value,
        limit: pageSize.value,
        q: query.value,
        cat: appliedFilters.value.cat,
        type: appliedFilters.value.type,
        time: appliedFilters.value.time,
        sort: sort.value,
        dir: dir.value
      }
    })
    devices.value = data.devices
    columns.value = data.columns
    categories.value = data.categories
    total.value = data.total
    totalPages.value = data.totalPages
    page.value = data.page
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '加载失败，请稍后重试'
    ready.value = true
  }
}

function reload() {
  ready.value = false
  loadError.value = ''
  loadDevices()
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

function search() {
  page.value = 1
  loadDevices()
}

function clearFilters() {
  query.value = ''
  appliedFilters.value = { cat: '', type: '', time: '' }
  filterDraft.value = { cat: '', type: '', time: '' }
  page.value = 1
  loadDevices()
}

function toggleSort(col: string) {
  if (sort.value === col) {
    dir.value = dir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sort.value = col
    dir.value = 'asc'
  }
  loadDevices()
}

function goPage(p: number) {
  page.value = p
  loadDevices()
}

function openAdd() {
  editing.value = null
  form.value = { ID: 0, SN: '', cat: '', STATUS: 1, TYPE: '', TAG: '', TIME: '', NOTE: '', N1: '', N2: '', SHOW_NOTE: 1, SHOW_N1: 1, SHOW_N2: 1 }
  formError.value = ''
  tried.value = false
  modalOpen.value = true
}

function openEdit(row: Device) {
  editing.value = row
  form.value = { ID: row.ID, SN: row.SN, cat: row.SN.charAt(1) || '', STATUS: row.STATUS, TYPE: row.TYPE, TAG: row.TAG, TIME: row.TIME, NOTE: row.NOTE, N1: row.N1, N2: row.N2, SHOW_NOTE: row.SHOW_NOTE === 0 ? 0 : 1, SHOW_N1: row.SHOW_N1 === 0 ? 0 : 1, SHOW_N2: row.SHOW_N2 === 0 ? 0 : 1 }
  formError.value = ''
  tried.value = false
  modalOpen.value = true
}

async function save() {
  if (saving.value) return
  tried.value = true
  const missing: string[] = []
  if (!form.value.TAG.trim()) missing.push('TAG')
  if (!form.value.cat) missing.push('标签类别')
  if (!form.value.TYPE.trim()) missing.push('TYPE')
  if (!form.value.TIME) missing.push('TIME')
  if (missing.length) {
    formError.value = `请填写必填项：${missing.join('、')}`
    return
  }
  saving.value = true
  formError.value = ''
  let savedSn = ''
  try {
    if (editing.value) {
      await http.put(`/admin/devices/${editing.value.ID}`, form.value)
      savedSn = form.value.SN
    } else {
      const { data } = await http.post('/admin/devices', form.value)
      savedSn = data.SN
    }
    modalOpen.value = false
    showToast(editing.value ? `资产 ${savedSn} 已更新` : `资产 ${savedSn} 已添加`)
    loadDevices()
    loadTypeCategories()
  } catch (e: any) {
    showToast(e.response?.data?.message || '保存失败，请稍后重试', { type: 'error' })
  } finally {
    saving.value = false
  }
}

async function remove(row: Device) {
  const ok = await confirmDialog({
    title: '删除资产',
    message: `确定删除资产 ${row.SN}？\n删除后不可恢复。`,
    confirmText: '删除',
    danger: true
  })
  if (!ok) return
  try {
    await http.delete(`/admin/devices/${row.ID}`)
    showToast(`资产 ${row.SN} 已删除`)
    loadDevices()
  } catch (e: any) {
    showToast(e.response?.data?.message || '删除失败，请稍后重试', { type: 'error' })
  }
}

const selectedIds = ref<number[]>([])
const batchOpen = ref(false)
const batchForm = ref({ STATUS: '', TYPE: '', cat: '' })
const batchSaving = ref(false)

const allSelected = computed(() => devices.value.length > 0 && selectedIds.value.length === devices.value.length)
const someSelected = computed(() => selectedIds.value.length > 0 && selectedIds.value.length < devices.value.length)
const hasLostSelected = computed(() =>
  devices.value.some((d) => d.STATUS === 0 && selectedIds.value.includes(d.ID))
)

function toggleAll(e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  selectedIds.value = checked ? devices.value.map((d) => d.ID) : []
}

function openBatch() {
  batchForm.value = { STATUS: '', TYPE: '', cat: '' }
  batchOpen.value = true
}

async function saveBatch() {
  if (batchSaving.value) return
  batchSaving.value = true
  try {
    if (batchForm.value.cat && hasLostSelected.value) {
      showToast('所选资产包含丢失状态资产，无法批量修改标签类别', { type: 'error' })
      return
    }
    const payload: Record<string, unknown> = { ids: [...selectedIds.value] }
    if (batchForm.value.STATUS !== '') payload.STATUS = Number(batchForm.value.STATUS)
    if (batchForm.value.TYPE !== '') payload.TYPE = batchForm.value.TYPE
    if (batchForm.value.cat) payload.cat = batchForm.value.cat
    if (Object.keys(payload).length === 1) return
    await http.post('/admin/devices/batch-update', payload)
    const count = selectedIds.value.length
    batchOpen.value = false
    selectedIds.value = []
    showToast(`已批量更新 ${count} 项资产`)
    loadDevices()
  } catch (e: any) {
    showToast(e.response?.data?.message || '批量修改失败，请稍后重试', { type: 'error' })
  } finally {
    batchSaving.value = false
  }
}

function openImportExport() {
  exportScope.value = selectedIds.value.length ? 'selected' : 'filtered'
  resetImport()
  importExportOpen.value = true
}

function closeImportExport() {
  if (importBusy.value || exportBusy.value) return
  importExportOpen.value = false
  resetImport()
}

function resetImport() {
  importProgress.value = 0
  importPhase.value = ''
  importMessage.value = ''
  importMessageType.value = 'success'
  dragActive.value = false
  importCategory.value = ''
  pendingImportRows.value = []
  if (fileInput.value) fileInput.value.value = ''
}

function importFail(message: string) {
  importProgress.value = 0
  importPhase.value = '分析失败'
  importMessage.value = message
  importMessageType.value = 'error'
  showToast(message, { type: 'error' })
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function timestamp() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

function toCsv(columns: string[], rows: Record<string, unknown>[]) {
  const cell = (value: unknown) => {
    const text = String(value ?? '')
    const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return `"${safeText.replace(/"/g, '""')}"`
  }
  return [columns, ...rows.map((row) => columns.map((col) => row[col]))]
    .map((line) => line.map(cell).join(','))
    .join('\r\n')
}

async function runExport() {
  exportBusy.value = true
  try {
    const params: Record<string, unknown> = {
      q: query.value,
      cat: appliedFilters.value.cat,
      type: appliedFilters.value.type,
      time: appliedFilters.value.time,
      sort: sort.value,
      dir: dir.value,
      format: 'json'
    }
    if (exportScope.value === 'selected' && selectedIds.value.length) {
      params.ids = selectedIds.value.join(',')
    }
    const { data } = await http.get('/admin/devices/export', { params })
    const columns = data.columns as string[]
    const rows = data.rows as Record<string, unknown>[]
    const filename = `assets-${timestamp()}`
    if (exportFormat.value === 'csv') {
      downloadBlob(new Blob(['\uFEFF' + toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`)
    } else {
      const XLSX = await import('xlsx')
      const worksheet = XLSX.utils.json_to_sheet(rows, { header: columns })
      worksheet['!cols'] = columns.map((col) => ({ wch: Math.max(12, col.length + 6) }))
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, '资产导出')
      XLSX.writeFile(workbook, `${filename}.xlsx`)
    }
    showToast(`已导出 ${rows.length} 条资产`)
  } catch (e: any) {
    showToast(e.response?.data?.message || '导出失败，请稍后重试', { type: 'error' })
  } finally {
    exportBusy.value = false
  }
}

async function downloadTemplate() {
  await loadTypeCategories()
  if (!categoryCodeMap.value.size) {
    showToast('暂无类别，请先创建类别后再下载模板', { type: 'error' })
    return
  }
  const firstCategoryCode = Array.from(categoryCodeMap.value.keys()).sort()[0] || '01'
  const sample = ['示例标签', firstCategoryCode, '2026-03', '示例备注', 'N1示例', 'N2示例']
  const XLSX = await import('xlsx')
  const worksheet = XLSX.utils.aoa_to_sheet([importHeaders, sample])
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
  for (let row = range.s.r; row <= range.e.r; row++) {
    for (let col = range.s.c; col <= range.e.c; col++) {
      const address = XLSX.utils.encode_cell({ r: row, c: col })
      const cell = worksheet[address]
      if (cell) {
        cell.t = 's'
        cell.v = String(cell.v ?? '')
      }
    }
  }
  worksheet['!cols'] = importHeaders.map((header, index) => ({ wch: index < 2 ? 12 : Math.max(12, header.length + 8) }))
  const categoryRows = Array.from(categoryCodeMap.value.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, name]) => [code, name])
  const categorySheet = XLSX.utils.aoa_to_sheet([['识别码', '类别名称'], ...categoryRows])
  const categoryRange = XLSX.utils.decode_range(categorySheet['!ref'] || 'A1')
  for (let row = categoryRange.s.r; row <= categoryRange.e.r; row++) {
    for (let col = categoryRange.s.c; col <= categoryRange.e.c; col++) {
      const address = XLSX.utils.encode_cell({ r: row, c: col })
      const cell = categorySheet[address]
      if (cell) {
        cell.t = 's'
        cell.v = String(cell.v ?? '')
      }
    }
  }
  categorySheet['!cols'] = [{ wch: 10 }, { wch: 24 }]
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, '资产导入模板')
  XLSX.utils.book_append_sheet(workbook, categorySheet, '类别识别码')
  XLSX.writeFile(workbook, '资产导入模板.xlsx')
}

function handleDrop(event: DragEvent) {
  dragActive.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) void analyzeImportFile(file)
}

function handleFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) void analyzeImportFile(file)
  target.value = ''
}

async function analyzeImportFile(file: File) {
  if (importBusy.value) return
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
    importFail('仅支持 .xlsx / .xls / .csv 文件')
    return
  }
  if (file.size > 10 * 1024 * 1024) {
    importFail('文件不能超过 10MB')
    return
  }

  importBusy.value = true
  importCategory.value = ''
  pendingImportRows.value = []
  importMessage.value = ''
  importProgress.value = 5
  importPhase.value = '正在读取文件…'
  try {
    await new Promise((resolve) => setTimeout(resolve, 20))
    const buffer = await file.arrayBuffer()
    importProgress.value = 30
    importPhase.value = '正在解析表格…'
    await new Promise((resolve) => setTimeout(resolve, 20))

    const XLSX = await import('xlsx')
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    if (!sheet) throw new Error('文件中没有可读取的工作表')
    const matrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' })
    importProgress.value = 55
    importPhase.value = '正在校验格式…'
    await new Promise((resolve) => setTimeout(resolve, 20))

    await loadTypeCategories()
    const result = validateImportMatrix(matrix)
    if (result.errors.length) {
      const first = result.errors[0]
      importFail(`第 ${first.row} 行：${first.message}${result.errors.length > 1 ? `（共 ${result.errors.length} 个问题）` : ''}`)
      return
    }

    pendingImportRows.value = result.rows
    importProgress.value = 70
    importPhase.value = '文件分析完成，请选择类别并开始导入'
    importMessage.value = `已读取 ${result.rows.length} 行数据，请选择导入类别`
    importMessageType.value = 'success'
  } catch (e: any) {
    const message = e.response?.data?.message || '导入失败，请检查文件格式后重试'
    importFail(message)
  } finally {
    importBusy.value = false
  }
}

async function uploadImport() {
  if (!pendingImportRows.value.length) {
    importFail('请先选择并解析导入文件')
    return
  }
  if (!/^[A-Z]$/.test(importCategory.value)) {
    importFail('请选择导入类别')
    return
  }

  importBusy.value = true
  importProgress.value = 80
  importPhase.value = '正在上传到数据库…'
  importMessage.value = ''
  try {
    const { data } = await http.post('/admin/devices/import', {
      cat: importCategory.value,
      rows: pendingImportRows.value
    })
    importProgress.value = 100
    importPhase.value = '导入完成'
    importMessage.value = `成功导入 ${data.imported} 条资产`
    importMessageType.value = 'success'
    showToast(`成功导入 ${data.imported} 条资产`)
    await loadDevices()
    await loadTypeCategories()
    setTimeout(() => {
      importExportOpen.value = false
      resetImport()
    }, 700)
  } catch (e: any) {
    const message = e.response?.data?.message || '导入失败，请检查文件格式后重试'
    importFail(message)
  } finally {
    importBusy.value = false
  }
}

function validateImportMatrix(matrix: any[][]): { rows: Record<string, unknown>[]; errors: { row: number; message: string }[] } {
  const errors: { row: number; message: string }[] = []
  const header = (matrix[0] || []).map((cell) => String(cell ?? '').trim())
  if (!header.length) {
    errors.push({ row: 1, message: '文件缺少表头' })
    return { rows: [], errors }
  }
  const duplicateHeader = header.find((name, index) => name && header.indexOf(name) !== index)
  if (duplicateHeader) {
    errors.push({ row: 1, message: `表头重复：${duplicateHeader}` })
    return { rows: [], errors }
  }
  const missingHeaders = requiredImportHeaders.filter((name) => !header.includes(name))
  if (missingHeaders.length) {
    errors.push({ row: 1, message: `缺少必需列：${missingHeaders.join('、')}` })
    return { rows: [], errors }
  }

  const dataRows = matrix.slice(1)
  const nonEmptyRows = dataRows.filter((row) => row.some((cell) => String(cell ?? '').trim() !== ''))
  if (!nonEmptyRows.length) {
    errors.push({ row: 2, message: '没有可导入的数据行' })
    return { rows: [], errors }
  }
  if (nonEmptyRows.length > 5000) {
    errors.push({ row: 2, message: '单次最多导入 5000 行' })
    return { rows: [], errors }
  }

  const rows: Record<string, unknown>[] = []
  dataRows.forEach((row, index) => {
    if (!row.some((cell) => String(cell ?? '').trim() !== '')) return
    const rowNumber = index + 2
    const record: Record<string, unknown> = {}
    header.forEach((name, col) => {
      if (name) record[name] = row[col]
    })

    const text = (value: unknown) => String(value ?? '').trim()
    const tag = text(record.TAG)
    if (!tag) errors.push({ row: rowNumber, message: 'TAG 不能为空' })
    if (tag.length > 255) errors.push({ row: rowNumber, message: 'TAG 长度不能超过 255 个字符' })

    const rawTypeCode = text(record.TYPE)
    const typeCode = /^\d{1,2}$/.test(rawTypeCode) ? rawTypeCode.padStart(2, '0') : rawTypeCode
    if (!/^\d{2}$/.test(typeCode)) {
      errors.push({ row: rowNumber, message: 'TYPE 必须填写两位类别识别码' })
    } else if (!categoryCodeMap.value.has(typeCode)) {
      errors.push({ row: rowNumber, message: `TYPE 识别码 ${typeCode} 不存在` })
    }

    const time = text(record.TIME)
    if (!timePattern.test(time)) errors.push({ row: rowNumber, message: 'TIME 格式必须为 YYYY-MM，且月份在 01-12 之间' })

    const note = text(record.NOTE)
    const n1 = text(record.N1)
    const n2 = text(record.N2)
    if (note.length > 1000000) errors.push({ row: rowNumber, message: 'NOTE 长度超出限制' })
    if (n1.length > 1000000) errors.push({ row: rowNumber, message: 'N1 长度超出限制' })
    if (n2.length > 1000000) errors.push({ row: rowNumber, message: 'N2 长度超出限制' })

    record.TAG = tag
    record.TYPE = typeCode
    record.TIME = time
    record.NOTE = note
    record.N1 = n1
    record.N2 = n2
    rows.push(record)
  })

  return { rows, errors }
}

function openFilterPanel() {
  filterDraft.value = { ...appliedFilters.value }
  filterOpen.value = !filterOpen.value
}

function applyFilters() {
  appliedFilters.value = { ...filterDraft.value }
  filterOpen.value = false
  page.value = 1
  loadDevices()
}

function resetFilters() {
  filterDraft.value = { cat: '', type: '', time: '' }
  appliedFilters.value = { cat: '', type: '', time: '' }
  filterOpen.value = false
  page.value = 1
  loadDevices()
}

function onFilterDocClick(e: MouseEvent) {
  if (filterWrap.value && !filterWrap.value.contains(e.target as Node)) {
    filterOpen.value = false
  }
}

onMounted(async () => {
  await nextTick()
  autoFitLimit()
  if (typeof route.query.q === 'string' && route.query.q) {
    query.value = route.query.q
  }
  await loadDevices()
  loadTypeCategories()
  document.addEventListener('click', onFilterDocClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onFilterDocClick)
})
</script>

<style scoped>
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
.status.registered { color: var(--success-text); }
.status.registered .dot { background: var(--success); }
.status.lost { color: var(--danger-text); }
.status.lost .dot { background: var(--danger); }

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

.search-form .search-input { max-width: 340px; }

.filter-wrap { position: relative; }
.filter-wrap .btn { display: inline-flex; align-items: center; gap: 6px; }
.btn-active { color: var(--primary-hover); border-color: var(--primary-focus); background: var(--primary-soft); }

.filter-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: 230px;
  padding: 14px;
  background: var(--surface-2);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-overlay);
}
.filter-panel .field { margin-bottom: 12px; }
.filter-panel .field:last-of-type { margin-bottom: 0; }
.filter-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

.sd-drop-enter-active, .sd-drop-leave-active { transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out); }
.sd-drop-enter-from, .sd-drop-leave-to { opacity: 0; transform: translateY(-4px); }

.th-check, .td-check { width: 36px; text-align: center; }
.th-check input, .td-check input {
  width: 15px;
  height: 15px;
  accent-color: var(--primary);
  cursor: pointer;
}

.th-sort {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
  transition: color var(--transition);
}
:deep(table th), :deep(table td) { text-align: center; }
:deep(.cell-actions) { 
  justify-content: center; 
  gap: 6px;
}
:deep(.cell-actions .btn:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}
.btn-tooltip-wrap {
  position: relative;
  display: inline-flex;
}

.btn-tooltip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  padding: 5px 10px;
  border-radius: 6px;
  background: var(--ink);
  color: var(--surface-1);
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s;
}

.btn-tooltip-wrap.frozen:hover .btn-tooltip {
  opacity: 1;
}
.th-sort:hover { color: var(--ink); }
.sort-arrow { font-size: 11px; }
.th-actions { text-align: center; }

.req { color: var(--danger); margin-left: 2px; }
.form-error { font-size: 13px; color: var(--danger-text); margin: 12px 0 0; }
.has-error :deep(.input),
.has-error :deep(.sd-trigger),
.has-error :deep(.mp-trigger) { border-color: var(--danger-border) !important; }

.modal-add { width: min(960px, 94vw); }
.modal-grid {
  display: grid;
  grid-template-columns: 1fr 1.1fr;
  gap: 14px 22px;
}
.modal-grid .field { margin-bottom: 0; }
.modal-col-left,
.modal-col-right {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.modal-col-right .field-area { flex: 1; min-height: 0; }
.modal-col-right textarea {
  height: 108px;
  min-height: 0;
  flex: 1;
  resize: none;
  overflow-y: auto;
}
.field-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.switch { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; user-select: none; }
.switch input { display: none; }
.switch-track { position: relative; width: 34px; height: 19px; border-radius: 999px; background: var(--surface-3); border: 1px solid var(--hairline-strong); transition: background var(--transition), border-color var(--transition); flex: none; }
.switch-thumb { position: absolute; top: 1px; left: 1px; width: 15px; height: 15px; border-radius: 50%; background: var(--ink-tertiary); transition: transform var(--transition), background var(--transition); }
.switch input:checked + .switch-track { background: var(--primary); border-color: var(--primary); }
.switch input:checked + .switch-track .switch-thumb { transform: translateX(15px); background: #fff; }
.switch-text { font-size: 12px; color: var(--ink-subtle); white-space: nowrap; }

.modal-import-export { width: min(760px, 94vw); }
.modal-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.io-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--surface-2);
}
.io-title { font-size: 15px; font-weight: 600; }
.io-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.import-category-grid { grid-template-columns: minmax(0, 260px); }
.io-actions { display: flex; justify-content: flex-end; gap: 8px; }
.import-actions { justify-content: flex-start; }
.dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 148px;
  padding: 20px;
  border: 1px dashed var(--hairline-strong);
  border-radius: var(--radius-lg);
  background: var(--surface-1);
  color: var(--ink-subtle);
  text-align: center;
  cursor: pointer;
  transition: border-color var(--transition), background var(--transition), color var(--transition);
}
.dropzone:hover,
.dropzone.drag-active { border-color: var(--primary); background: var(--primary-soft); color: var(--ink); }
.dropzone-text { font-size: 14px; font-weight: 500; }
.dropzone-hint { font-size: 12px; color: var(--ink-subtle); }
.progress-wrap { display: flex; flex-direction: column; gap: 6px; }
.progress-bar {
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--surface-3);
}
.progress-bar span {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: var(--primary);
  transform-origin: left;
  transition: transform var(--transition);
}
.progress-text { font-size: 12px; color: var(--ink-subtle); }
.import-message { font-size: 13px; line-height: 1.5; }
.import-message.error { color: var(--danger-text); }
.import-message.success { color: var(--success-text); }
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 640px) {
  .io-grid { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .modal-grid { grid-template-columns: 1fr; }
}
.btn-tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: var(--ink);
}
</style>
