import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const lostDevicesRouter = Router()

lostDevicesRouter.use(requireAuth)

// 遗失记录列表字段：设备信息通过 LEFT JOIN 关联（避免记录随设备删除而丢失 SN）
const LOST_RECORD_SELECT = `
  SELECT lr.ID, lr.DEVICE_ID, lr.SN, lr.LOST_TIME, lr.CLOSED_TIME, lr.STATUS,
         d.TAG, d.TYPE, d.TIME, d.NOTE, d.N1, d.N2
  FROM lost_record lr
  LEFT JOIN device d ON d.ID = lr.DEVICE_ID
`

// 将 UTC 时间统一输出为北京时间（UTC+8）字符串 YYYY-MM-DD HH:mm
function formatDateTime(value: any) {
  if (!value) return null
  const d = value instanceof Date ? value : new Date(value)
  if (isNaN(d.getTime())) return String(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  const beijing = new Date(d.getTime() + 8 * 3600 * 1000)
  return `${beijing.getUTCFullYear()}-${pad(beijing.getUTCMonth() + 1)}-${pad(beijing.getUTCDate())} ${pad(beijing.getUTCHours())}:${pad(beijing.getUTCMinutes())}`
}

function mapLostRecord(row: any) {
  return {
    ID: row.ID,
    DEVICE_ID: row.DEVICE_ID,
    SN: row.SN,
    TAG: row.TAG ?? '',
    TYPE: row.TYPE ?? '',
    TIME: row.TIME ?? '',
    NOTE: row.NOTE ?? '',
    N1: row.N1 ?? '',
    N2: row.N2 ?? '',
    LOST_TIME: formatDateTime(row.LOST_TIME),
    CLOSED_TIME: formatDateTime(row.CLOSED_TIME),
    STATUS: Number(row.STATUS),
    IS_CLOSED: Number(row.STATUS),
    '标签类别': String(row.SN || '').charAt(1).toUpperCase() || ''
  }
}

// 获取待处理的遗失记录列表
lostDevicesRouter.get('/', async (_req, res, next) => {
  try {
    const [rows] = await pool.query<any[]>(
      `${LOST_RECORD_SELECT} WHERE lr.STATUS = 0 ORDER BY lr.LOST_TIME DESC, lr.ID DESC`
    )
    res.json({ devices: rows.map(mapLostRecord) })
  } catch (err) {
    next(err)
  }
})

// 办结某条遗失记录（记录 ID）
lostDevicesRouter.post('/:id/close', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: '遗失记录 ID 格式不正确' })
    }

    const [rows] = await pool.query<any[]>(
      'SELECT ID, DEVICE_ID, SN, STATUS FROM lost_record WHERE ID = ?',
      [id]
    )
    if (!rows.length) {
      return res.status(404).json({ message: '未找到该遗失记录' })
    }
    const record = rows[0]
    if (Number(record.STATUS) !== 0) {
      return res.status(400).json({ message: '该遗失记录已办结' })
    }

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await conn.query('UPDATE lost_record SET STATUS = 1, CLOSED_TIME = NOW() WHERE ID = ?', [id])
      // 若该资产没有其他待处理记录，则恢复为已登记并标记已办结
      const [open] = await conn.query<any[]>(
        'SELECT COUNT(*) AS c FROM lost_record WHERE DEVICE_ID = ? AND STATUS = 0',
        [record.DEVICE_ID]
      )
      if (Number(open[0]?.c || 0) === 0) {
        await conn.query('UPDATE device SET STATUS = 1, IS_CLOSED = 1 WHERE ID = ?', [record.DEVICE_ID])
      }
      await conn.commit()
      res.json({ ok: true })
    } catch (err) {
      await conn.rollback().catch(() => {})
      throw err
    } finally {
      conn.release()
    }
  } catch (err) {
    next(err)
  }
})

// 获取已办结的遗失记录列表（同一资产可有多条历史记录）
lostDevicesRouter.get('/closed', async (_req, res, next) => {
  try {
    const [rows] = await pool.query<any[]>(
      `${LOST_RECORD_SELECT} WHERE lr.STATUS = 1 ORDER BY lr.CLOSED_TIME DESC, lr.ID DESC`
    )
    res.json({ devices: rows.map(mapLostRecord) })
  } catch (err) {
    next(err)
  }
})