import { Router } from 'express'
import { config } from '../config.js'
import { signToken } from '../auth.js'

export const authRouter = Router()

authRouter.post('/login', (req, res) => {
  const username = String(req.body?.username || '').trim()
  const password = String(req.body?.password || '')
  if (username === config.adminUser && password === config.adminPass) {
    res.json({ token: signToken(username) })
  } else {
    res.status(401).json({ message: '用户名或密码错误' })
  }
})