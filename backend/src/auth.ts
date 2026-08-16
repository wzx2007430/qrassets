import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { config } from './config.js'

export interface AuthPayload {
  username: string
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthPayload
    }
  }
}

export function signToken(username: string) {
  return jwt.sign({ username }, config.jwtSecret, { expiresIn: '12h' })
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) {
    return res.status(401).json({ message: '请先登录' })
  }
  try {
    req.auth = jwt.verify(token, config.jwtSecret) as AuthPayload
    next()
  } catch {
    return res.status(401).json({ message: '登录已过期，请重新登录' })
  }
}