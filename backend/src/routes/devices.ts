import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'
import { verifyAdminPass } from '../admin-pass.js'
import { createRateLimiter } from '../rate-limit.js'
import { snCategory, writeOperationLog } from '../log.js'
import { notifyLost } from '../notify.js'

export const devicesRouter = Router()
export const publicDevicesRouter = Router()

devicesRouter.use(requireAuth)

const DEVICE_COLUMNS = ['ID', 'SN', 'TAG', 'TYPE', 'TIME', 'STATUS', 'NOTE', 'N1', 'N2', 'SHOW_NOTE', 'SHOW_N1', 'SHOW_N2']
const IMPORT_ROW_LIMIT = 5000
const EXPORT_ROW_LIMIT = 20000
const BATCH_ROW_LIMIT = 5000
const SEARCH_QUERY_LIMIT = 100
const TAG_LENGTH_LIMIT = 255
const LONG_TEXT_LENGTH_LIMIT = 1000000
const SN_NO_LIMIT = 9999
const DEVICE_WRITE_LOCK = 'qrservice_device_write'
const SN_RETRY_LIMIT = 200
const RECOVER_WINDOW_MS = 15 * 60 * 1000
const RECOVER_MAX_ATTEMPTS = 5
const FOUND_WINDOW_MS = 60 * 60 * 1000
const FOUND_MAX_ATTEMPTS = 20
const recoverLimiter = createRateLimiter(RECOVER_MAX_ATTEMPTS, RECOVER_WINDOW_MS)
const foundLimiter = createRateLimiter(FOUND_MAX_ATTEMPTS, FOUND_WINDOW_MS)
const TIME_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const SN_PATTERN = /^W[A-Za-z]\d{4}[A-Za-z]{3}$/

type DeviceQuery = { whereSql: string; params: any[]; sort: string; dir: 'ASC' | 'DESC' }

function toPositiveInt(value: unknown, fallback: number, max?: number) {
  const raw = typeof value === 'string' ? value : String(value ?? '')
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return max !== undefined && parsed > max ? max : parsed
}

function escapeLike(value: string) {
  return value.replace(/[!%_]/g, '!$&')
}

function buildDeviceQuery(req: any): DeviceQuery {
  const q = String(req.query.q || '').trim()
  if (q.length > SEARCH_QUERY_LIMIT) {
    const err = new Error(`搜索关键词不能超过 ${SEARCH_QUERY_LIMIT} 个字符`) as any
    err.statusCode = 400
    throw err
  }
  const cat = String(req.query.cat || '').trim().toUpperCase()
  const typeFilter = String(req.query.type || '').trim()
  const timeFilter = String(req.query.time || '').trim()
  const sortRaw = String(req.query.sort || 'ID')
  const sort = DEVICE_COLUMNS.includes(sortRaw) ? sortRaw : 'ID'
  const dir = String(req.query.dir || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC'

  const where: string[] = []
  const params: any[] = []
  if (q) {
    where.push("(ID LIKE ? ESCAPE '!' OR SN LIKE ? ESCAPE '!' OR TAG LIKE ? ESCAPE '!' OR TYPE LIKE ? ESCAPE '!' OR TIME LIKE ? ESCAPE '!' OR NOTE LIKE ? ESCAPE '!' OR N1 LIKE ? ESCAPE '!' OR N2 LIKE ? ESCAPE '!')")
    const like = `%${escapeLike(q)}%`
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

devicesRouter.get('/export', async (req, res, next) => {
  try {
    const idsRaw = String(req.query.ids || '').trim()
    const ids = idsRaw
      ? [...new Set(idsRaw.split(',').map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0))]
      : []
    if (ids.length > EXPORT_ROW_LIMIT) {
      return res.status(413).json({ message: `导出选中数据超过 ${EXPORT_ROW_LIMIT} 行，请缩小选择范围` })
    }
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
    const date = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="assets-${date}.csv"`)
    res.send(csv)
  } catch (err) {
    next(err)
  }
})

devicesRouter.post('/import', async (req, res, next) => {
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
        if (tag.length > TAG_LENGTH_LIMIT) throw new Error(`TAG 长度不能超过 ${TAG_LENGTH_LIMIT} 个字符`)

        const rawTypeCode = importText(raw.TYPE)
        const typeCode = /^\d{1,2}$/.test(rawTypeCode) ? rawTypeCode.padStart(2, '0') : rawTypeCode
        if (!/^\d{2}$/.test(typeCode)) throw new Error('TYPE 必须填写两位类别识别码')
        const type = categoryByCode.get(typeCode)
        if (!type) throw new Error(`TYPE 识别码 ${typeCode} 不存在`)

        const time = importText(raw.TIME)
        if (!TIME_PATTERN.test(time)) throw new Error('TIME 格式必须为 YYYY-MM，且月份在 01-12 之间')

        const note = importText(raw.NOTE)
        const n1 = importText(raw.N1)
        const n2 = importText(raw.N2)
        if (note.length > LONG_TEXT_LENGTH_LIMIT) throw new Error('NOTE 长度超出限制')
        if (n1.length > LONG_TEXT_LENGTH_LIMIT) throw new Error('N1 长度超出限制')
        if (n2.length > LONG_TEXT_LENGTH_LIMIT) throw new Error('N2 长度超出限制')

        normalized.push({
          tag,
          type,
          time,
          note,
          n1,
          n2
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
        let retry = 0
        while (existingSns.has(row.sn)) {
          if (retry++ >= SN_RETRY_LIMIT) {
            throw new Error('SN 生成冲突，请调整数据后重试')
          }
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
      await writeOperationLog(conn, {
        action: 'import',
        detail: `批量导入 ${importRows.length} 条资产（标签类别 ${cat}，起始 SN=${importRows[0]?.sn || '—'}）`
      })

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

publicDevicesRouter.get('/:sn', async (req, res, next) => {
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

devicesRouter.get('/', async (req, res, next) => {
  try {
    const page = toPositiveInt(req.query.page, 1)
    const limit = toPositiveInt(req.query.limit, 20, 5000)
    const { whereSql, params, sort, dir } = buildDeviceQuery(req)

    const pageSql = `SELECT ID, SN, TAG, TYPE, TIME, STATUS, NOTE, N1, N2, SHOW_NOTE, SHOW_N1, SHOW_N2 FROM device ${whereSql} ORDER BY \`${sort}\` ${dir} LIMIT ? OFFSET ?`

    // 计数、当前页、标签类别三个查询相互独立，并行执行减少远程数据库往返耗时
    const [[countRows], [rows], [catRows]] = await Promise.all([
      pool.query<any[]>(`SELECT COUNT(*) AS cnt FROM device ${whereSql}`, params),
      pool.query<any[]>(pageSql, [...params, limit, (page - 1) * limit]),
      pool.query<any[]>(
        "SELECT DISTINCT UPPER(SUBSTRING(SN, 2, 1)) AS c FROM device WHERE SN IS NOT NULL AND CHAR_LENGTH(SN) >= 2 AND SUBSTRING(SN, 2, 1) REGEXP '[A-Za-z]' ORDER BY c"
      )
    ])

    const total = Number(countRows[0]?.cnt || 0)
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const currentPage = Math.min(page, totalPages)
    const offset = (currentPage - 1) * limit

    // 请求页超出总页数时，按钳制后的页重新取一次，保持原有分页行为
    let pageRows = rows
    if (page !== currentPage) {
      const [clampedRows] = await pool.query<any[]>(pageSql, [...params, limit, offset])
      pageRows = clampedRows
    }

    const devices = pageRows.map((row) => ({
      ...row,
      '标签类别': String(row.SN || '').charAt(1).toUpperCase() || ''
    }))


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

devicesRouter.post('/', async (req, res, next) => {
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
    if (!tag) {
      return res.status(400).json({ message: 'TAG 不能为空' })
    }
    if (tag.length > TAG_LENGTH_LIMIT) {
      return res.status(400).json({ message: `TAG 长度不能超过 ${TAG_LENGTH_LIMIT} 个字符` })
    }
    if (!type) {
      return res.status(400).json({ message: 'TYPE 不能为空' })
    }
    if (type.length > 50) {
      return res.status(400).json({ message: 'TYPE 长度不能超过 50 个字符' })
    }
    if (!time) {
      return res.status(400).json({ message: 'TIME 不能为空' })
    }
    if (!TIME_PATTERN.test(time)) {
      return res.status(400).json({ message: 'TIME 格式必须为 YYYY-MM，且月份在 01-12 之间' })
    }
    if (note.length > LONG_TEXT_LENGTH_LIMIT || n1.length > LONG_TEXT_LENGTH_LIMIT || n2.length > LONG_TEXT_LENGTH_LIMIT) {
      return res.status(400).json({ message: 'NOTE / N1 / N2 内容长度超出限制' })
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
      let snRetry = 0
      while (existingSns.has(sn)) {
        if (snRetry++ >= SN_RETRY_LIMIT) {
          throw new Error('SN 生成冲突，请稍后重试')
        }
        sn = buildSn(cat, no)
      }

      await conn.query(
        'INSERT INTO device (ID, SN, TAG, TYPE, TIME, NOTE, N1, N2, STATUS, SHOW_NOTE, SHOW_N1, SHOW_N2) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, sn, tag, type, time, note, n1, n2, status, showNote, showN1, showN2]
      )
      if (type) {
        await conn.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
      }
      await writeOperationLog(conn, {
        deviceId: id,
        sn,
        tag,
        type,
        cat: snCategory(sn),
        action: 'add',
        detail: `新增资产：SN=${sn}，TAG=${tag || '—'}，类别=${type || '—'}，登记时间=${time || '—'}`
      })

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

devicesRouter.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: '资产 ID 格式不正确' })
    }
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

    if (!tag) {
      return res.status(400).json({ message: 'TAG 不能为空' })
    }
    if (tag.length > TAG_LENGTH_LIMIT) {
      return res.status(400).json({ message: `TAG 长度不能超过 ${TAG_LENGTH_LIMIT} 个字符` })
    }
    if (!type) {
      return res.status(400).json({ message: 'TYPE 不能为空' })
    }
    if (type.length > 50) {
      return res.status(400).json({ message: 'TYPE 长度不能超过 50 个字符' })
    }
    if (!time) {
      return res.status(400).json({ message: 'TIME 不能为空' })
    }
    if (!TIME_PATTERN.test(time)) {
      return res.status(400).json({ message: 'TIME 格式必须为 YYYY-MM，且月份在 01-12 之间' })
    }
    if (note.length > LONG_TEXT_LENGTH_LIMIT || n1.length > LONG_TEXT_LENGTH_LIMIT || n2.length > LONG_TEXT_LENGTH_LIMIT) {
      return res.status(400).json({ message: 'NOTE / N1 / N2 内容长度超出限制' })
    }
    // SN 一经生成则唯一不变：保留数据库原值，忽略请求中的 SN
    const [snRows] = await pool.query<any[]>('SELECT * FROM device WHERE ID = ?', [id])
    if (!snRows.length) {
      return res.status(404).json({ message: '未找到该资产' })
    }
    const sn = snRows[0].SN
    const currentStatus = snRows[0].STATUS
    const oldRow = snRows[0]
    
    // 冻结检查：丢失状态的资产不允许修改
    if (currentStatus === 0) {
      return res.status(403).json({ message: '该资产已标记为丢失，处于冻结状态，无法修改' })
    }
    
    // 当状态改为丢失 (STATUS=0) 时，自动重置 IS_CLOSED=0，以便再次出现在待处理列表
    const isClosed = status === 0 ? 0 : null
    const updateSql = isClosed !== null
      ? 'UPDATE device SET TAG=?, TYPE=?, TIME=?, NOTE=?, N1=?, N2=?, STATUS=?, IS_CLOSED=?, SHOW_NOTE=?, SHOW_N1=?, SHOW_N2=? WHERE ID=?'
      : 'UPDATE device SET TAG=?, TYPE=?, TIME=?, NOTE=?, N1=?, N2=?, STATUS=?, SHOW_NOTE=?, SHOW_N1=?, SHOW_N2=? WHERE ID=?'
    const updateParams = isClosed !== null
      ? [tag, type, time, note, n1, n2, status, isClosed, showNote, showN1, showN2, id]
      : [tag, type, time, note, n1, n2, status, showNote, showN1, showN2, id]
    let lostTime: Date | null = null
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await conn.query(updateSql, updateParams)
      if (status === 0) {
        // 状态改为丢失时创建一条遗失记录，登记时间为数据库当前时间
        await conn.query('INSERT INTO lost_record (DEVICE_ID, SN, STATUS) VALUES (?, ?, 0)', [id, sn])
        const [lostTimeRows] = await conn.query<any[]>('SELECT LOST_TIME FROM lost_record WHERE ID = LAST_INSERT_ID()')
        lostTime = lostTimeRows[0]?.LOST_TIME ?? null
      }
      if (type) {
        await conn.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
      }
      const changes: string[] = []
      if (String(oldRow.TAG ?? '') !== tag) changes.push(`TAG：${oldRow.TAG || '—'} → ${tag}`)
      if (String(oldRow.TYPE ?? '') !== type) changes.push(`类别：${oldRow.TYPE || '—'} → ${type}`)
      if (String(oldRow.TIME ?? '') !== time) changes.push(`登记时间：${oldRow.TIME || '—'} → ${time}`)
      if (Number(oldRow.STATUS) !== status) changes.push(`状态：${Number(oldRow.STATUS) === 0 ? '丢失' : '已登记'} → ${status === 0 ? '丢失' : '已登记'}`)
      if (String(oldRow.NOTE ?? '') !== note) changes.push('NOTE 内容有变动')
      if (String(oldRow.N1 ?? '') !== n1) changes.push('N1 内容有变动')
      if (String(oldRow.N2 ?? '') !== n2) changes.push('N2 内容有变动')
      if (Number(oldRow.SHOW_NOTE) !== showNote || Number(oldRow.SHOW_N1) !== showN1 || Number(oldRow.SHOW_N2) !== showN2) {
        changes.push('展示设置有变动')
      }
      const detail = changes.length ? `修改资产（${sn}）：${changes.join('；')}` : `修改资产（${sn}）：内容未变化`
      await writeOperationLog(conn, { deviceId: id, sn, tag, type, cat: snCategory(sn), action: 'update', detail })
      if (status === 0 && Number(oldRow.STATUS) === 1) {
        await writeOperationLog(conn, { deviceId: id, sn, tag, type, cat: snCategory(sn), action: 'lost', detail: `资产标记为丢失（SN=${sn}，TAG=${tag || '—'}）` })
      }
      if (status === 1 && Number(oldRow.STATUS) === 0) {
        await writeOperationLog(conn, { deviceId: id, sn, tag, type, cat: snCategory(sn), action: 'recover', detail: `资产恢复为已登记（SN=${sn}）` })
      }
      await conn.commit()
      if (status === 0 && Number(oldRow.STATUS) === 1) {
        // 资产被标记为丢失：异步发送遗失通知（短信/邮箱/WebHook），失败不影响主流程
        notifyLost({ ...oldRow, SN: sn, TAG: tag, TYPE: type, TIME: time, NOTE: note, N1: n1, N2: n2 }, lostTime || new Date())
      }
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

devicesRouter.post('/batch-update', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids)
      ? [...new Set(req.body.ids.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0))]
      : []
    if (!ids.length) {
      return res.status(400).json({ message: '请选择要修改的资产' })
    }
    if (ids.length > BATCH_ROW_LIMIT) {
      return res.status(400).json({ message: `单次最多修改 ${BATCH_ROW_LIMIT} 项资产` })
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
        'SELECT ID, SN, STATUS, TYPE, TAG, TIME, NOTE, N1, N2 FROM device WHERE ID IN (?)',
        [ids]
      )
      if (!rows.length) {
        await conn.rollback()
        return res.status(400).json({ message: '未找到选中的资产' })
      }
      const lostRows: any[] = []

      // 冻结检查：批量包含丢失资产时禁止修改标签类别
      if (cat && rows.some((row) => Number(row.STATUS) === 0)) {
        await conn.rollback()
        return res.status(403).json({ message: '所选资产包含丢失状态资产，无法批量修改标签类别' })
      }

      for (const row of rows) {
        let sn = row.SN
        if (cat && cat !== String(row.SN || '').charAt(1).toUpperCase()) {
          const currentSn = String(row.SN || '')
          if (!SN_PATTERN.test(currentSn)) {
            await conn.rollback()
            return res.status(400).json({ message: `资产 ${row.SN} 的 SN 格式异常，无法修改标签类别` })
          }
          sn = `W${cat}${currentSn.slice(2)}`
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
        const oldStatus = Number(row.STATUS)
        // 状态变为丢失时重置 IS_CLOSED=0，恢复已登记时置 1
        const isClosed = newStatus === 0 ? 0 : (oldStatus === 0 ? 1 : null)
        const updateSql = isClosed !== null
          ? 'UPDATE device SET SN = ?, STATUS = ?, IS_CLOSED = ?, TYPE = ? WHERE ID = ?'
          : 'UPDATE device SET SN = ?, STATUS = ?, TYPE = ? WHERE ID = ?'
        const updateParams = isClosed !== null
          ? [sn, newStatus, isClosed, newType, row.ID]
          : [sn, newStatus, newType, row.ID]
        await conn.query(updateSql, updateParams)
        if (newStatus === 0 && oldStatus !== 0) {
          // 批量改为丢失时创建遗失记录
          await conn.query('INSERT INTO lost_record (DEVICE_ID, SN, STATUS) VALUES (?, ?, 0)', [row.ID, row.SN])
          const [lostTimeRows] = await conn.query<any[]>('SELECT LOST_TIME FROM lost_record WHERE ID = LAST_INSERT_ID()')
          lostRows.push({ ...row, SN: sn, TYPE: newType, STATUS: newStatus, LOST_TIME: lostTimeRows[0]?.LOST_TIME ?? null })
          await writeOperationLog(conn, { deviceId: row.ID, sn: row.SN, tag: row.TAG, type: row.TYPE, cat: snCategory(row.SN), action: 'lost', detail: `批量修改：资产标记为丢失（SN=${row.SN}）` })
        } else if (newStatus === 1 && oldStatus === 0) {
          // 批量恢复已登记时，办结该资产所有待处理遗失记录
          await conn.query('UPDATE lost_record SET STATUS = 1, CLOSED_TIME = NOW() WHERE DEVICE_ID = ? AND STATUS = 0', [row.ID])
          await writeOperationLog(conn, { deviceId: row.ID, sn: row.SN, tag: row.TAG, type: row.TYPE, cat: snCategory(row.SN), action: 'recover', detail: `批量修改：资产恢复为已登记（SN=${row.SN}）` })
        }
      }

      const batchParts: string[] = [`共 ${rows.length} 项资产`]
      if (hasStatus) batchParts.push(`状态改为${Number(body.STATUS) === 0 ? '丢失' : '已登记'}`)
      if (type) batchParts.push(`类别=${type}`)
      if (cat) batchParts.push(`标签类别=${cat}`)
      await writeOperationLog(conn, { action: 'batch', detail: `批量修改：${batchParts.join('，')}` })

      if (type) {
        await conn.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [type])
      }
      await conn.commit()
      for (const lostRow of lostRows) {
        // 批量标记丢失：异步发送遗失通知（登记时间取数据库记录值）
        notifyLost(lostRow, lostRow.LOST_TIME || new Date())
      }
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

devicesRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: '资产 ID 格式不正确' })
    }
    const [rows] = await pool.query<any[]>('SELECT ID, STATUS, SN, TAG, TYPE FROM device WHERE ID=?', [id])
    if (!rows.length) {
      return res.status(404).json({ message: '未找到该资产' })
    }
    
    // 冻结检查：丢失状态的资产不允许删除
    if (rows[0].STATUS === 0) {
      return res.status(403).json({ message: '该资产已标记为丢失，处于冻结状态，无法删除' })
    }
    
    await pool.query('DELETE FROM device WHERE ID=?', [id])
    await writeOperationLog(pool, { deviceId: id, sn: rows[0].SN, tag: rows[0].TAG, type: rows[0].TYPE, cat: snCategory(rows[0].SN), action: 'delete', detail: `删除资产：SN=${rows[0].SN}，TAG=${rows[0].TAG || '—'}，类别=${rows[0].TYPE || '—'}` })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// 前台上报拾到：创建遗失记录（登记时间为数据库时间戳）并标记资产为丢失
publicDevicesRouter.post('/:sn/found', async (req, res, next) => {
  try {
    // 每 IP 每小时最多 20 次，防止批量伪造遗失记录
    const foundKey = req.ip || 'unknown'
    const foundBlockMs = foundLimiter.blockMs(foundKey)
    if (foundBlockMs > 0) {
      return res.status(429).json({ message: '上报过于频繁，请稍后再试' })
    }
    foundLimiter.record(foundKey)

    const sn = String(req.params.sn || '').trim()
    if (!sn) {
      return res.status(400).json({ message: '资产序列号不能为空' })
    }
    const [rows] = await pool.query<any[]>('SELECT ID, SN, STATUS, TAG, TYPE, TIME, NOTE, N1, N2 FROM device WHERE SN = ? LIMIT 1', [sn])
    if (!rows.length) {
      return res.status(404).json({ message: '未找到该资产信息' })
    }
    const device = rows[0]
    if (Number(device.STATUS) !== 1) {
      return res.status(400).json({ message: '该资产当前状态不是已登记，无法上报拾到' })
    }
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      await conn.query('INSERT INTO lost_record (DEVICE_ID, SN, STATUS) VALUES (?, ?, 0)', [device.ID, device.SN])
      const [lostTimeRows] = await conn.query<any[]>('SELECT LOST_TIME FROM lost_record WHERE ID = LAST_INSERT_ID()')
      await conn.query('UPDATE device SET STATUS = 0, IS_CLOSED = 0 WHERE ID = ?', [device.ID])
      await writeOperationLog(conn, { deviceId: device.ID, sn: device.SN, tag: device.TAG, type: device.TYPE, cat: snCategory(device.SN), action: 'lost', detail: `查询页上报拾到：资产标记为丢失（SN=${device.SN}，TAG=${device.TAG || '—'}）` })
      await conn.commit()
      // 上报拾到：异步发送遗失通知（短信/邮箱/WebHook），失败不影响主流程
      notifyLost(device, lostTimeRows[0]?.LOST_TIME || new Date())
      res.json({ ok: true, message: '已上报拾到，该物品已标记为丢失' })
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

publicDevicesRouter.post('/:sn/recover', async (req, res, next) => {
  try {
    // 每 IP 15 分钟内最多 5 次密码校验失败，防止在线暴力尝试管理员密码
    const recoverKey = req.ip || 'unknown'
    const recoverBlockMs = recoverLimiter.blockMs(recoverKey)
    if (recoverBlockMs > 0) {
      return res.status(429).json({ message: `尝试次数过多，请在 ${Math.ceil(recoverBlockMs / 60000)} 分钟后重试` })
    }

    const sn = String(req.params.sn).trim();
    if (!sn) {
      return res.status(400).json({ message: '资产序列号不能为空' });
    }
    
    const [rows] = await pool.query<any[]>('SELECT * FROM device WHERE SN=?', [sn]);
    if (!rows || !rows.length) {
      return res.status(404).json({ message: '未找到该资产' });
    }
    
    const device = rows[0];
    
    // 只允许恢复丢失状态的资产
    if (device.STATUS !== 0) {
      return res.status(400).json({ message: '该资产当前状态不是丢失，无法恢复' });
    }
    
    // 验证密码（从请求体中获取，支持数据库自定义密码或环境变量默认密码）
    const { password } = req.body;
    if (!(await verifyAdminPass(String(password || '')))) {
      recoverLimiter.record(recoverKey)
      return res.status(401).json({ message: '密码验证失败' });
    }
    recoverLimiter.reset(recoverKey)
    
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      // 办结该资产所有待处理遗失记录
      await conn.query('UPDATE lost_record SET STATUS = 1, CLOSED_TIME = NOW() WHERE DEVICE_ID = ? AND STATUS = 0', [device.ID])
      // 恢复状态：STATUS=1 (已登记), IS_CLOSED=1 (已办结)
      await conn.query('UPDATE device SET STATUS = 1, IS_CLOSED = 1 WHERE ID = ?', [device.ID])
      await writeOperationLog(conn, { deviceId: device.ID, sn: device.SN, tag: device.TAG, type: device.TYPE, cat: snCategory(device.SN), action: 'recover', detail: `失主找回：资产恢复为已登记（SN=${device.SN}，TAG=${device.TAG || '—'}）` })
      await conn.commit()
      res.json({ ok: true, message: '资产已恢复为已登记状态，并标记为已办结' })
    } catch (err) {
      await conn.rollback().catch(() => {})
      throw err
    } finally {
      conn.release()
    }
  } catch (err) {
    next(err);
  }
});
