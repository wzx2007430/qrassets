import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const logsRouter = Router()

logsRouter.use(requireAuth)

// 日志类型中文名（前端同时维护图标与配色，这里仅输出标签）
const ACTION_LABELS: Record<string, string> = {
  add: '添加资产',
  update: '修改资产',
  delete: '删除资产',
  import: '批量导入',
  batch: '批量修改',
  lost: '丢失登记',
  recover: '找回恢复',
  close: '办结记录'
}

// 将 UTC 时间统一输出为北京时间（UTC+8）字符串 YYYY-MM-DD HH:mm
function formatDateTime(value: any) {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  if (isNaN(d.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  const beijing = new Date(d.getTime() + 8 * 3600 * 1000)
  return `${beijing.getUTCFullYear()}-${pad(beijing.getUTCMonth() + 1)}-${pad(beijing.getUTCDate())} ${pad(beijing.getUTCHours())}:${pad(beijing.getUTCMinutes())}`
}

function toPositiveInt(value: unknown, fallback: number, max?: number) {
  const raw = typeof value === 'string' ? value : String(value ?? '')
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return max !== undefined && parsed > max ? max : parsed
}

function escapeLike(value: string) {
  return value.replace(/[!%_]/g, '!$&')
}

function mapLog(row: any) {
  return {
    ID: row.ID,
    SN: String(row.SN ?? ''),
    TAG: String(row.TAG ?? ''),
    TYPE: String(row.TYPE ?? ''),
    CAT: String(row.CAT ?? ''),
    ACTION: String(row.ACTION),
    ACTION_LABEL: ACTION_LABELS[String(row.ACTION)] || String(row.ACTION),
    TIME: formatDateTime(row.CREATED_AT)
  }
}

// 系统操作日志分页列表（按变动时间倒序）
logsRouter.get('/', async (req, res, next) => {
  try {
    const page = toPositiveInt(req.query.page, 1)
    const limit = toPositiveInt(req.query.limit, 20, 500)
    const q = String(req.query.q || '').trim().slice(0, 100)
    const action = String(req.query.action || '').trim()

    const where: string[] = []
    const params: any[] = []
    if (q) {
      where.push("(SN LIKE ? ESCAPE '!' OR TAG LIKE ? ESCAPE '!')")
      const like = `%${escapeLike(q)}%`
      params.push(like, like)
    }
    if (ACTION_LABELS[action]) {
      where.push('ACTION = ?')
      params.push(action)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
    const order = 'ORDER BY l.ID DESC'
    const [[countRows], [rows]] = await Promise.all([
      pool.query<any[]>(`SELECT COUNT(*) AS cnt FROM operation_log l ${whereSql}`, params),
      pool.query<any[]>(`SELECT l.ID, l.SN, l.TAG, l.TYPE, l.CAT, l.ACTION, l.CREATED_AT FROM operation_log l ${whereSql} ${order} LIMIT ? OFFSET ?`, [...params, limit, (page - 1) * limit])
    ])
    const total = Number(countRows[0]?.cnt || 0)
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const currentPage = Math.min(page, totalPages)
    let pageRows = rows
    if (page !== currentPage) {
      const [clampedRows] = await pool.query<any[]>(
        `SELECT l.ID, l.SN, l.TAG, l.TYPE, l.CAT, l.ACTION, l.CREATED_AT FROM operation_log l ${whereSql} ${order} LIMIT ? OFFSET ?`,
        [...params, limit, (currentPage - 1) * limit]
      )
      pageRows = clampedRows
    }
    res.json({ logs: pageRows.map(mapLog), total, page: currentPage, limit, totalPages })
  } catch (err) {
    next(err)
  }
})

// 日志详情（含完整变动说明）
logsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: '日志 ID 格式不正确' })
    }
    const [rows] = await pool.query<any[]>('SELECT * FROM operation_log WHERE ID = ?', [id])
    if (!rows.length) {
      return res.status(404).json({ message: '未找到该日志记录' })
    }
    const row = rows[0]
    res.json({
      ...mapLog(row),
      DETAIL: String(row.DETAIL ?? '')
    })
  } catch (err) {
    next(err)
  }
})
