import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'
import { setAdminPass, verifyAdminPass } from '../admin-pass.js'

const SETTING_KEYS = ['site_title', 'contact_phone', 'contact_email', 'enable_sms', 'enable_email'] as const

const DEFAULT_SETTINGS: Record<(typeof SETTING_KEYS)[number], string> = {
  site_title: 'Wxuann QR Service',
  contact_phone: '19524720430',
  contact_email: '',
  enable_sms: '1',
  enable_email: '1'
}

async function getSettings() {
  const [rows] = await pool.query<any[]>(
    'SELECT setting_key, setting_value FROM website_setting WHERE setting_key IN (?)',
    [SETTING_KEYS]
  )
  const valueMap = new Map(rows.map((row) => [String(row.setting_key), String(row.setting_value ?? '')]))
  const settings = Object.fromEntries(
    SETTING_KEYS.map((key) => [key, valueMap.has(key) ? valueMap.get(key)! : DEFAULT_SETTINGS[key]])
  ) as Record<(typeof SETTING_KEYS)[number], string>
  return settings
}

export const publicSettingsRouter = Router()

publicSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json(await getSettings())
  } catch (err) {
    next(err)
  }
})

export const adminSettingsRouter = Router()

adminSettingsRouter.use(requireAuth)

adminSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json(await getSettings())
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

    if (!siteTitle || siteTitle.length > 60) {
      return res.status(400).json({ message: '网站标题不能为空且不能超过 60 个字符' })
    }
    if (contactPhone && !/^[0-9+\-\s]{1,30}$/.test(contactPhone)) {
      return res.status(400).json({ message: '联系电话格式不正确' })
    }
    if (contactEmail && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail) || contactEmail.length > 120)) {
      return res.status(400).json({ message: '邮箱格式不正确' })
    }

    const entries: Record<string, string> = {
      site_title: siteTitle,
      contact_phone: contactPhone,
      contact_email: contactEmail,
      enable_sms: enableSms,
      enable_email: enableEmail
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
