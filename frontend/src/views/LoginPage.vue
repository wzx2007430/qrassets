<template>
  <main class="login-wrap">
    <div class="card login-card">
      <div class="login-brand">
        <span class="brand-mark"></span>
        <span class="brand-name">Wxuann QR Service</span>
      </div>
      <h1>资产管理后台</h1>
      <p class="login-sub">登录以管理资产</p>

      <div v-if="error" class="error-msg">{{ error }}</div>

      <form @submit.prevent="login">
        <div class="field">
          <label class="field-label" for="username">用户名</label>
          <input id="username" v-model="username" class="input" autocomplete="username" placeholder="请输入用户名" required autofocus />
        </div>
        <div class="field">
          <label class="field-label" for="password">密码</label>
          <input id="password" v-model="password" class="input" type="password" autocomplete="current-password" placeholder="请输入密码" required />
        </div>
        <button class="btn btn-primary btn-block login-btn" type="submit" :disabled="loading || !username.trim() || !password">
          <span v-if="loading" class="spinner"></span>
          {{ loading ? '登录中…' : '登录' }}
        </button>
      </form>
    </div>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { http } from '../api/http'

const username = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)
const route = useRoute()
const router = useRouter()

async function login() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await http.post<{ token: string }>('/auth/login', {
      username: username.value,
      password: password.value
    })
    localStorage.setItem('qr_token', data.token)
    const redirect = String(route.query.redirect || '/admin')
    router.replace(redirect)
  } catch (e: any) {
    error.value = e.response?.data?.message || '登录失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-wrap {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background:
    radial-gradient(640px 420px at 18% 8%, rgba(94, 106, 210, 0.14), transparent 62%),
    radial-gradient(560px 400px at 84% 92%, rgba(139, 92, 246, 0.1), transparent 62%),
    var(--canvas);
}

.login-card {
  width: 400px;
  max-width: 100%;
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: login-in 260ms var(--ease-out) backwards;
}

.login-brand { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }

.brand-mark {
  width: 14px;
  height: 14px;
  border-radius: 5px;
  background: linear-gradient(135deg, var(--primary-hover), var(--primary) 55%, #8b5cf6);
  box-shadow: 0 0 0 1px rgba(94, 106, 210, 0.35), 0 2px 8px rgba(94, 106, 210, 0.35);
}

@keyframes login-in {
  from { opacity: 0; transform: translateY(10px) scale(0.99); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

h1 { font-size: 24px; font-weight: 600; letter-spacing: -0.5px; }
.login-sub { font-size: 14px; color: var(--ink-subtle); margin-bottom: 14px; }

.login-btn { margin-top: 6px; min-height: 36px; }

.spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
