import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const devicesRouter = Router()

const DEVICE_COLUMNS = ['ID', 'SN', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2', 'SHOW_NOTE', 'SHOW_N1', 'SHOW_N2']
const IMPORT_ROW_LIMIT = 5000
const EXPORT_ROW_LIMIT = 20000
const SN_NO_LIMIT = 9999
const DEVICE_WRITE_LOCK = 'qrservice_device_write'
const TIME_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

type DeviceQuery = { whereSql: string; params: any[]; sort: string; dir: 'ASC' | 'DESC' }

function buildDeviceQuery(req: any): DeviceQuery {
  const q = String(req.query.q || '').trim()
  const cat = String(req.query.cat || '').trim().toUpperCase()
  const typeFilter = String(req.query.type || '').trim()
  const timeFilter = String(req.query.time || '').trim()
  const sortRaw = String(req.query.sort || 'ID')
  const sort = DEVICE_COLUMNS.includes(sortRaw) ? sortRaw : 'ID'
  const dir = String(req.query.dir || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC'

  const where: string[] = []
  const params: any[] = []
  if (q) {
    where.push('(ID LIKE ? OR SN LIKE ? OR TAG LIKE ? OR TYPE LIKE ? OR TIME LIKE ? OR NOTE LIKE ? OR N1 LIKE ? OR N2 LIKE ?)')
    const like = `%${q}%`
    params.push(like, like, like, like, like, like, like, like)
  }
  if (/^[A-Z]$/.test(cat)) {
    where.push('UPPER(SUBSTRING(SN, 2, 1)) = ?')
    params.push(cat)
  }
  if (typeFilter) {
    where.push('TYPE = ?')
    params.push(typeFilter)
  }
  if (TIME_PATTERN.test(timeFilter)) {
    where.push('TIME = ?')
    params.push(timeFilter)
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : ''
  return { whereSql, params, sort, dir }
}

function csvCell(value: unknown) {
  const text = csvText(value)
  return `"${text.replace(/"/g, '""')}"`
}

function csvText(value: unknown) {
  const text = value == null ? '' : String(value)
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

function importText(value: unknown) {
  return value == null ? '' : String(value).trim()
}

async function acquireDeviceWriteLock(conn: any) {
  const [rows] = await conn.query(`SELECT GET_LOCK('${DEVICE_WRITE_LOCK}', 10) AS locked`)
  if (Number(rows[0]?.locked) !== 1) {
    throw new Error('系统繁忙，请稍后重试')
  }
}

async function releaseDeviceWriteLock(conn: any) {
  await conn.query(`SELECT RELEASE_LOCK('${DEVICE_WRITE_LOCK}')`)
}

async function getNextDeviceId(conn: any) {
  const [rows] = await conn.query('SELECT MAX(ID) AS max_id FROM device')
  return Number(rows[0]?.max_id || 0) + 1
}

async function getNextSnNo(conn: any, cat: string) {
  const [rows] = await conn.query(
    "SELECT MAX(CAST(SUBSTRING(SN, 3, 4) AS UNSIGNED)) AS max_no FROM device WHERE UPPER(SUBSTRING(SN, 2, 1)) = ? AND CHAR_LENGTH(SN) >= 9 AND SUBSTRING(SN, 1, 1) = 'W'",
    [cat]
  )
  return Number(rows[0]?.max_no || 0) + 1
}

function buildSn(cat: string, no: number) {
  if (no > SN_NO_LIMIT) {
    throw new Error(`类别 ${cat} 的 SN 序号已超过 ${SN_NO_LIMIT}，请调整数据后重试`)
  }
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  const rand = Array.from({ length: 3 }, () => letters[Math.floor(Math.random() * 26)]).join('')
  return `W${cat}${String(no).padStart(4, '0')}${rand}`
}

async function loadExistingSns(conn: any, sns: string[]) {
  const existing = new Set<string>()
  for (let i = 0; i < sns.length; i += 1000) {
    const chunk = sns.slice(i, i + 1000)
    const [rows] = await conn.query('SELECT SN FROM device WHERE SN IN (?)', [chunk])
    for (const row of rows) existing.add(row.SN)
  }
  return existing
}

function createImportSnRows(cat: string, normalized: any[], startNo: number) {
  let nextNo = startNo
  return normalized.map((row) => {
    const no = nextNo++
    return { ...row, no, sn: buildSn(cat, no) }
  })
}

devicesRouter.get('/export', requireAuth, async (req, res, next) => {
  try {
    const idsRaw = String(req.query.ids || '').trim()
    const ids = idsRaw
      ? [...new Set(idsRaw.split(',').map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))]
      : []
    const query = buildDeviceQuery(req)
    const whereSql = ids.length ? 'WHERE ID IN (?)' : query.whereSql
    const params = ids.length ? [ids] : query.params

    const [rows] = await pool.query<any[]>(
      `SELECT ID, SN, TAG, TYPE, TIME, STATUS, NOTE, N1, N2, SHOW_NOTE, SHOW_N1, SHOW_N2 FROM device ${whereSql} ORDER BY \`${query.sort}\` ${query.dir} LIMIT ?`,
      [...params, EXPORT_ROW_LIMIT + 1]
    )
    if (rows.length > EXPORT_ROW_LIMIT) {
      return res.status(413).json({ message: `导出数据超过 ${EXPORT_ROW_LIMIT} 行，请缩小筛选范围` })
    }

    const header = ['ID', 'SN', '标签类别', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2', 'SHOW_NOTE', 'SHOW_N1', 'SHOW_N2']
    const exportRows = rows.map((row) => ({
      ID: row.ID,
      SN: row.SN,
      '标签类别': String(row.SN || '').charAt(1).toUpperCase() || '',
      TAG: row.TAG,
      TYPE: row.TYPE,
      TIME: row.TIME,
      STATUS: row.STATUS === 0 ? '丢失' : '已登记',
      NOTE: row.NOTE,
      N1: row.N1,
      N2: row.N2,
      SHOW_NOTE: row.SHOW_NOTE === 0 ? 0 : 1,
      SHOW_N1: row.SHOW_N1 === 0 ? 0 : 1,
      SHOW_N2: row.SHOW_N2 === 0 ? 0 : 1
    }))

    if (String(req.query.format || '').toLowerCase() === 'json') {
      return res.json({ columns: header, rows: exportRows })
    }

    const csv = '\uFEFF' + [header, ...exportRows.map((row) => header.map((key) => (row as any)[key]))].map((cols) => cols.map(csvCell).join(',')).join('\r\n')
    const date = new Date().toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="assets-${date}.csv"`)
    res.send(csv)
  } catch (err) {
    next(err)
  }
})

devicesRouter.post('/import', requireAuth, async (req, res, next) => {
  try {
    const cat = importText(req.body?.cat).toUpperCase()
    if (!/^[A-Z]$/.test(cat)) {
      return res.status(400).json({ message: '请选择 A-Z 的导入类别' })
    }

    const input = Array.isArray(req.body?.rows) ? req.body.rows : []
    if (!input.length) {
      return res.status(400).json({ message: '请选择包含资产数据的文件' })
    }
    if (input.length > IMPORT_ROW_LIMIT) {
      return res.status(400).json({ message: `单次最多导入 ${IMPORT_ROW_LIMIT} 行` })
    }

    const [categoryRows] = await pool.query<any[]>('SELECT name, code FROM category')
    const categoryByCode = new Map<string, string>(categoryRows.map((row) => [String(row.code || ''), row.name]))

    const normalized: any[] = []
    const errors: { row: number; message: string }[] = []
    for (let i = 0; i < input.length; i++) {
      const raw = input[i] || {}
      const rowNumber = i + 2
      try {
        const tag = importText(raw.TAG)
        if (!tag) throw new Error('TAG 不能为空')
        if (tag.length > 255) throw new Error('TAG 长度不能超过 255 个字符')

        const rawTypeCode = importText(raw.TYPE)
        const typeCode = /^\d{1,2}$/.test(rawTypeCode) ? rawTypeCode.padStart(2, '0') : rawTypeCode
        if (!/^\d{2}$/.test(typeCode)) throw new Error('TYPE 必须填写两位类别识别码')
        const type = categoryByCode.get(typeCode)
        if (!type) throw new Error(`TYPE 识别码 ${typeCode} 不存在`)

        const time = importText(raw.TIME)
        if (!TIME_PATTERN.test(time)) throw new Error('TIME 格式必须为 YYYY-MM，且月份在 01-12 之间')

        normalized.push({
          tag,
          type,
          time,
          note: importText(raw.NOTE),
          n1: importText(raw.N1),
          n2: importText(raw.N2)
        })
      } catch (err: any) {
        errors.push({ row: rowNumber, message: err?.message || '数据格式不正确' })
      }
    }

    if (errors.length) {
      const first = errors[0]
      return res.status(400).json({
        message: `第 ${first.row} 行：${first.message}${errors.length > 1 ? `（共 ${errors.length} 个问题）` : ''}`,
        errors: errors.slice(0, 50)
      })
    }

    const conn = await pool.getConnection()
    let locked = false
    try {
      await acquireDeviceWriteLock(conn)
      locked = true
      await conn.beginTransaction()

      const nextId = await getNextDeviceId(conn)
      const startNo = await getNextSnNo(conn, cat)
      const importRows = createImportSnRows(cat, normalized, startNo)
      const existingSns = await loadExistingSns(conn, importRows.map((row) => row.sn))
      for (const row of importRows) {
        while (existingSns.has(row.sn)) {
          row.sn = buildSn(cat, row.no)
        }
        existingSns.add(row.sn)
      }

      const values = importRows.map((row, index) => [
        nextId + index,
        row.sn,
        row.tag,
        row.type,
        row.time,
        row.note,
        row.n1,
        row.n2,
        1,
        1,
        1,
        1
      ])
      await conn.query(
        'INSERT INTO device (ID, SN, TAG, TYPE, TIME, NOTE, N1, N2, STATUS, SHOW_NOTE, SHOW_N1, SHOW_N2) VALUES ?',
        [values]
      )

      await conn.commit()
      res.json({ ok: true, imported: normalized.length })
    } catch (err) {
      if (locked) await conn.rollback().catch(() => {})
      throw err
    } finally {
      if (locked) await releaseDeviceWriteLock(conn).catch(() => {})
      conn.release()
    }
  } catch (err) {
    next(err)
  }
})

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
    const page = Math.max(1, Number(req.query.page || 1))
    const limit = Math.min(5000, Math.max(1, Number(req.query.limit || 20)))
    const { whereSql, params, sort, dir } = buildDeviceQuery(req)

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
    if (time && !TIME_PATTERN.test(time)) {
      return res.status(400).json({ message: 'TIME 格式必须为 YYYY-MM，且月份在 01-12 之间' })
    }

    const conn = await pool.getConnection()
    let locked = false
    try {
      await acquireDeviceWriteLock(conn)
      locked = true
      await conn.beginTransaction()

      const id = await getNextDeviceId(conn)
      const no = await getNextSnNo(conn, cat)
      let sn = buildSn(cat, no)
      const existingSns = await loadExistingSns(conn, [sn])
      while (existingSns.has(sn)) sn = buildSn(cat, no)

      await conn.query(
        'INSERT INTO device (ID, SN, TAG, TYPE, TIME, NOTE, N1, N2, STATUS, SHOW_NOTE, SHOW_N1, SHOW_N2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, sn, tag, type, time, note, n1, n2, status, showNote, showN1, showN2]
      )
      if (type) {
        await conn.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
      }

      await conn.commit()
      res.status(201).json({ ID: id, SN: sn })
    } catch (err) {
      if (locked) await conn.rollback().catch(() => {})
      throw err
    } finally {
      if (locked) await releaseDeviceWriteLock(conn).catch(() => {})
      conn.release()
    }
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
    if (time && !TIME_PATTERN.test(time)) {
      return res.status(400).json({ message: 'TIME 格式必须为 YYYY-MM，且月份在 01-12 之间' })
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
    let locked = false
    try {
      await acquireDeviceWriteLock(conn)
      locked = true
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
      if (locked) await conn.rollback().catch(() => {})
      throw err
    } finally {
      if (locked) await releaseDeviceWriteLock(conn).catch(() => {})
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
