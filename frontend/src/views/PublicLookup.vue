<template>
  <div class="container">
    <header class="topbar">
      <span class="brand-mark"></span>
      <span class="brand-name">Wxuann QR Service</span>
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

    <p v-if="device" class="contact">
      如果您捡到这件物品，请联系
      <a class="phone" href="tel:19524720430">19524720430</a>。
    </p>

    <div class="footer">Wxuann QR Service</div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { http, type Device } from '../api/http'

const route = useRoute()
const device = ref<Device | null>(null)
const error = ref('')
const queried = ref(false)
const isLight = ref(false)

function applyTheme() {
  document.documentElement.setAttribute('data-theme', isLight.value ? 'light' : 'dark')
  localStorage.setItem('qr-theme', isLight.value ? 'light' : 'dark')
}

function toggleTheme() {
  isLight.value = !isLight.value
  applyTheme()
}

onMounted(async () => {
  isLight.value = localStorage.getItem('qr-theme') === 'light'
  applyTheme()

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

.contact {
  margin-top: 24px;
  text-align: center;
  font-size: 15px;
  color: var(--ink-subtle);
}
.contact .phone {
  font-family: var(--font-mono);
  color: var(--primary-hover);
  text-decoration: none;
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
</style>