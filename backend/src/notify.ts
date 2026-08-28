import nodemailer from 'nodemailer'
import { pool } from './db.js'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export const WEBHOOK_METHODS = ['GET', 'POST', 'PUT', 'PATCH'] as const
export const WEBHOOK_CONTENT_TYPES = ['application/json', 'multipart/form-data'] as const

export type WebhookMethod = (typeof WEBHOOK_METHODS)[number]
export type WebhookContentType = (typeof WEBHOOK_CONTENT_TYPES)[number]

export interface WebhookHeader {
  key: string
  value: string
}

export interface WebhookConfig {
  enabled: boolean
  name: string
  url: string
  method: WebhookMethod
  contentType: WebhookContentType
  body: string
  headers: WebhookHeader[]
}

// 通知管理中的通知项：邮箱 / WebHook，同一类型可配置多条
export interface NotifyItem {
  type: 'email' | 'webhook'
  name: string
  enabled: boolean
  // email
  subject?: string
  template?: string
  html?: boolean
  // webhook
  url?: string
  method?: WebhookMethod
  contentType?: WebhookContentType
  body?: string
  headers?: WebhookHeader[]
}

// 解析并规范化通知项（忽略非法条目）
export function parseNotifyItems(raw: string, fallback?: Map<string, string>): NotifyItem[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item: any) => item && typeof item === 'object' && (item.type === 'email' || item.type === 'webhook'))
          .map((item: any): NotifyItem => ({
            type: item.type,
            name: String(item.name ?? '').trim().slice(0, 50),
            enabled: item.enabled !== false,
            subject: String(item.subject ?? '').slice(0, 200),
            template: String(item.template ?? ''),
            html: item.html === true,
            url: String(item.url ?? '').trim(),
            method: WEBHOOK_METHODS.includes(item.method) ? item.method : 'POST',
            contentType: WEBHOOK_CONTENT_TYPES.includes(item.contentType) ? item.contentType : 'application/json',
            body: String(item.body ?? ''),
            headers: Array.isArray(item.headers)
              ? item.headers
                  .filter((h: any) => h && typeof h === 'object')
                  .map((h: any) => ({ key: String(h.key ?? '').trim().slice(0, 50), value: String(h.value ?? '').slice(0, 500) }))
                  .filter((h: any) => h.key)
              : []
          }))
      }
    } catch {
      // 非法 JSON 视为空，走旧字段迁移
    }
  }
  // 兼容旧数据：从 notify_owner_email_* 与 notify_webhooks 迁移
  if (fallback) {
    const items: NotifyItem[] = []
    const ownerTemplate = String(fallback.get('notify_owner_email_template') ?? '').trim()
    if (ownerTemplate) {
      items.push({
        type: 'email',
        name: '遗失邮件通知',
        enabled: fallback.get('notify_owner_email_enabled') === '1',
        subject: String(fallback.get('notify_owner_email_subject') ?? '物品遗落，请联系我'),
        template: ownerTemplate,
        html: fallback.get('notify_owner_email_html') === '1'
      })
    }
    for (const hook of parseWebhooks(fallback.get('notify_webhooks') || '')) {
      items.push({
        type: 'webhook',
        name: hook.name || 'WebHook 通知',
        enabled: hook.enabled,
        url: hook.url,
        method: hook.method,
        contentType: hook.contentType,
        body: hook.body,
        headers: hook.headers
      })
    }
    return items
  }
  return []
}

export interface NotifyVariables {
  SN: string
  TAG: string
  TYPE: string
  TIME: string
  NOTE: string
  N1: string
  N2: string
  LOST_TIME: string
  SITE_TITLE: string
  [key: string]: string
}

// 通知模板占位符说明（Liquid 风格 {{KEY}}，大小写不敏感）
export const NOTIFY_PLACEHOLDERS: { key: string; label: string }[] = [
  { key: 'SN', label: '资产序列号' },
  { key: 'TAG', label: '资产标签（TAG）' },
  { key: 'TYPE', label: '资产类别' },
  { key: 'TIME', label: '登记时间（YYYY-MM）' },
  { key: 'NOTE', label: '备注信息' },
  { key: 'N1', label: '自定义字段 N1' },
  { key: 'N2', label: '自定义字段 N2' },
  { key: 'LOST_TIME', label: '遗失登记时间（北京时间）' },
  { key: 'SITE_TITLE', label: '网站标题' }
]

// Liquid 风格占位符渲染：{{KEY}} 大小写不敏感，未知占位符保持原样便于排查
export function renderTemplate(template: string, vars: NotifyVariables): string {
  return String(template ?? '').replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const upper = String(key).toUpperCase()
    return Object.prototype.hasOwnProperty.call(vars, upper) ? String(vars[upper]) : match
  })
}

// 将模板中的占位符值替换为 JSON 转义后的内容（用于 application/json 请求体）
function renderJsonTemplate(template: string, vars: NotifyVariables): string {
  return String(template ?? '').replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (match, key: string) => {
    const upper = String(key).toUpperCase()
    return Object.prototype.hasOwnProperty.call(vars, upper) ? JSON.stringify(String(vars[upper])).slice(1, -1) : match
  })
}

// 解析并校验存储的 webhook 配置（忽略非法条目）
export function parseWebhooks(raw: string): WebhookConfig[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item: any) => item && typeof item === 'object')
      .map((item: any) => ({
        enabled: item.enabled !== false,
        name: String(item.name ?? '').trim().slice(0, 50),
        url: String(item.url ?? '').trim(),
        method: WEBHOOK_METHODS.includes(item.method) ? item.method : 'POST',
        contentType: WEBHOOK_CONTENT_TYPES.includes(item.contentType) ? item.contentType : 'application/json',
        body: String(item.body ?? ''),
        headers: Array.isArray(item.headers)
          ? item.headers
              .filter((h: any) => h && typeof h === 'object')
              .map((h: any) => ({ key: String(h.key ?? '').trim().slice(0, 50), value: String(h.value ?? '').slice(0, 500) }))
              .filter((h: any) => h.key)
          : []
      }))
  } catch {
    return []
  }
}

// SSRF 防护：拦截回环、私网、链路本地、保留/组播等内网目标（IPv4/IPv6）
const BLOCKED_IPV4_RANGES: [number, number][] = [
  [0x00000000, 0x00ffffff], // 0.0.0.0/8
  [0x0a000000, 0x0affffff], // 10.0.0.0/8
  [0x64400000, 0x647fffff], // 100.64.0.0/10（运营商级 NAT）
  [0x7f000000, 0x7fffffff], // 127.0.0.0/8
  [0xa9fe0000, 0xa9feffff], // 169.254.0.0/16（云元数据等链路本地）
  [0xac100000, 0xac1fffff], // 172.16.0.0/12
  [0xc0000000, 0xc00000ff], // 192.0.0.0/24
  [0xc0000200, 0xc00002ff], // 192.0.2.0/24（TEST-NET-1）
  [0xc0a80000, 0xc0a8ffff], // 192.168.0.0/16
  [0xc6120000, 0xc613ffff], // 198.18.0.0/15（基准测试）
  [0xc6336400, 0xc63364ff], // 198.51.100.0/24（TEST-NET-2）
  [0xcb007100, 0xcb0071ff], // 203.0.113.0/24（TEST-NET-3）
  [0xe0000000, 0xffffffff]  // 224.0.0.0/4 组播及 240.0.0.0/4 保留
]

function ipv4ToNumber(ip: string): number {
  const parts = ip.split('.')
  return (((Number(parts[0]) << 24) | (Number(parts[1]) << 16) | (Number(parts[2]) << 8) | Number(parts[3])) >>> 0)
}

function isBlockedIpv4(ip: string): boolean {
  const value = ipv4ToNumber(ip)
  return BLOCKED_IPV4_RANGES.some(([start, end]) => value >= start && value <= end)
}

function isBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase()
  if (lower === '::' || lower === '::1') return true
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true // fc00::/7 唯一本地
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true // fe80::/10 链路本地
  // IPv4 映射地址（::ffff:a.b.c.d）
  const mapped = lower.startsWith('::ffff:') ? lower.slice(7) : lower.startsWith('0:0:0:0:0:ffff:') ? lower.slice(14) : ''
  if (mapped && isIP(mapped) === 4) return isBlockedIpv4(mapped)
  return false
}

// 校验 WebHook URL 是否允许访问（仅 http/https 且非内网目标），返回错误信息或 null
export async function isBlockedWebhookUrl(rawUrl: string): Promise<string | null> {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return 'Post URL 不是合法的 http(s) 地址'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'Post URL 必须是 http(s) 地址'
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  if (!hostname) return 'Post URL 缺少主机名'
  const ipVersion = isIP(hostname)
  if (ipVersion === 4) return isBlockedIpv4(hostname) ? '出于安全考虑，不允许访问内网/回环地址' : null
  if (ipVersion === 6) return isBlockedIpv6(hostname) ? '出于安全考虑，不允许访问内网/回环地址' : null
  // 域名：解析全部 A/AAAA 记录，任一命中内网即拦截（发送时再次校验，防止 DNS 重绑定）
  try {
    const addresses = await lookup(hostname, { all: true })
    for (const { address } of addresses) {
      const version = isIP(address)
      const blocked = version === 4 ? isBlockedIpv4(address) : version === 6 ? isBlockedIpv6(address) : false
      if (blocked) return '出于安全考虑，不允许访问内网/回环地址'
    }
  } catch {
    throw new Error('Post URL 域名解析失败，请检查地址是否正确')
  }
  return null
}

// 保存时校验 WebHook URL：仅拦截明确的内网/回环地址；DNS 解析异常不阻止保存（发送与测试时仍会严格校验）
export async function checkWebhookUrlForSave(rawUrl: string): Promise<string | null> {
  try {
    return await isBlockedWebhookUrl(rawUrl)
  } catch {
    return null
  }
}

// 邮箱 SMTP 网关配置（由后台「通知管理 → 邮箱」填写）
export interface SmtpConfig {
  host: string
  port: number
  user: string
  pass: string
  from: string
  secure: boolean
}

// 从网站设置解析 SMTP 网关配置（host 为空视为未配置，返回 null）
export function parseSmtpConfig(map: Map<string, string>): SmtpConfig | null {
  const host = String(map.get('smtp_host') ?? '').trim()
  if (!host) return null
  return {
    host,
    port: Number(map.get('smtp_port') || (map.get('smtp_secure') === '1' ? 465 : 587)),
    user: String(map.get('smtp_user') ?? '').trim(),
    pass: String(map.get('smtp_pass') ?? ''),
    from: String(map.get('smtp_from') ?? '').trim(),
    secure: map.get('smtp_secure') === '1'
  }
}

// 将 HTML 内容降级为纯文本（用于邮件客户端不支持 HTML 时的兜底展示）
export function stripHtml(html: string): string {
  return String(html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// 通过 SMTP 网关真实发送邮件（html=true 时按 HTML 发送并附纯文本兜底，否则纯文本）
export async function sendEmail(smtp: SmtpConfig, to: string, subject: string, body: string, html: boolean): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined
  })
  await transporter.sendMail({
    from: smtp.from || smtp.user || undefined,
    to,
    subject,
    ...(html ? { html: body, text: stripHtml(body) } : { text: body })
  })
}
// 兼容企业微信/钉钉/飞书等：HTTP 2xx 但响应体带 errcode!=0 视为业务失败
export function webhookErrorFromBody(body: string): string | null {
  if (!body) return null
  try {
    const parsed = JSON.parse(body)
    if (parsed && typeof parsed === 'object' && 'errcode' in parsed && Number(parsed.errcode) !== 0) {
      return `接口返回 errcode=${parsed.errcode}${parsed.errmsg ? `：${parsed.errmsg}` : ''}`
    }
  } catch {
    // 非 JSON 响应不做业务错误判断
  }
  return null
}

// 校验单个 webhook 配置，返回错误信息（合法返回 null）
export function validateWebhook(webhook: WebhookConfig): string | null {
  if (!webhook.name) return 'WebHook 名称不能为空'
  if (webhook.name.length > 50) return 'WebHook 名称不能超过 50 个字符'
  if (!webhook.url) return 'Post URL 不能为空'
  if (!/^https?:\/\/[^\s]+$/i.test(webhook.url) || webhook.url.length > 500) return 'Post URL 必须是合法的 http(s) 地址'
  if (!WEBHOOK_METHODS.includes(webhook.method)) return 'HTTP 方法不支持'
  if (webhook.method === 'GET' && String(webhook.body || '').trim()) return 'GET 方法不支持请求体模板'
  if (!WEBHOOK_CONTENT_TYPES.includes(webhook.contentType)) return '请求体类型不支持'
  if (String(webhook.body || '').length > 20000) return '请求体模板不能超过 20000 个字符'
  if (!Array.isArray(webhook.headers) || webhook.headers.length > 10) return '额外 Header 最多 10 组'
  for (const header of webhook.headers || []) {
    if (!header.key || header.key.length > 50) return 'Header 名称不能为空且不能超过 50 个字符'
    if (String(header.value || '').length > 500) return 'Header 值不能超过 500 个字符'
  }
  return null
}

// 将 UTC 时间统一输出为北京时间（UTC+8）字符串 YYYY-MM-DD HH:mm
export function formatBeijingTime(value: Date | string | null | undefined): string {
  if (!value) return ''
  const d = value instanceof Date ? value : new Date(value)
  if (isNaN(d.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  const beijing = new Date(d.getTime() + 8 * 3600 * 1000)
  return `${beijing.getUTCFullYear()}-${pad(beijing.getUTCMonth() + 1)}-${pad(beijing.getUTCDate())} ${pad(beijing.getUTCHours())}:${pad(beijing.getUTCMinutes())}`
}

// 发送单个 webhook 请求：请求体模板渲染后按内容类型编码
export async function sendWebhook(webhook: WebhookConfig, vars: NotifyVariables): Promise<{ status: number; body: string }> {
  const method = String(webhook.method || 'POST').toUpperCase()
  // 发送前再次校验目标地址，防止保存后 DNS 解析变化或配置绕过
  const blocked = await isBlockedWebhookUrl(webhook.url)
  if (blocked) throw new Error(blocked)
  const headers: Record<string, string> = {}
  for (const header of webhook.headers || []) {
    if (header.key) headers[header.key] = renderTemplate(String(header.value ?? ''), vars)
  }

  let body: string | undefined
  let contentType: string | undefined
  if (method !== 'GET' && String(webhook.body || '').trim()) {
    if (webhook.contentType === 'multipart/form-data') {
      // multipart/form-data 预设：模板为 JSON 对象 {字段: 值}，编码为表单数据
      const rendered = renderJsonTemplate(webhook.body, vars)
      let fields: any
      try {
        fields = JSON.parse(rendered)
      } catch {
        throw new Error('multipart/form-data 请求体模板渲染后不是合法 JSON 对象，请检查模板内容')
      }
      const boundary = `----qrservice-${Date.now().toString(36)}`
      const chunks: string[] = []
      for (const [key, value] of Object.entries(fields ?? {})) {
        chunks.push(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${String(value)}\r\n`)
      }
      chunks.push(`--${boundary}--\r\n`)
      body = chunks.join('')
      contentType = `multipart/form-data; boundary=${boundary}`
    } else {
      // application/json 预设（默认）：模板为 JSON 文本，占位符值自动做 JSON 转义
      const rendered = renderJsonTemplate(webhook.body, vars)
      let parsed: any
      try {
        parsed = JSON.parse(rendered)
      } catch {
        throw new Error('application/json 请求体模板渲染后不是合法 JSON，请检查模板内容')
      }
      body = JSON.stringify(parsed)
      contentType = 'application/json'
    }
  }

  const response = await fetch(webhook.url, {
    method,
    headers: { ...headers, ...(contentType ? { 'Content-Type': contentType } : {}) },
    body: method !== 'GET' && body ? body : undefined
  })
  const text = await response.text()
  return { status: response.status, body: text.slice(0, 1000) }
}

// 读取网站设置，构建遗失通知变量
async function buildNotifyVars(device: any, lostTime: Date): Promise<{ vars: NotifyVariables; items: NotifyItem[]; map: Map<string, string> }> {
  const [rows] = await pool.query<any[]>('SELECT setting_key, setting_value FROM website_setting')
  const map = new Map(rows.map((row: any) => [String(row.setting_key), String(row.setting_value ?? '')]))
  const siteTitle = map.get('site_title') || 'Wxuann QR Service'
  const vars: NotifyVariables = {
    SN: String(device?.SN ?? ''),
    TAG: String(device?.TAG ?? ''),
    TYPE: String(device?.TYPE ?? ''),
    TIME: String(device?.TIME ?? ''),
    NOTE: String(device?.NOTE ?? ''),
    N1: String(device?.N1 ?? ''),
    N2: String(device?.N2 ?? ''),
    LOST_TIME: formatBeijingTime(lostTime),
    SITE_TITLE: siteTitle
  }
  return { vars, items: parseNotifyItems(map.get('notify_items') || '', map), map }
}

// 资产遗失时发送通知：webhook 真实推送；短信/邮箱当前无网关，渲染模板后记录日志（模拟发送）
export async function notifyLost(device: any, lostTime: Date): Promise<void> {
  try {
    const { vars, items, map } = await buildNotifyVars(device, lostTime)

    // 遍历已启用的通知项：邮箱真实发送（需 SMTP 网关，否则模拟）；WebHook 真实 HTTP 推送（失败不影响主流程）
    const enabled = items.filter((item) => item.enabled)
    await Promise.all(
      enabled.map(async (item) => {
        try {
          if (item.type === 'email') {
            const to = String(map.get('contact_email') || '').trim()
            const template = String(item.template ?? '')
            if (!to) {
              console.log(`[notify] 邮件通知「${item.name}」跳过：未配置联系邮箱（contact_email）`)
              return
            }
            if (!template.trim()) {
              console.log(`[notify] 邮件通知「${item.name}」跳过：邮件内容模板为空`)
              return
            }
            const subject = renderTemplate(String(item.subject ?? '物品遗落，请联系我'), vars)
            const smtp = parseSmtpConfig(map)
            if (smtp) {
              await sendEmail(smtp, to, subject, renderTemplate(template, vars), item.html === true)
              console.log(`[notify] 邮件通知「${item.name}」发送成功：收件人 ${to}`)
            } else {
              console.log(`[notify] 邮件通知「${item.name}」（模拟，未配置 SMTP 网关）：主题「${subject}」${renderTemplate(template, vars)}`)
            }
          } else {
            const hook: WebhookConfig = {
              enabled: true,
              name: item.name,
              url: String(item.url ?? ''),
              method: item.method ?? 'POST',
              contentType: item.contentType ?? 'application/json',
              body: String(item.body ?? ''),
              headers: item.headers ?? []
            }
            if (!hook.url) return
            const result = await sendWebhook(hook, vars)
            if (result.status >= 200 && result.status < 300) {
              console.log(`[notify] WebHook「${hook.name}」发送成功，HTTP ${result.status}`)
            } else {
              console.error(`[notify] WebHook「${hook.name}」发送失败，HTTP ${result.status}：${result.body}`)
            }
          }
        } catch (err) {
          console.error(`[notify] 通知「${item.name}」发送失败：`, (err as Error).message)
        }
      })
    )
  } catch (err) {
    console.error('[notify] 遗失通知发送失败：', (err as Error).message)
  }
}

// 通知测试用示例数据（关联到现有资产的示例由测试请求提供）
export const TEST_VARS: NotifyVariables = {
  SN: 'WA0001ABC',
  TAG: '测试资产',
  TYPE: '示例类别',
  TIME: '2026-08',
  NOTE: '测试备注内容',
  N1: '',
  N2: '',
  LOST_TIME: formatBeijingTime(new Date()),
  SITE_TITLE: 'Wxuann QR Service'
}

