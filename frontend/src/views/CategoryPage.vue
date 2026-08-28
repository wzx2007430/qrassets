<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>类别管理</h2>
          <p class="subtitle">按类别整理资产，支持先创建空类别</p>
        </div>
        <button class="btn btn-primary" @click="openAdd">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          添加类别
        </button>
      </div>

      <div class="category-grid">
        <div v-for="item in categories" :key="item.name" class="category-card">
          <span class="accent"></span>
          <span class="code mono">ID {{ item.code }}</span>
          <span class="name mono">{{ item.name }}</span>
          <span class="count">{{ item.count }} 条资产</span>
          <div class="actions">
            <button class="btn btn-ghost btn-sm" :disabled="saving || deletingName === item.name" @click="rename(item)">重命名</button>
            <button class="btn btn-danger btn-sm" :disabled="saving || deletingName === item.name" @click="remove(item)">
              {{ deletingName === item.name ? '删除中…' : '删除' }}
            </button>
          </div>
        </div>
        <div v-if="!ready && !loadError" class="empty-card">
          <Spinner text="正在加载类别…" />
        </div>
        <div v-else-if="loadError" class="empty-card error-card">
          <p class="empty-title">类别加载失败</p>
          <p class="empty-sub">{{ loadError }}</p>
          <button class="btn btn-sm" @click="reload">重试</button>
        </div>
        <div v-else-if="!categories.length" class="empty-card">
          <p class="empty-title">暂无类别</p>
          <p class="empty-sub">点击右上角「添加类别」创建第一个分类</p>
        </div>
      </div>
    </div>

    <div v-if="modalOpen" class="modal-overlay" v-click-guard @click.self="modalOpen = false">
      <form class="modal" @submit.prevent="save">
        <h3>{{ editingName ? '重命名类别' : '添加类别' }}</h3>
        <div class="field">
          <label class="field-label">类别名称</label>
          <input v-model="name" class="input mono" maxlength="50" required placeholder="例如：A" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn" :disabled="saving" @click="modalOpen = false">取消</button>
          <button class="btn btn-primary" type="submit" :disabled="saving">{{ saving ? '保存中…' : '保存' }}</button>
        </div>
      </form>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { http, type Category } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'
import Spinner from '../components/Spinner.vue'

const categories = ref<Category[]>([])
const modalOpen = ref(false)
const name = ref('')
const editingName = ref('')
const saving = ref(false)
const deletingName = ref('')
const ready = ref(false)
const loadError = ref('')

async function load() {
  try {
    const { data } = await http.get('/admin/categories')
    categories.value = data.categories
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '类别加载失败，请稍后重试'
    ready.value = true
  }
}

function reload() {
  ready.value = false
  loadError.value = ''
  load()
}

function openAdd() {
  editingName.value = ''
  name.value = ''
  modalOpen.value = true
}

function rename(item: Category) {
  editingName.value = item.name
  name.value = item.name
  modalOpen.value = true
}

async function save() {
  if (saving.value) return
  saving.value = true
  try {
    if (editingName.value) {
      await http.put(`/admin/categories/${encodeURIComponent(editingName.value)}`, { name: name.value })
    } else {
      await http.post('/admin/categories', { name: name.value })
    }
    modalOpen.value = false
    showToast(editingName.value ? `类别「${name.value}」已重命名` : `类别「${name.value}」已添加`)
    load()
  } catch (e: any) {
    showToast(e.response?.data?.message || '保存失败，请稍后重试', { type: 'error' })
  } finally {
    saving.value = false
  }
}

async function remove(item: Category) {
  if (saving.value || deletingName.value) return
  const ok = await confirmDialog({
    title: '删除类别',
    message: `确定删除“${item.name}”？\n相关资产将变为没有类别。`,
    confirmText: '删除',
    danger: true
  })
  if (!ok) return
  deletingName.value = item.name
  try {
    await http.delete(`/admin/categories/${encodeURIComponent(item.name)}`)
    showToast(`类别「${item.name}」已删除`)
    load()
  } catch (e: any) {
    showToast(e.response?.data?.message || '删除失败，请稍后重试', { type: 'error' })
  } finally {
    deletingName.value = ''
  }
}

onMounted(load)
</script>

<style scoped>
.category-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 14px;
}

.category-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 168px;
  padding: 20px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  transition: border-color var(--transition), transform var(--transition), box-shadow var(--transition);
  animation: card-in 300ms var(--ease-out) backwards;
}
.category-card:nth-child(2) { animation-delay: 40ms; }
.category-card:nth-child(3) { animation-delay: 80ms; }
.category-card:nth-child(4) { animation-delay: 120ms; }
.category-card:nth-child(5) { animation-delay: 160ms; }
.category-card:nth-child(6) { animation-delay: 200ms; }
.category-card:hover { border-color: var(--hairline-strong); box-shadow: var(--shadow-card); }

@media (hover: hover) and (pointer: fine) {
  .category-card:hover { transform: translateY(-2px); }
}

@keyframes card-in {
  from { opacity: 0; transform: scale(0.98); }
  to { opacity: 1; transform: scale(1); }
}

.accent { width: 40px; height: 4px; border-radius: var(--radius-pill); background: var(--primary); }
.code { font-size: 12px; color: var(--ink-subtle); letter-spacing: 0.4px; }
.name { font-size: 22px; font-weight: 600; letter-spacing: -0.3px; word-break: break-all; }
.count { font-size: 13px; color: var(--ink-subtle); }

.actions { margin-top: auto; display: flex; gap: 8px; }
.actions .btn { flex: 1; }

.empty-title { font-size: 15px; font-weight: 500; color: var(--ink); }
.empty-sub { font-size: 13px; color: var(--ink-subtle); }
.empty-card.error-card { border-color: var(--danger-border); }
.empty-card.error-card .btn { margin-top: 4px; }
</style>
