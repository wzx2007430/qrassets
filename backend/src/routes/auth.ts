import { Router } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'
import { signToken } from '../auth.js'
import { verifyAdminPass } from '../admin-pass.js'
import { createRateLimiter } from '../rate-limit.js'

export const authRouter = Router()

const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 5
const loginLimiter = createRateLimiter(LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS)

function safeEqual(left: string, right: string) {
  const leftHash = createHash('sha256').update(left).digest()
  const rightHash = createHash('sha256').update(right).digest()
  return timingSafeEqual(leftHash, rightHash)
}

authRouter.post('/login', async (req, res) => {
  const username = String(req.body?.username || '').trim()
  const password = String(req.body?.password || '')
  if (!username || !password) {
    return res.status(400).json({ message: '用户名和密码不能为空' })
  }

  const attemptKey = `${req.ip || 'unknown'}:${username}`
  const blockMs = loginLimiter.blockMs(attemptKey)
  if (blockMs > 0) {
    return res.status(429).json({ message: `登录尝试次数过多，请在 ${Math.ceil(blockMs / 60000)} 分钟后重试` })
  }

  if (safeEqual(username, config.adminUser) && (await verifyAdminPass(password))) {
    loginLimiter.reset(attemptKey)
    res.json({ token: signToken(username) })
  } else {
    loginLimiter.record(attemptKey)
    res.status(401).json({ message: '用户名或密码错误' })
  }
})
