<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>网站管理</h2>
          <p class="subtitle">管理网站标题与查询页联系通知</p>
        </div>
        <button class="btn btn-ghost" @click="resetForm">重置</button>
      </div>

      <div v-if="!ready && !loadError" class="card settings-card state-card">
        <Spinner text="正在加载网站设置…" />
      </div>
      <div v-else-if="loadError" class="card settings-card state-card error-card">
        <p class="state-title">网站设置加载失败</p>
        <p class="state-desc">{{ loadError }}</p>
        <button class="btn btn-primary btn-sm" @click="reloadSettings">重试</button>
      </div>
      <template v-else>

      <section class="card settings-card">
        <div class="section-title">
          <h3>网站信息</h3>
          <p>保存后，公开查询页会自动使用最新内容。</p>
        </div>
        <div class="settings-grid compact-grid">
          <div class="field">
            <label class="field-label" for="site-title">网站标题</label>
            <input id="site-title" v-model="form.site_title" class="input" maxlength="60" placeholder="请输入网站标题" />
          </div>
        </div>
      </section>

      <section class="card settings-card">
        <div class="section-title">
          <h3>通知方式</h3>
          <p>开关控制查询页是否显示对应联系按钮；关闭后即使填写了号码/邮箱也不展示。</p>
        </div>
        <div class="settings-grid">
          <div class="field">
            <label class="field-label">短信通知</label>
            <div class="toggle-row">
              <ToggleSwitch :model-value="form.enable_sms === '1'" @update:model-value="form.enable_sms = $event ? '1' : '0'" />
              <span class="toggle-text">{{ form.enable_sms === '1' ? '开启' : '关闭' }}</span>
            </div>
          </div>
          <div class="field">
            <label class="field-label">邮箱通知</label>
            <div class="toggle-row">
              <ToggleSwitch :model-value="form.enable_email === '1'" @update:model-value="form.enable_email = $event ? '1' : '0'" />
              <span class="toggle-text">{{ form.enable_email === '1' ? '开启' : '关闭' }}</span>
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="contact-phone">短信接收号码</label>
            <input id="contact-phone" v-model="form.contact_phone" class="input" maxlength="30" placeholder="例如：13800000000" />
            <p class="field-hint">对应查询页“短信联系失主”按钮。</p>
          </div>
          <div class="field">
            <label class="field-label" for="contact-email">通知邮箱</label>
            <input id="contact-email" v-model="form.contact_email" class="input" type="email" maxlength="120" placeholder="例如：service@example.com" />
            <p class="field-hint">对应查询页“邮件联系失主”按钮。</p>
          </div>
        </div>
      </section>

      <section class="card settings-card">
        <div class="section-title">
          <h3>修改密码</h3>
          <p>修改后立即生效，后台登录与查询页“恢复已登记”均使用新密码。</p>
        </div>
        <div class="settings-grid compact-grid">
          <div class="field">
            <label class="field-label" for="old-password">当前密码</label>
            <input id="old-password" v-model="passForm.oldPassword" type="password" class="input" autocomplete="current-password" placeholder="请输入当前密码" />
          </div>
          <div class="field">
            <label class="field-label" for="new-password">新密码</label>
            <input id="new-password" v-model="passForm.newPassword" type="password" class="input" autocomplete="new-password" placeholder="8-72 个字符" />
          </div>
          <div class="field">
            <label class="field-label" for="confirm-password">确认新密码</label>
            <input id="confirm-password" v-model="passForm.confirmPassword" type="password" class="input" autocomplete="new-password" placeholder="再次输入新密码" />
          </div>
          <p v-if="passError" class="form-error">{{ passError }}</p>
        </div>
        <div class="settings-actions">
          <button class="btn btn-primary" :disabled="passSaving" @click="changePassword">
            {{ passSaving ? '修改中…' : '修改密码' }}
          </button>
        </div>
      </section>

      <div class="settings-actions">
        <button class="btn btn-primary" :disabled="loading || !form.site_title.trim()" @click="saveSettings">
          {{ loading ? '保存中…' : '保存设置' }}
        </button>
      </div>
      </template>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { http, type SiteSettings } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import { showToast } from '../toast'
import Spinner from '../components/Spinner.vue'

const defaults: SiteSettings = {
  site_title: 'Wxuann QR Service',
  enable_sms: '1',
  enable_email: '1'
}

const form = reactive<SiteSettings>({ ...defaults })
const loading = ref(false)
const ready = ref(false)
const loadError = ref('')

async function loadSettings() {
  try {
    const { data } = await http.get<SiteSettings>('/admin/settings')
    Object.assign(form, data)
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '网站设置加载失败，请稍后重试'
    ready.value = true
  }
}

function reloadSettings() {
  ready.value = false
  loadError.value = ''
  loadSettings()
}

async function saveSettings() {
  loading.value = true
  try {
    await http.put('/admin/settings', form)
    showToast('网站信息已保存')
    await loadSettings()
  } catch (e: any) {
    showToast(e.response?.data?.message || '保存失败，请稍后重试', { type: 'error' })
  } finally {
    loading.value = false
  }
}

function resetForm() {
  Object.assign(form, defaults)
  showToast('已恢复为默认值')
}

const passForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const passError = ref('')
const passSaving = ref(false)

async function changePassword() {
  if (passSaving.value) return
  passError.value = ''
  if (!passForm.oldPassword) {
    passError.value = '请输入当前密码'
    return
  }
  if (passForm.newPassword.length < 8 || passForm.newPassword.length > 72) {
    passError.value = '新密码长度需为 8-72 个字符'
    return
  }
  if (passForm.newPassword !== passForm.confirmPassword) {
    passError.value = '两次输入的新密码不一致'
    return
  }
  passSaving.value = true
  try {
    const { data } = await http.post('/admin/settings/password', {
      oldPassword: passForm.oldPassword,
      newPassword: passForm.newPassword
    })
    showToast(data.message || '密码已修改', { type: 'success' })
    passForm.oldPassword = ''
    passForm.newPassword = ''
    passForm.confirmPassword = ''
  } catch (e: any) {
    passError.value = e.response?.data?.message || '修改失败，请稍后重试'
  } finally {
    passSaving.value = false
  }
}

onMounted(loadSettings)
</script>

<style scoped>
.settings-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 720px;
}

.section-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.section-title h3 {
  font-size: 17px;
  font-weight: 600;
}
.section-title p {
  font-size: 13px;
  color: var(--ink-subtle);
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
}
.settings-grid .field { margin-bottom: 0; }
.compact-grid {
  grid-template-columns: minmax(0, 360px);
}

.toggle-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.toggle-text {
  font-size: 13px;
  color: var(--ink-subtle);
}

.form-error {
  font-size: 13px;
  color: var(--danger-text);
  margin: 0;
}

.settings-actions {
  max-width: 720px;
  display: flex;
  justify-content: flex-end;
  padding-top: 4px;
}

.state-card {
  align-items: center;
  text-align: center;
  color: var(--ink-subtle);
  min-height: 160px;
  justify-content: center;
}
.state-card.error-card { border-color: var(--danger-border); }
.state-title { font-size: 14px; font-weight: 600; color: var(--ink); }
.state-desc { margin-top: 2px; font-size: 13px; color: var(--ink-subtle); }
.state-card .btn { margin-top: 8px; }

@media (max-width: 640px) {
  .settings-grid,
  .compact-grid { grid-template-columns: 1fr; }
}
</style>
