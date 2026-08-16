import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { ensureSchema } from './db.js'
import { authRouter } from './routes/auth.js'
import { devicesRouter } from './routes/devices.js'
import { categoriesRouter } from './routes/categories.js'
import { statsRouter } from './routes/stats.js'

const app = express()

app.use(cors())
app.use(express.json({ limit: '15mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.use('/api/auth', authRouter)
app.use('/api/devices', devicesRouter)
app.use('/api/admin/devices', devicesRouter)
app.use('/api/admin/categories', categoriesRouter)
app.use('/api/admin/stats', statsRouter)

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err)
  res.status(500).json({ message: '服务暂时不可用，请稍后重试' })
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
