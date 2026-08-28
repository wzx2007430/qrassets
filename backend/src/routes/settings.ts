import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'
import { setAdminPass, verifyAdminPass } from '../admin-pass.js'
import { checkWebhookUrlForSave, isBlockedWebhookUrl, parseNotifyItems, parseSmtpConfig, renderTemplate, sendEmail, sendWebhook, validateWebhook, webhookErrorFromBody, WEBHOOK_CONTENT_TYPES, WEBHOOK_METHODS, TEST_VARS, type NotifyItem, type WebhookConfig } from '../notify.js'

const SETTING_KEYS = [
  'site_title',
  'contact_phone',
  'contact_email',
  'enable_sms',
  'enable_email',
  'notify_sms_template',
  'notify_email_subject',
  'notify_email_template',
  'notify_email_html',
  'notify_items',
  'smtp_host',
  'smtp_port',
  'smtp_user',
  'smtp_pass',
  'smtp_from',
  'smtp_secure'
] as const

// 公开设置（查询页需要）：包含短信/邮件模板，不含 WebHook 配置
const PUBLIC_KEYS = [
  'site_title',
  'contact_phone',
  'contact_email',
  'enable_sms',
  'enable_email',
  'notify_sms_template',
  'notify_email_subject',
  'notify_email_template'
] as const

const DEFAULT_SETTINGS: Partial<Record<(typeof SETTING_KEYS)[number], string>> = {
  site_title: 'Wxuann QR Service',
  enable_sms: '1',
  enable_email: '1',
  notify_sms_template: '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。',
  notify_email_subject: '物品遗落，请联系我',
  notify_email_template: '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。',
  notify_email_html: '0',
  notify_items: '[]',
  smtp_host: '',
  smtp_port: '465',
  smtp_user: '',
  smtp_pass: '',
  smtp_from: '',
  smtp_secure: '1'
}

async function getSettings(keys: readonly (typeof SETTING_KEYS)[number][]) {
  const [rows] = await pool.query<any[]>(
    'SELECT setting_key, setting_value FROM website_setting WHERE setting_key IN (?)',
    [keys]
  )
  const valueMap = new Map(rows.map((row) => [String(row.setting_key), String(row.setting_value ?? '')]))
  const settings: Record<string, string> = {}
  for (const key of keys) {
    settings[key] = valueMap.has(key) ? valueMap.get(key)! : DEFAULT_SETTINGS[key] ?? ''
  }
  return settings
}


export const publicSettingsRouter = Router()

publicSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json(await getSettings(PUBLIC_KEYS))
  } catch (err) {
    next(err)
  }
})

export const adminSettingsRouter = Router()

adminSettingsRouter.use(requireAuth)

adminSettingsRouter.get('/', async (_req, res, next) => {
  try {
    const settings = await getSettings(SETTING_KEYS)
    // 通知项以 JSON 数组形式返回（兼容旧数据迁移）；SMTP 密码不回显，仅返回是否已配置
    res.json({
      ...settings,
      notify_items: parseNotifyItems(String(settings.notify_items || ''), new Map(Object.entries(settings))),
      smtp_pass: '',
      smtp_pass_set: !!String(settings.smtp_pass || '').trim()
    })
  } catch (err) {
    next(err)
  }
})

adminSettingsRouter.put('/', async (req, res, next) => {
  try {
    const siteTitle = String(req.body?.site_title ?? '').trim()
    const contactPhone = String(req.body?.contact_phone ?? '').trim()
    const contactEmail = String(req.body?.contact_email ?? '').trim()
    const enableSms = String(req.body?.enable_sms ?? '').trim() === '1' ? '1' : '0'
    const enableEmail = String(req.body?.enable_email ?? '').trim() === '1' ? '1' : '0'
    const smsTemplate = String(req.body?.notify_sms_template ?? '').trim()
    const emailSubject = String(req.body?.notify_email_subject ?? '').trim()
    const emailTemplate = String(req.body?.notify_email_template ?? '').trim()
    const notifyEmailHtml = String(req.body?.notify_email_html ?? '').trim() === '1' ? '1' : '0'
    const rawNotifyItems = req.body?.notify_items
    const smtpHost = String(req.body?.smtp_host ?? '').trim()
    const smtpPort = String(req.body?.smtp_port ?? '').trim()
    const smtpUser = String(req.body?.smtp_user ?? '').trim()
    const smtpPass = String(req.body?.smtp_pass ?? '')
    const smtpFrom = String(req.body?.smtp_from ?? '').trim()
    const smtpSecure = String(req.body?.smtp_secure ?? '').trim() === '1' ? '1' : '0'

    if (!siteTitle || siteTitle.length > 60) {
      return res.status(400).json({ message: '网站标题不能为空且不能超过 60 个字符' })
    }
    if (contactPhone && !/^[0-9+\-\s]{1,30}$/.test(contactPhone)) {
      return res.status(400).json({ message: '联系电话格式不正确' })
    }
    if (contactEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) || contactEmail.length > 120)) {
      return res.status(400).json({ message: '邮箱格式不正确' })
    }
    if (smsTemplate.length > 2000) {
      return res.status(400).json({ message: '短信通知模板不能超过 2000 个字符' })
    }
    if (emailSubject.length > 200) {
      return res.status(400).json({ message: '邮件主题不能超过 200 个字符' })
    }
    if (emailTemplate.length > 20000) {
      return res.status(400).json({ message: '邮件通知模板不能超过 20000 个字符' })
    }

    if (smtpHost && smtpHost.length > 200) {
      return res.status(400).json({ message: 'SMTP 服务器地址不能超过 200 个字符' })
    }
    if (smtpPort && (!/^\d+$/.test(smtpPort) || Number(smtpPort) < 1 || Number(smtpPort) > 65535)) {
      return res.status(400).json({ message: 'SMTP 端口必须是 1-65535 的数字' })
    }
    if (smtpUser.length > 200) {
      return res.status(400).json({ message: 'SMTP 账号不能超过 200 个字符' })
    }
    if (smtpPass.length > 500) {
      return res.status(400).json({ message: 'SMTP 密码不能超过 500 个字符' })
    }
    if (smtpFrom.length > 300) {
      return res.status(400).json({ message: '发件人信息不能超过 300 个字符' })
    }

    // 解析并校验通知项列表（备注名称必填；邮箱模板必填；WebHook 校验 URL 等）
    let notifyItems: NotifyItem[] = []
    if (rawNotifyItems !== undefined) {
      if (!Array.isArray(rawNotifyItems) || rawNotifyItems.length > 20) {
        return res.status(400).json({ message: '通知方式数量不能超过 20 个' })
      }
      for (let idx = 0; idx < rawNotifyItems.length; idx++) {
        const item = rawNotifyItems[idx]
        const name = String(item?.name ?? '').trim()
        const label = name || `第 ${idx + 1} 项`
        if (!name) {
          return res.status(400).json({ message: `通知方式「${label}」：备注名称不能为空` })
        }
        if (name.length > 50) {
          return res.status(400).json({ message: `通知方式「${label}」：备注名称不能超过 50 个字符` })
        }
        const type = item?.type
        if (type !== 'email' && type !== 'webhook') {
          return res.status(400).json({ message: `通知方式「${label}」：通知类型不正确` })
        }
        const enabled = item?.enabled !== false
        if (type === 'email') {
          const template = String(item?.template ?? '').trim()
          if (!template) {
            return res.status(400).json({ message: `通知方式「${label}」：邮件内容模板不能为空` })
          }
          if (template.length > 20000) {
            return res.status(400).json({ message: `通知方式「${label}」：邮件内容模板不能超过 20000 个字符` })
          }
          const subject = String(item?.subject ?? '').trim()
          if (subject.length > 200) {
            return res.status(400).json({ message: `通知方式「${label}」：邮件主题不能超过 200 个字符` })
          }
          notifyItems.push({ type: 'email', name, enabled, subject, template, html: item?.html === true })
        } else {
          const webhook: WebhookConfig = {
            enabled: true,
            name,
            url: String(item?.url ?? '').trim(),
            method: WEBHOOK_METHODS.includes(item?.method) ? item.method : 'POST',
            contentType: WEBHOOK_CONTENT_TYPES.includes(item?.contentType) ? item.contentType : 'application/json',
            body: String(item?.body ?? ''),
            headers: Array.isArray(item?.headers) ? item.headers.map((h: any) => ({ key: String(h?.key ?? '').trim(), value: String(h?.value ?? '') })) : []
          }
          const error = validateWebhook(webhook)
          if (error) {
            return res.status(400).json({ message: `通知方式「${label}」：${error}` })
          }
          const blocked = await checkWebhookUrlForSave(webhook.url)
          if (blocked) {
            return res.status(400).json({ message: `通知方式「${label}」：${blocked}` })
          }
          notifyItems.push({ type: 'webhook', name, enabled, url: webhook.url, method: webhook.method, contentType: webhook.contentType, body: webhook.body, headers: webhook.headers })
        }
      }
    }

    const entries: Record<string, string> = {
      site_title: siteTitle,
      contact_phone: contactPhone,
      contact_email: contactEmail,
      enable_sms: enableSms,
      enable_email: enableEmail,
      notify_sms_template: smsTemplate,
      notify_email_subject: emailSubject,
      notify_email_template: emailTemplate,
      notify_email_html: notifyEmailHtml,
      smtp_host: smtpHost,
      smtp_port: smtpPort || (smtpSecure === '1' ? '465' : '587'),
      smtp_user: smtpUser,
      smtp_from: smtpFrom,
      smtp_secure: smtpSecure
    }
    if (rawNotifyItems !== undefined) {
      entries.notify_items = JSON.stringify(notifyItems)
    }
    // SMTP 密码：仅在填写新值时更新，留空表示保持已保存的密码
    if (smtpPass) {
      entries.smtp_pass = smtpPass
    }

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      for (const [key, value] of Object.entries(entries)) {
        await conn.query(
          'INSERT INTO website_setting (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
          [key, value]
        )
      }
      await conn.commit()
      res.json({ ok: true })
    } catch (err) {
      await conn.rollback()
      throw err
    } finally {
      conn.release()
    }
  } catch (err) {
    next(err)
  }
})

// 通知测试：短信/邮箱返回渲染结果预览；WebHook 真实发送一次
adminSettingsRouter.post('/notifications/test', async (req, res, next) => {
  try {
    const method = String(req.body?.method ?? '').trim()
    if (!['sms', 'email', 'webhook'].includes(method)) {
      return res.status(400).json({ message: '通知方式不正确' })
    }
    const [rows] = await pool.query<any[]>(
      'SELECT setting_key, setting_value FROM website_setting WHERE setting_key IN (?)',
      [['site_title', 'contact_phone', 'contact_email', 'enable_sms', 'enable_email', 'notify_sms_template', 'notify_email_subject', 'notify_email_template', 'notify_email_html', 'notify_items', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'smtp_from', 'smtp_secure']]
    )
    const map = new Map(rows.map((row) => [String(row.setting_key), String(row.setting_value ?? '')]))

    if (method === 'sms') {
      const template = String(req.body?.template ?? map.get('notify_sms_template') ?? '')
      const rendered = renderTemplate(template, TEST_VARS)
      return res.json({ ok: true, method, rendered, message: '短信已生成（当前未配置短信网关，不会实际发送）' })
    }

    if (method === 'email') {
      const subject = renderTemplate(String(req.body?.subject ?? map.get('notify_email_subject') ?? ''), TEST_VARS)
      const template = String(req.body?.template ?? map.get('notify_email_template') ?? '')
      const rendered = renderTemplate(template, TEST_VARS)
      const send = req.body?.send === true || req.body?.send === 'true'
      const smtp = parseSmtpConfig(map)
      const html = req.body?.html === true || req.body?.html === 'true' || map.get('notify_email_html') === '1'
      if (send && smtp) {
        const to = String(map.get('contact_email') || '').trim()
        if (!to) {
          return res.status(400).json({ message: '请先填写通知邮箱（收件人）' })
        }
        try {
          await sendEmail(smtp, to, subject, rendered, html)
          return res.json({ ok: true, method, subject, rendered, html, message: '测试邮件已通过 SMTP 网关发送' })
        } catch (err) {
          return res.status(502).json({ message: `测试邮件发送失败：${(err as Error).message}` })
        }
      }
      return res.json({
        ok: true,
        method,
        subject,
        rendered,
        html,
        message: send ? '未配置 SMTP 网关，无法发送测试邮件' : (smtp ? '已配置 SMTP 网关，点击「发送测试邮件」可真实发送' : '邮件已生成（当前未配置 SMTP 网关，不会实际发送）')
      })
    }

    // webhook：优先使用请求内联配置（便于未保存前测试），否则使用已保存配置
    let webhook: WebhookConfig
    if (req.body?.webhook && typeof req.body.webhook === 'object') {
      webhook = {
        enabled: true,
        name: String(req.body.webhook.name ?? '').trim(),
        url: String(req.body.webhook.url ?? '').trim(),
        method: req.body.webhook.method || 'POST',
        contentType: req.body.webhook.contentType || 'application/json',
        body: String(req.body.webhook.body ?? ''),
        headers: Array.isArray(req.body.webhook.headers) ? req.body.webhook.headers.map((h: any) => ({ key: String(h?.key ?? '').trim(), value: String(h?.value ?? '') })) : []
      }
      const error = validateWebhook(webhook)
      if (error) return res.status(400).json({ message: `${webhook.name ? `WebHook「${webhook.name}」：` : ''}${error}` })
    } else {
      const name = String(req.body?.name ?? '').trim()
      const saved = parseNotifyItems(map.get('notify_items') || '', map).find((item) => item.type === 'webhook' && item.name === name)
      if (!saved) {
        return res.status(400).json({ message: '未找到该 WebHook 配置，请先保存后再测试' })
      }
      webhook = {
        enabled: true,
        name: saved.name,
        url: String(saved.url ?? ''),
        method: saved.method ?? 'POST',
        contentType: saved.contentType ?? 'application/json',
        body: String(saved.body ?? ''),
        headers: saved.headers ?? []
      }
    }

    let blocked: string | null = null
    try {
      blocked = await isBlockedWebhookUrl(webhook.url)
    } catch (err) {
      return res.status(400).json({ message: `${webhook.name ? `WebHook「${webhook.name}」：` : ''}${(err as Error).message || '域名解析失败'}` })
    }
    if (blocked) {
      return res.status(400).json({ message: `${webhook.name ? `WebHook「${webhook.name}」：` : ''}${blocked}` })
    }
    const result = await sendWebhook(webhook, TEST_VARS)
    if (result.status >= 200 && result.status < 300) {
      const businessError = webhookErrorFromBody(result.body)
      if (businessError) {
        return res.status(502).json({ message: `WebHook 返回业务错误：${businessError}` })
      }
      res.json({ ok: true, method, status: result.status, response: result.body, message: 'WebHook 测试通知发送成功' })
    } else {
      res.status(502).json({ message: `WebHook 返回 HTTP ${result.status}：${result.body || '无响应内容'}` })
    }
  } catch (err) {
    if (err instanceof TypeError && String((err as any).cause?.code || '').startsWith('ERR_')) {
      return res.status(400).json({ message: 'WebHook 发送失败，请检查 Post URL 与网络连接' })
    }
    next(err)
  }
})

// 修改管理员密码：验证当前密码后写入数据库（优先于环境变量 ADMIN_PASS）
adminSettingsRouter.post('/password', async (req, res, next) => {
  try {
    const oldPassword = String(req.body?.oldPassword ?? '')
    const newPassword = String(req.body?.newPassword ?? '')
    if (!oldPassword) {
      return res.status(400).json({ message: '请输入当前密码' })
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).json({ message: '新密码长度需为 8-72 个字符' })
    }
    if (!(await verifyAdminPass(oldPassword))) {
      return res.status(401).json({ message: '当前密码不正确' })
    }
    if (oldPassword === newPassword) {
      return res.status(400).json({ message: '新密码不能与当前密码相同' })
    }
    await setAdminPass(newPassword)
    res.json({ ok: true, message: '密码已修改，下次登录请使用新密码' })
  } catch (err) {
    next(err)
  }
})
