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
          <input v-model="query" class="input search-input" placeholder="搜索 ID / SN / TAG / TYPE / 备注…" />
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
                  <button class="btn btn-ghost btn-sm" @click="openEdit(row)">修改</button>
                  <button class="btn btn-danger btn-sm" @click="remove(row)">删除</button>
                </div>
              </td>
            </tr>
            <tr v-if="!devices.length">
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
            <input v-model="form.TAG" class="input" placeholder="请输入 TAG" />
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
            <textarea v-model="form.NOTE" class="input"></textarea>
          </div>
          <div class="field field-area">
            <div class="field-head">
              <label class="field-label">N1</label>
              <label class="switch">
                <input type="checkbox" v-model="form.SHOW_N1" :true-value="1" :false-value="0" />
                <span class="switch-track"><span class="switch-thumb"></span></span>
                <span class="switch-text">展示</span>
              </label>
            </div>
            <textarea v-model="form.N1" class="input"></textarea>
          </div>
          <div class="field field-area">
            <div class="field-head">
              <label class="field-label">N2</label>
              <label class="switch">
                <input type="checkbox" v-model="form.SHOW_N2" :true-value="1" :false-value="0" />
                <span class="switch-track"><span class="switch-thumb"></span></span>
                <span class="switch-text">展示</span>
              </label>
            </div>
            <textarea v-model="form.N2" class="input"></textarea>
          </div>
        </div>
        </div>
        <p v-if="formError" class="form-error">{{ formError }}</p>
        <div class="modal-actions">
          <button type="button" class="btn" @click="modalOpen = false">取消</button>
          <button class="btn btn-primary" type="submit">保存</button>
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
          <SelectDropdown v-model="batchForm.cat" :options="batchCatOptions" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" @click="batchOpen = false">取消</button>
          <button class="btn btn-primary" type="submit">确定修改</button>
        </div>
      </form>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { http, type Device } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import SelectDropdown from '../components/SelectDropdown.vue'
import MonthPicker from '../components/MonthPicker.vue'
import { showToast } from '../toast'

const devices = ref<Device[]>([])
const columns = ref<string[]>([])
const categories = ref<string[]>([])
const typeCategories = ref<string[]>([])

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
const query = ref('')
const appliedFilters = ref({ cat: '', type: '', time: '' })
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
const modalOpen = ref(false)
const editing = ref<Device | null>(null)
const formError = ref('')
const tried = ref(false)
const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i))
const letterOptions = letters.map((l) => ({ label: l, value: l }))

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
  typeCategories.value = (data.categories as { name: string }[]).map((c) => c.name)
}

async function loadDevices() {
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
  if (page.value === 1) {
    await nextTick()
    autoFitLimit()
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
  const fit = Math.max(1, Math.floor((wrap.clientHeight - headerHeight) / rowHeight))
  if (fit !== pageSize.value) {
    pageSize.value = fit
    page.value = 1
    loadDevices()
  }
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
  }
}

async function remove(row: Device) {
  if (!confirm('确定删除该资产？')) return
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

const allSelected = computed(() => devices.value.length > 0 && selectedIds.value.length === devices.value.length)
const someSelected = computed(() => selectedIds.value.length > 0 && selectedIds.value.length < devices.value.length)

function toggleAll(e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  selectedIds.value = checked ? devices.value.map((d) => d.ID) : []
}

function openBatch() {
  batchForm.value = { STATUS: '', TYPE: '', cat: '' }
  batchOpen.value = true
}

async function saveBatch() {
  const payload: Record<string, unknown> = { ids: [...selectedIds.value] }
  if (batchForm.value.STATUS !== '') payload.STATUS = Number(batchForm.value.STATUS)
  if (batchForm.value.TYPE !== '') payload.TYPE = batchForm.value.TYPE
  if (batchForm.value.cat) payload.cat = batchForm.value.cat
  if (Object.keys(payload).length === 1) return
  try {
    await http.post('/admin/devices/batch-update', payload)
    const count = selectedIds.value.length
    batchOpen.value = false
    selectedIds.value = []
    showToast(`已批量更新 ${count} 项资产`)
    loadDevices()
  } catch (e: any) {
    showToast(e.response?.data?.message || '批量修改失败，请稍后重试', { type: 'error' })
  }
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

onMounted(() => {
  loadDevices()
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

.sd-drop-enter-active, .sd-drop-leave-active { transition: opacity 120ms ease, transform 120ms ease; }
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
:deep(.cell-actions) { justify-content: center; }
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
@media (max-width: 760px) {
  .modal-grid { grid-template-columns: 1fr; }
}
</style>