import axios from 'axios'

export const http = axios.create({
  baseURL: '/api',
  timeout: 60000
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('qr_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    // 仅后台接口 401 时跳转登录页，公开接口（如前台恢复密码错误）保持当前页面展示错误
    if (
      error.response?.status === 401 &&
      String(error.config?.url || '').startsWith('/admin') &&
      location.pathname !== '/admin/login'
    ) {
      localStorage.removeItem('qr_token')
      const redirect = encodeURIComponent(location.pathname + location.search)
      location.href = `/admin/login?redirect=${redirect}`
    }
    return Promise.reject(error)
  }
)

export interface Device {
  ID: number
  SN: string
  TAG: string
  TYPE: string
  TIME: string
  NOTE: string
  N1: string
  N2: string
  STATUS: number
  SHOW_NOTE: number
  SHOW_N1: number
  SHOW_N2: number
  IS_CLOSED: number
}

export interface Category {
  name: string
  code: string
  count: number
}

export interface NotifyItem {
  type: 'email' | 'webhook'
  name: string
  enabled: boolean
  subject?: string
  template?: string
  html?: boolean
  url?: string
  method?: string
  contentType?: string
  body?: string
  headers?: { key: string; value: string }[]
  showHeaders?: boolean
}

export interface SiteSettings {
  site_title: string
  contact_phone?: string
  contact_email?: string
  enable_sms: string
  enable_email: string
  notify_sms_template?: string
  notify_email_subject?: string
  notify_email_template?: string
  notify_email_html?: string
  notify_items?: NotifyItem[]
  smtp_host?: string
  smtp_port?: string
  smtp_user?: string
  smtp_pass?: string
  smtp_from?: string
  smtp_secure?: string
  smtp_pass_set?: boolean
}

export interface WebhookConfig {
  enabled: boolean
  name: string
  url: string
  method: string
  contentType: string
  body: string
  headers: { key: string; value: string }[]
  showHeaders?: boolean
}
