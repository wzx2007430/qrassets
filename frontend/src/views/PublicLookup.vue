<template>
  <div class="container">
    <header class="topbar">
      <span class="brand-mark"></span>
      <span class="brand-name">{{ settings.site_title }}</span>
      <span class="version-badge latest">{{ APP_VERSION }}</span>
      <button class="theme-toggle" aria-label="切换主题" title="切换主题" @click="toggleTheme">
        <svg v-if="!isLight" class="icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
        <svg v-else class="icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
      </button>
          </header>

    <div v-if="!queried" class="empty-card scan-card">
      <span class="scan-icon">
        <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="7" y1="8" x2="7.01" y2="8" /><line x1="7" y1="16" x2="7.01" y2="16" /><line x1="17" y1="8" x2="17.01" y2="8" /><line x1="17" y1="16" x2="17.01" y2="16" /></svg>
      </span>
      <p class="empty-title">扫描二维码查询资产</p>
      <p class="empty-sub">使用手机相机扫描资产标签上的二维码，即可查看资产信息</p>
    </div>

    <div v-else-if="error" class="empty-card error">{{ error }}</div>

    <div v-else-if="loading" class="empty-card scan-card">
      <Spinner text="正在查询资产信息…" size="lg" />
    </div>

    <div v-else-if="device" class="card">
      <div class="device-head">
        <div class="sn-wrap">
          <span class="sn-title">{{ device.SN }}</span>
          <button class="sn-copy" type="button" aria-label="复制 SN" title="复制 SN" @click="copySn">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
          </button>
        </div>
        <div class="head-side">
          <span v-if="device.STATUS === 0" class="chip chip-lost"><span class="dot"></span>丢失</span>
          <span v-else-if="device.STATUS === 1" class="chip chip-registered"><span class="dot"></span>已登记</span>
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

    <div v-else class="empty-card scan-card">
      <span class="scan-icon">
        <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /><line x1="8" y1="11" x2="14" y2="11" /></svg>
      </span>
      <p class="empty-title">未找到资产信息</p>
      <p class="empty-sub">请确认二维码完整，或联系管理员登记该资产</p>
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
      <button class="btn btn-primary btn-block" type="button" @click="openFoundConfirm">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
        我捡到了这件物品
      </button>
    </div>

    <!-- 捡到物品确认弹窗 -->
    <div v-if="foundConfirmOpen" class="modal-overlay" v-click-guard @click.self="foundConfirmOpen = false">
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
    <div v-if="foundSuccessOpen" class="modal-overlay" v-click-guard @click.self="foundSuccessOpen = false">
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
    <div v-if="recoverOpen" class="modal-overlay" v-click-guard @click.self="recoverOpen = false">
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

    <div class="footer">Powered By <a href="https://github.com/wzx2007430/qrassets" target="_blank" rel="noopener">QRService</a> · <span>{{ APP_VERSION }}</span></div>
  </div>
</template>

<script setup lang="ts">
import { APP_VERSION } from '../config/version'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { http, type Device, type SiteSettings } from '../api/http'
import { showToast } from '../toast'
import Spinner from '../components/Spinner.vue'
import { setManualTheme, watchThemeAttribute } from '../theme'

const route = useRoute()
const device = ref<Device | null>(null)
const error = ref('')
const queried = ref(false)
const loading = ref(false)
const isLight = ref(false)
let stopThemeWatch: (() => void) | undefined
const foundConfirmOpen = ref(false)
const foundSuccessOpen = ref(false)
const recoverOpen = ref(false)
const confirming = ref(false)
const recovering = ref(false)
const recoverPassword = ref('')
const recoverError = ref('')
const settings = ref<SiteSettings>({
  site_title: 'Wxuann QR Service',
  enable_sms: '1',
  enable_email: '1'
})

function itemName() {
  return device.value?.TAG?.trim() || device.value?.TYPE?.trim() || '该'
}

const showSms = computed(() => settings.value.enable_sms !== '0' && !!settings.value.contact_phone)
const showEmail = computed(() => settings.value.enable_email !== '0' && !!settings.value.contact_email)

// Liquid 风格占位符渲染：{{KEY}} 大小写不敏感
function renderTemplate(template: string, vars: Record<string, string>): string {
  return String(template ?? '').replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const upper = String(key).toUpperCase()
    return Object.prototype.hasOwnProperty.call(vars, upper) ? String(vars[upper]) : match
  })
}

function notifyVars(): Record<string, string> {
  const d = device.value
  return {
    SN: String(d?.SN ?? ''),
    TAG: String(d?.TAG ?? ''),
    TYPE: String(d?.TYPE ?? ''),
    TIME: String(d?.TIME ?? ''),
    NOTE: String(d?.NOTE ?? ''),
    N1: String(d?.N1 ?? ''),
    N2: String(d?.N2 ?? ''),
    LOST_TIME: '',
    SITE_TITLE: String(settings.value.site_title || 'Wxuann QR Service')
  }
}

const contactBody = computed(() => {
  const template = String(settings.value.notify_sms_template || '').trim()
  if (template) return renderTemplate(template, notifyVars())
  // 未配置模板时使用默认文案
  const sn = device.value?.SN?.trim()
  const snText = sn ? `（SN：${sn}）` : ''
  return `${itemName()}物品遗落，请联系我${snText}。备注：本短信为预设内容，请拾到者具体告知拾取位置及如何找回。`
})

function openFoundConfirm() {
  foundConfirmOpen.value = true
}

async function copySn() {
  if (!device.value) return
  try {
    await navigator.clipboard.writeText(device.value.SN)
    showToast('SN 已复制', { type: 'success' })
  } catch {
    showToast('复制失败，请手动复制', { type: 'error' })
  }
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
  const subject = renderTemplate(String(settings.value.notify_email_subject || '物品遗落，请联系我'), notifyVars())
  const body = renderTemplate(String(settings.value.notify_email_template || '').trim(), notifyVars()) || contactBody.value
  window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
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
  setManualTheme(!isLight.value)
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
  stopThemeWatch = watchThemeAttribute((light) => {
    isLight.value = light
  })
  void loadSettings()

  const sn = String(route.query.SN || '').trim()
  if (!sn) return
  queried.value = true
  loading.value = true
  try {
    const { data } = await http.get<Device>(`/devices/${encodeURIComponent(sn)}`)
    device.value = data
  } catch (e: any) {
    if (e.response?.status === 404) {
      device.value = null
    } else {
      error.value = e.response?.data?.message || '查询失败，请稍后重试'
    }
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  stopThemeWatch?.()
})
</script>

<style scoped>
.container { max-width: 560px; margin: 0 auto; padding: 20px 16px 32px; }

.topbar { display: flex; align-items: center; gap: 10px; padding: 14px 4px 18px; }

.version-badge {
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: rgba(34, 197, 94, 0.14);
  border: 1px solid rgba(34, 197, 94, 0.5);
  padding: 2px 9px;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgba(34, 197, 94, 0.18);
  letter-spacing: 0.4px;
  user-select: none;
  white-space: nowrap;
  font-family: var(--font-mono);
}

.version-badge.latest {
  color: #4ade80;
  background: rgba(34, 197, 94, 0.14);
  border-color: rgba(34, 197, 94, 0.5);
}

.version-badge.outdated {
  color: #facc15;
  background: rgba(234, 179, 8, 0.14);
  border-color: rgba(234, 179, 8, 0.5);
  box-shadow: 0 2px 10px rgba(234, 179, 8, 0.18);
}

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
  background: linear-gradient(135deg, var(--primary-hover), var(--primary) 55%, #8b5cf6);
  box-shadow: 0 0 0 1px rgba(94, 106, 210, 0.3);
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
  animation: card-in 180ms var(--ease-out) backwards;
}

@keyframes card-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.head-side {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--radius-pill);
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 600;
}
.chip .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.chip-registered {
  background: var(--success-bg);
  border-color: var(--success-border);
  color: var(--success-text);
}
.chip-registered .dot { background: var(--success); }
.chip-lost {
  background: var(--danger-soft);
  border-color: var(--danger-border);
  color: var(--danger-text);
}
.chip-lost .dot { background: var(--danger); }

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
.sn-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.sn-copy {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  color: var(--ink-subtle);
  cursor: pointer;
  transition: color var(--transition), border-color var(--transition), background var(--transition);
}
.sn-copy:hover { color: var(--primary-hover); border-color: var(--primary-focus); background: var(--primary-soft); }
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
  color: var(--ink);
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
  color: var(--ink);
  white-space: pre-wrap;
  word-break: break-word;
}

.action-buttons {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.action-buttons .btn {
  min-height: 44px;
  font-size: 15px;
  border-radius: var(--radius-md);
}

.empty-card {
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  padding: 44px 24px;
  text-align: center;
  color: var(--ink-subtle);
  font-size: 16px;
  animation: card-in 180ms var(--ease-out) backwards;
}
.empty-card.error { color: var(--danger-text); border-color: var(--danger-border); }
.empty-card .sub { margin-top: 8px; font-size: 13px; color: var(--ink-tertiary); }

.scan-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 76px;
  height: 76px;
  margin-bottom: 18px;
  border-radius: 20px;
  background: var(--primary-soft);
  color: var(--primary-hover);
}
.empty-card.error .scan-icon { background: var(--danger-soft); color: var(--danger-text); }
.empty-title { margin: 0; font-size: 17px; font-weight: 600; color: var(--ink); }
.empty-sub { margin: 8px 0 0; font-size: 13px; color: var(--ink-tertiary); }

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
  animation: fade-in 200ms var(--ease-out);
}

.confirm-modal, .success-modal, .recover-modal {
  width: 100%;
  max-width: 480px;
  background: var(--surface-1);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);
  animation: modal-in 200ms var(--ease-out);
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
