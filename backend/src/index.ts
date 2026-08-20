import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { ensureSchema } from './db.js'
import { authRouter } from './routes/auth.js'
import { devicesRouter, publicDevicesRouter } from './routes/devices.js'
import { categoriesRouter } from './routes/categories.js'
import { lostDevicesRouter } from './routes/lost-devices.js'
import { logsRouter } from './routes/logs.js'
import { statsRouter } from './routes/stats.js'
import { adminSettingsRouter, publicSettingsRouter } from './routes/settings.js'

const app = express()

// 前端 nginx 反代时转发 X-Forwarded-For，保证 req.ip 为真实客户端 IP（限流依赖）
app.set('trust proxy', 1)

app.use(cors({ origin: config.corsOrigin }))
app.use(express.json({ limit: '15mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/auth', authRouter)
app.use('/api/devices', publicDevicesRouter)
app.use('/api/admin/devices', devicesRouter)
app.use('/api/admin/categories', categoriesRouter)
app.use('/api/admin/stats', statsRouter)
app.use('/api/admin/lost-devices', lostDevicesRouter)
app.use('/api/admin/logs', logsRouter)
app.use('/api/settings', publicSettingsRouter)
app.use('/api/admin/settings', adminSettingsRouter)

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  const statusCode = Number(err?.statusCode)
  const status = statusCode >= 400 && statusCode < 500 ? statusCode : 500
  res.status(status).json({ message: status === 500 ? '服务暂时不可用，请稍后重试' : String(err?.message || '请求参数错误') })
})

async function main() {
  await ensureSchema()
  app.listen(config.port, () => {
    console.log(`qrservice backend listening on :${config.port}`)
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
