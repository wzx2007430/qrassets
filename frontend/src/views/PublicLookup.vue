<template>
  <div class="container">
    <header class="topbar">
      <span class="brand-mark"></span>
      <span class="brand-name">{{ settings.site_title }}</span>
      <button class="theme-toggle" aria-label="切换主题" title="切换主题" @click="toggleTheme">
        <svg v-if="!isLight" class="icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
        <svg v-else class="icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      </button>
    </header>

    <div v-if="!queried" class="empty-card">
      请携带资产二维码访问
      <div class="sub">通过扫描二维码自动带入 SN 查询</div>
    </div>

    <div v-else-if="error" class="empty-card error">{{ error }}</div>

    <div v-else-if="device" class="card">
      <div class="device-head">
        <span class="sn-title">{{ device.SN }}</span>
        <div class="head-side">
          <span v-if="device.STATUS === 0" class="status lost"><span class="dot"></span>丢失</span>
          <span v-else-if="device.STATUS === 1" class="status registered"><span class="dot"></span>已登记</span>
          <span v-if="device.TYPE" class="cat-badge">{{ device.TYPE }}</span>
        </div>
      </div>

      <div v-if="device.TAG" class="field">
        <span class="label">TAG</span>
        <span class="value mono">{{ device.TAG }}</span>
      </div>

      <div class="field">
        <span class="label">DATE</span>
        <span class="value mono">{{ device.TIME || 'Unknow' }}</span>
      </div>

      <div v-if="device.NOTE" class="block">
        <div class="label">INFO</div>
        <div class="value">{{ device.NOTE }}</div>
      </div>

      <div v-if="device.N1" class="block">
        <div class="label">N1</div>
        <div class="value">{{ device.N1 }}</div>
      </div>

      <div v-if="device.N2" class="block">
        <div class="label">N2</div>
        <div class="value">{{ device.N2 }}</div>
      </div>
    </div>

    <div v-else class="empty-card">
      Not Found
      <div class="sub">未找到该资产的登记信息</div>
    </div>

    <!-- 丢失状态：显示恢复按钮 -->
    <div v-if="device && device.STATUS === 0" class="action-buttons">
      <button class="btn btn-primary btn-block" type="button" @click="openRecoverModal">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
        恢复已登记（失主专用）
      </button>
    </div>

    <!-- 已登记状态：显示捡到物品按钮 -->
    <div v-if="device && device.STATUS === 1" class="action-buttons">
      <button class="btn btn-ghost btn-block" type="button" @click="openFoundConfirm">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
        我捡到了这件物品
      </button>
    </div>

    <!-- 捡到物品确认弹窗 -->
    <div v-if="foundConfirmOpen" class="modal-overlay" @click.self="foundConfirmOpen = false">
      <div class="confirm-modal">
        <div class="modal-header">
          <h3>确认上报拾到物品</h3>
          <button class="modal-close" @click="foundConfirmOpen = false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="confirm-icon">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          </div>
          <p class="confirm-text">
            您即将上报拾到此物品。确认后，系统将把该物品状态更新为<strong>「丢失」</strong>，并通知失主。
            此操作不可撤销，请确保您确实拾到该物品。
          </p>
          <div class="confirm-tips">
            <strong>温馨提示：</strong>
            <ul>
              <li>上报后，失主将收到通知并联系您</li>
              <li>请妥善保管物品直至失主认领</li>
              <li>如需取消，请点击「取消」按钮</li>
            </ul>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="foundConfirmOpen = false">取消</button>
          <button class="btn btn-primary" :disabled="confirming" @click="confirmFound">
            {{ confirming ? '处理中…' : '确认上报' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 确认成功后的联系方式弹窗 -->
    <div v-if="foundSuccessOpen" class="modal-overlay" @click.self="foundSuccessOpen = false">
      <div class="success-modal">
        <div class="modal-header">
          <h3>上报成功</h3>
          <button class="modal-close" @click="foundSuccessOpen = false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="success-icon">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--success-text)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
          </div>
          <p class="success-text">
            该物品状态已更新为<strong>「丢失」</strong>，失主将收到通知。
            <br /><br />
            请选择以下方式联系失主：
          </p>

          <div v-if="showSms" class="contact-option">
            <div class="option-icon">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>
            </div>
            <div class="option-content">
              <div class="option-title">发送短信</div>
              <div class="option-desc">向失主发送预设短信，告知拾取信息</div>
            </div>
            <button class="btn btn-primary" @click="openSms">发送短信</button>
          </div>

          <div v-if="showEmail" class="contact-option">
            <div class="option-icon">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg>
            </div>
            <div class="option-content">
              <div class="option-title">发送邮件</div>
              <div class="option-desc">向失主发送邮件，详细说明拾取情况</div>
            </div>
            <button class="btn btn-primary" @click="openEmail">发送邮件</button>
          </div>

          <div v-if="!showSms && !showEmail" class="no-contact">
            <p>暂未设置联系方式，请直接联系管理员。</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 恢复已登记密码验证弹窗 -->
    <div v-if="recoverOpen" class="modal-overlay" @click.self="recoverOpen = false">
      <div class="recover-modal">
        <div class="modal-header">
          <h3>恢复已登记状态</h3>
          <button class="modal-close" @click="recoverOpen = false">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="modal-body">
          <div class="recover-icon">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--success-text)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
          </div>
          <p class="recover-text">
            您已找回该物品，请输入管理员密码以恢复其状态为<strong>「已登记」</strong>。
            恢复后，该物品将不再显示为丢失状态，并保留在历史记录中。
          </p>
          <div class="form-group">
            <label class="form-label" for="recover-password">管理员密码</label>
            <input 
              id="recover-password" 
              v-model="recoverPassword" 
              type="password" 
              class="form-input" 
              placeholder="请输入管理员密码"
              @keyup.enter="confirmRecover"
            />
            <p v-if="recoverError" class="form-error">{{ recoverError }}</p>
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn" @click="recoverOpen = false">取消</button>
          <button class="btn btn-primary" :disabled="recovering" @click="confirmRecover">
            {{ recovering ? '处理中…' : '确认恢复' }}
          </button>
        </div>
      </div>
    </div>

    <div class="footer">Powered By <a href="https://github.com/wzx2007430/qrassets" target="_blank" rel="noopener">QRService</a></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { http, type Device, type SiteSettings } from '../api/http'
import { showToast } from '../toast'

const route = useRoute()
const device = ref<Device | null>(null)
const error = ref('')
const queried = ref(false)
const isLight = ref(false)
const foundConfirmOpen = ref(false)
const foundSuccessOpen = ref(false)
const recoverOpen = ref(false)
const confirming = ref(false)
const recovering = ref(false)
const recoverPassword = ref('')
const recoverError = ref('')
const settings = ref<SiteSettings>({
  site_title: 'Wxuann QR Service',
  contact_phone: '19524720430',
  contact_email: '',
  enable_sms: '1',
  enable_email: '1'
})

function applyTheme() {
  document.documentElement.setAttribute('data-theme', isLight.value ? 'light' : 'dark')
  localStorage.setItem('qr-theme', isLight.value ? 'light' : 'dark')
}

function itemName() {
  return device.value?.TAG?.trim() || device.value?.TYPE?.trim() || '该'
}

const showSms = computed(() => settings.value.enable_sms !== '0' && !!settings.value.contact_phone)
const showEmail = computed(() => settings.value.enable_email !== '0' && !!settings.value.contact_email)

const contactBody = computed(() => {
  const sn = device.value?.SN?.trim()
  const snText = sn ? `（SN：${sn}）` : ''
  return `${itemName()}物品遗落，请联系我${snText}。备注：本短信为预设内容，请拾到者具体告知拾取位置及如何找回。`
})

function openFoundConfirm() {
  foundConfirmOpen.value = true
}

async function confirmFound() {
  if (!device.value || confirming.value) return
  confirming.value = true
  try {
    await http.post(`/devices/${encodeURIComponent(device.value.SN)}/found`)
    foundConfirmOpen.value = false
    foundSuccessOpen.value = true
    // 刷新设备状态
    device.value.STATUS = 0
  } catch (e: any) {
    showToast(e.response?.data?.message || '更新失败，请稍后重试', { type: 'error' })
  } finally {
    confirming.value = false
  }
}

function openSms() {
  foundSuccessOpen.value = false
  const phone = String(settings.value.contact_phone || '').replace(/[\s-]/g, '')
  if (!phone) return
  window.location.href = `sms:${phone}?body=${encodeURIComponent(contactBody.value)}`
}

function openEmail() {
  foundSuccessOpen.value = false
  const email = String(settings.value.contact_email || '').trim()
  if (!email) return
  const subject = encodeURIComponent('物品遗落，请联系我')
  window.location.href = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(contactBody.value)}`
}

function openRecoverModal() {
  recoverOpen.value = true
  recoverPassword.value = ''
  recoverError.value = ''
}

async function confirmRecover() {
  if (!device.value || recovering.value) return
  if (!recoverPassword.value.trim()) {
    recoverError.value = '请输入密码'
    return
  }
  recovering.value = true
  recoverError.value = ''
  try {
    const { data } = await http.post(`/devices/${encodeURIComponent(device.value.SN)}/recover`, {
      password: recoverPassword.value
    })
    recoverOpen.value = false
    showToast(data.message || '恢复成功', { type: 'success' })
    // 刷新页面数据
    device.value.STATUS = 1
  } catch (e: any) {
    recoverError.value = e.response?.data?.message || '密码错误或恢复失败'
  } finally {
    recovering.value = false
  }
}

function toggleTheme() {
  isLight.value = !isLight.value
  applyTheme()
}

async function loadSettings() {
  try {
    const { data } = await http.get<SiteSettings>('/settings')
    settings.value = data
    document.title = data.site_title || 'Wxuann QR Service'
  } catch {
    document.title = settings.value.site_title
  }
}

onMounted(async () => {
  isLight.value = localStorage.getItem('qr-theme') === 'light'
  applyTheme()
  void loadSettings()

  const sn = String(route.query.SN || '').trim()
  if (!sn) return
  queried.value = true
  try {
    const { data } = await http.get<Device>(`/devices/${encodeURIComponent(sn)}`)
    device.value = data
  } catch (e: any) {
    if (e.response?.status === 404) {
      device.value = null
    } else {
      error.value = e.response?.data?.message || '查询失败，请稍后重试'
    }
  }
})
</script>

<style scoped>
.container { max-width: 560px; margin: 0 auto; padding: 20px 16px 48px; }

.topbar { display: flex; align-items: center; gap: 10px; padding: 14px 4px 24px; }

.theme-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.theme-toggle:hover { color: var(--ink); border-color: var(--hairline-strong); }

.brand-mark {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  background: var(--primary);
  flex-shrink: 0;
}
.brand-name {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.2px;
  color: var(--ink);
}

.card {
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  padding: 24px;
}
.head-side {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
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

.device-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
  flex-wrap: wrap;
}
.sn-title {
  font-family: var(--font-mono);
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: var(--ink);
  word-break: break-all;
}
.cat-badge {
  display: inline-block;
  padding: 3px 12px;
  background: var(--surface-3);
  border: 1px solid var(--hairline-strong);
  border-radius: 9999px;
  color: var(--ink-muted);
  font-size: 13px;
  font-weight: 600;
  font-family: var(--font-mono);
  white-space: nowrap;
}

.field {
  display: flex;
  flex-direction: column;
  padding: 12px 0;
  border-bottom: 1px solid var(--hairline);
}
.field:last-child { border-bottom: none; }
.field .label {
  font-size: 12px;
  letter-spacing: 0.3px;
  text-transform: uppercase;
  color: var(--ink-subtle);
  margin-bottom: 4px;
}
.field .value {
  font-size: 15px;
  color: var(--ink-muted);
  word-break: break-word;
  white-space: pre-wrap;
}
.field .value.mono { font-family: var(--font-mono); }

.block {
  margin-top: 16px;
  padding: 14px;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
}
.block .label {
  font-size: 12px;
  letter-spacing: 0.3px;
  text-transform: uppercase;
  color: var(--ink-subtle);
  margin-bottom: 6px;
}
.block .value {
  font-size: 15px;
  color: var(--ink-muted);
  white-space: pre-wrap;
  word-break: break-word;
}

.action-buttons {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-card {
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  padding: 48px 24px;
  text-align: center;
  color: var(--ink-subtle);
  font-size: 16px;
}
.empty-card.error { color: var(--danger-text); border-color: var(--danger-border); }
.empty-card .sub { margin-top: 8px; font-size: 13px; color: var(--ink-tertiary); }

.footer {
  margin-top: 32px;
  text-align: center;
  font-size: 12px;
  color: var(--ink-tertiary);
}
.footer a {
  color: var(--ink-subtle);
  text-decoration: none;
}
.footer a:hover { color: var(--primary-hover); }

/* 弹窗样式 */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(3px);
  animation: fade-in 140ms ease;
}

.confirm-modal, .success-modal, .recover-modal {
  width: 100%;
  max-width: 480px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);
  animation: modal-in 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--hairline);
}
.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.3px;
  margin: 0;
}
.modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  color: var(--ink-subtle);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.modal-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.modal-body {
  padding: 24px;
}

.confirm-icon, .success-icon, .recover-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
  color: var(--danger-text);
}
.success-icon, .recover-icon {
  color: var(--success-text);
}

.confirm-text, .success-text, .recover-text {
  font-size: 15px;
  color: var(--ink-muted);
  line-height: 1.6;
  margin-bottom: 20px;
}
.confirm-text strong, .success-text strong, .recover-text strong {
  color: var(--danger-text);
}
.recover-text strong {
  color: var(--success-text);
}

.confirm-tips {
  padding: 14px;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
}
.confirm-tips strong {
  display: block;
  font-size: 14px;
  color: var(--ink);
  margin-bottom: 8px;
}
.confirm-tips ul {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  color: var(--ink-subtle);
  line-height: 1.6;
}
.confirm-tips li {
  margin-bottom: 4px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 24px;
  border-top: 1px solid var(--hairline);
}

/* 恢复密码表单 */
.form-group {
  margin-top: 16px;
}
.form-label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  margin-bottom: 8px;
}
.form-input {
  width: 100%;
  padding: 10px 12px;
  background: var(--surface-2);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-md);
  color: var(--ink);
  font-size: 14px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.form-input:hover {
  border-color: var(--hairline-tertiary);
}
.form-input:focus {
  outline: none;
  border-color: var(--primary-focus);
  box-shadow: var(--focus-ring);
}
.form-error {
  margin-top: 8px;
  font-size: 13px;
  color: var(--danger-text);
}

.success-text {
  font-size: 15px;
  color: var(--ink-muted);
  line-height: 1.6;
  margin-bottom: 20px;
}
.success-text strong {
  color: var(--danger-text);
}

.contact-option {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  margin-bottom: 12px;
}
.contact-option:last-child {
  margin-bottom: 0;
}

.option-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  background: var(--primary-soft);
  border-radius: var(--radius-md);
  color: var(--primary-hover);
  flex-shrink: 0;
}

.option-content {
  flex: 1;
  min-width: 0;
}

.option-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 2px;
}

.option-desc {
  font-size: 13px;
  color: var(--ink-subtle);
}

.no-contact {
  text-align: center;
  padding: 20px;
  color: var(--ink-subtle);
  font-size: 14px;
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes modal-in {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
</style>