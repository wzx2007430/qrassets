import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const devicesRouter = Router()

const DEVICE_COLUMNS = ['ID', 'SN', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2', 'SHOW_NOTE', 'SHOW_N1', 'SHOW_N2']

devicesRouter.get('/:sn', async (req, res, next) => {
  try {
    const sn = String(req.params.sn || '').trim()
    if (!sn) {
      return res.status(400).json({ message: 'SN 不能为空' })
    }
    const [rows] = await pool.query<any[]>(
      'SELECT * FROM device WHERE SN = ? LIMIT 1',
      [sn]
    )
    if (!rows.length) {
      return res.status(404).json({ message: '未找到该资产信息' })
    }
    const row = rows[0]
    res.json({
      ID: row.ID,
      SN: row.SN,
      TAG: row.TAG,
      TYPE: row.TYPE,
      TIME: row.TIME,
      STATUS: row.STATUS,
      NOTE: row.SHOW_NOTE === 0 ? '' : row.NOTE,
      N1: row.SHOW_N1 === 0 ? '' : row.N1,
      N2: row.SHOW_N2 === 0 ? '' : row.N2
    })
  } catch (err) {
    next(err)
  }
})

devicesRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim()
    const cat = String(req.query.cat || '').trim().toUpperCase()
    const typeFilter = String(req.query.type || '').trim()
    const timeFilter = String(req.query.time || '').trim()
    const sortRaw = String(req.query.sort || 'ID')
    const sort = DEVICE_COLUMNS.includes(sortRaw) ? sortRaw : 'ID'
    const dir = String(req.query.dir || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC'
    const page = Math.max(1, Number(req.query.page || 1))
    const limit = Math.min(5000, Math.max(1, Number(req.query.limit || 20)))

    const where: string[] = []
    const params: any[] = []
    if (q) {
      where.push('(ID LIKE ? OR SN LIKE ? OR TAG LIKE ? OR TYPE LIKE ? OR TIME LIKE ? OR NOTE LIKE ? OR N1 LIKE ? OR N2 LIKE ?)')
      const like = `%${q}%`
      params.push(like, like, like, like, like, like, like, like)
    }
    if (/^[A-Z]$/.test(cat)) {
      where.push("UPPER(SUBSTRING(SN, 2, 1)) = ?")
      params.push(cat)
    }
    if (typeFilter) {
      where.push('TYPE = ?')
      params.push(typeFilter)
    }
    if (/^\d{4}-\d{2}$/.test(timeFilter)) {
      where.push('TIME = ?')
      params.push(timeFilter)
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''

    const [countRows] = await pool.query<any[]>(`SELECT COUNT(*) AS cnt FROM device ${whereSql}`, params)
    const total = Number(countRows[0]?.cnt || 0)
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const currentPage = Math.min(page, totalPages)
    const offset = (currentPage - 1) * limit

    const [rows] = await pool.query<any[]>(
      `SELECT ID, SN, TAG, TYPE, TIME, STATUS, NOTE, N1, N2, SHOW_NOTE, SHOW_N1, SHOW_N2 FROM device ${whereSql} ORDER BY \`${sort}\` ${dir} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    )

    const devices = rows.map((row) => ({
      ...row,
      '标签类别': String(row.SN || '').charAt(1).toUpperCase() || ''
    }))

    const [catRows] = await pool.query<any[]>(
      "SELECT DISTINCT UPPER(SUBSTRING(SN, 2, 1)) AS c FROM device WHERE SN IS NOT NULL AND CHAR_LENGTH(SN) >= 2 AND SUBSTRING(SN, 2, 1) REGEXP '[A-Za-z]' ORDER BY c"
    )


    res.json({
      devices,
      columns: ['ID', 'SN', '标签类别', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2'],
      categories: catRows.map((r) => r.c),
      total,
      page: currentPage,
      limit,
      totalPages
    })
  } catch (err) {
    next(err)
  }
})

devicesRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const cat = String(req.body?.cat || 'A').trim().toUpperCase()
    const type = String(req.body?.TYPE || '').trim()
    const tag = String(req.body?.TAG || '').trim()
    const time = String(req.body?.TIME || '').trim()
    const note = String(req.body?.NOTE || '').trim()
    const n1 = String(req.body?.N1 || '').trim()
    const n2 = String(req.body?.N2 || '').trim()
    const status = req.body?.STATUS === 0 || req.body?.STATUS === '0' ? 0 : 1
    const showNote = req.body?.SHOW_NOTE === 0 || req.body?.SHOW_NOTE === '0' ? 0 : 1
    const showN1 = req.body?.SHOW_N1 === 0 || req.body?.SHOW_N1 === '0' ? 0 : 1
    const showN2 = req.body?.SHOW_N2 === 0 || req.body?.SHOW_N2 === '0' ? 0 : 1

    if (!/^[A-Z]$/.test(cat)) {
      return res.status(400).json({ message: '标签类别必须是 A-Z 字母' })
    }
    if (type.length > 50) {
      return res.status(400).json({ message: 'TYPE 长度不能超过 50 个字符' })
    }

    const [idRows] = await pool.query<any[]>('SELECT MAX(ID) AS max_id FROM device')
    const id = Number(idRows[0]?.max_id || 0) + 1
    const [noRows] = await pool.query<any[]>(
      "SELECT MAX(CAST(SUBSTRING(SN, 3, 4) AS UNSIGNED)) AS max_no FROM device WHERE UPPER(SUBSTRING(SN, 2, 1)) = ? AND CHAR_LENGTH(SN) >= 9 AND SUBSTRING(SN, 1, 1) = 'W'",
      [cat]
    )
    const no = Number(noRows[0]?.max_no || 0) + 1
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    const rand = Array.from({ length: 3 }, () => letters[Math.floor(Math.random() * 26)]).join('')
    const sn = `W${cat}${String(no).padStart(4, '0')}${rand}`

    await pool.query(
      'INSERT INTO device (ID, SN, TAG, TYPE, TIME, NOTE, N1, N2, STATUS, SHOW_NOTE, SHOW_N1, SHOW_N2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, sn, tag, type, time, note, n1, n2, status, showNote, showN1, showN2]
    )
    if (type) {
      await pool.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
    }
    res.status(201).json({ ID: id, SN: sn })
  } catch (err) {
    next(err)
  }
})

devicesRouter.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const type = String(req.body?.TYPE || '').trim()
    const tag = String(req.body?.TAG || '').trim()
    const time = String(req.body?.TIME || '').trim()
    const note = String(req.body?.NOTE || '').trim()
    const n1 = String(req.body?.N1 || '').trim()
    const n2 = String(req.body?.N2 || '').trim()
    const status = req.body?.STATUS === 0 || req.body?.STATUS === '0' ? 0 : 1
    const showNote = req.body?.SHOW_NOTE === 0 || req.body?.SHOW_NOTE === '0' ? 0 : 1
    const showN1 = req.body?.SHOW_N1 === 0 || req.body?.SHOW_N1 === '0' ? 0 : 1
    const showN2 = req.body?.SHOW_N2 === 0 || req.body?.SHOW_N2 === '0' ? 0 : 1

    if (type.length > 50) {
      return res.status(400).json({ message: 'TYPE 长度不能超过 50 个字符' })
    }
    // SN 一经生成则唯一不变：保留数据库原值，忽略请求中的 SN
    const [snRows] = await pool.query<any[]>('SELECT SN FROM device WHERE ID = ?', [id])
    if (!snRows.length) {
      return res.status(404).json({ message: '未找到该资产' })
    }
    const sn = snRows[0].SN
    await pool.query(
      'UPDATE device SET TAG=?, TYPE=?, TIME=?, NOTE=?, N1=?, N2=?, STATUS=?, SHOW_NOTE=?, SHOW_N1=?, SHOW_N2=? WHERE ID=?',
      [tag, type, time, note, n1, n2, status, showNote, showN1, showN2, id]
    )
    if (type) {
      await pool.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

devicesRouter.post('/batch-update', requireAuth, async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids)
      ? [...new Set(req.body.ids.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0))]
      : []
    if (!ids.length) {
      return res.status(400).json({ message: '请选择要修改的资产' })
    }

    const body = req.body || {}
    const hasStatus = body.STATUS === 0 || body.STATUS === 1 || body.STATUS === '0' || body.STATUS === '1'
    const type = typeof body.TYPE === 'string' ? body.TYPE.trim() : ''
    const cat = typeof body.cat === 'string' ? body.cat.trim().toUpperCase() : ''

    if (!hasStatus && !type && !cat) {
      return res.status(400).json({ message: '请至少选择一项要修改的内容' })
    }
    if (type.length > 50) {
      return res.status(400).json({ message: 'TYPE 长度不能超过 50 个字符' })
    }
    if (cat && !/^[A-Z]$/.test(cat)) {
      return res.status(400).json({ message: '标签类别必须是 A-Z 字母' })
    }

    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      const [rows] = await conn.query<any[]>(
        'SELECT ID, SN, STATUS, TYPE FROM device WHERE ID IN (?)',
        [ids]
      )
      if (!rows.length) {
        await conn.rollback()
        return res.status(400).json({ message: '未找到选中的资产' })
      }

      for (const row of rows) {
        let sn = row.SN
        if (cat && cat !== String(row.SN || '').charAt(1).toUpperCase()) {
          sn = `W${cat}${String(row.SN).slice(2)}`
          const [dup] = await conn.query<any[]>(
            'SELECT ID FROM device WHERE SN = ? AND ID <> ?',
            [sn, row.ID]
          )
          if (dup.length) {
            await conn.rollback()
            return res.status(400).json({ message: `资产 ${row.SN} 修改标签类别后与 ${sn} 冲突，请先调整` })
          }
        }
        const newStatus = hasStatus ? Number(body.STATUS) : Number(row.STATUS)
        const newType = type ? type : row.TYPE
        await conn.query(
          'UPDATE device SET SN = ?, STATUS = ?, TYPE = ? WHERE ID = ?',
          [sn, newStatus, newType, row.ID]
        )
      }

      if (type) {
        await conn.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
      }
      await conn.commit()
      res.json({ ok: true, updated: rows.length })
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

devicesRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    await pool.query('DELETE FROM device WHERE ID=?', [id])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})