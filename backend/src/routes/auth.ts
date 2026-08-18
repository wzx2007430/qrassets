import { Router } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'
import { signToken } from '../auth.js'
import { verifyAdminPass } from '../admin-pass.js'

export const authRouter = Router()

const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 5
const loginAttempts = new Map<string, { count: number; firstAt: number }>()

function safeEqual(left: string, right: string) {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}

function getLoginBlockMs(key: string) {
  const record = loginAttempts.get(key)
  if (!record) return 0
  const elapsed = Date.now() - record.firstAt
  if (elapsed >= LOGIN_WINDOW_MS || record.count < LOGIN_MAX_ATTEMPTS) return 0
  return LOGIN_WINDOW_MS - elapsed
}

function recordLoginFailure(key: string) {
  const now = Date.now()
  const record = loginAttempts.get(key)
  if (!record || now - record.firstAt >= LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAt: now })
  } else {
    record.count += 1
  }
  if (loginAttempts.size > 10000) {
    for (const [storedKey, value] of loginAttempts) {
      if (now - value.firstAt >= LOGIN_WINDOW_MS) loginAttempts.delete(storedKey)
    }
  }
}

authRouter.post('/login', async (req, res) => {
  const username = String(req.body?.username || '').trim()
  const password = String(req.body?.password || '')
  if (!username || !password) {
    return res.status(400).json({ message: '用户名和密码不能为空' })
  }

  const attemptKey = `${req.ip || 'unknown'}:${username}`
  const blockMs = getLoginBlockMs(attemptKey)
  if (blockMs > 0) {
    return res.status(429).json({ message: `登录尝试次数过多，请在 ${Math.ceil(blockMs / 60000)} 分钟后重试` })
  }

  if (safeEqual(username, config.adminUser) && (await verifyAdminPass(password))) {
    loginAttempts.delete(attemptKey)
    res.json({ token: signToken(username) })
  } else {
    recordLoginFailure(attemptKey)
    res.status(401).json({ message: '用户名或密码错误' })
  }
})
