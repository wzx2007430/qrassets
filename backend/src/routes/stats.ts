import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const statsRouter = Router()

statsRouter.get('/', requireAuth, async (_req, res, next) => {
  try {
    const [totalRows] = await pool.query<any[]>('SELECT COUNT(*) AS c FROM device')
    const total = Number(totalRows[0]?.c || 0)

    const [statusRows] = await pool.query<any[]>(
      'SELECT STATUS, COUNT(*) AS c FROM device GROUP BY STATUS'
    )
    let registered = 0
    let lost = 0
    for (const row of statusRows) {
      if (Number(row.STATUS) === 0) lost = Number(row.c)
      else registered = Number(row.c)
    }

    const [typeRows] = await pool.query<any[]>(
      "SELECT TYPE AS name, COUNT(*) AS count FROM device WHERE TYPE IS NOT NULL AND TYPE <> '' GROUP BY TYPE ORDER BY count DESC, name ASC"
    )

    const [catRows] = await pool.query<any[]>(
      "SELECT UPPER(SUBSTRING(SN, 2, 1)) AS name, COUNT(*) AS count FROM device WHERE SN IS NOT NULL AND CHAR_LENGTH(SN) >= 2 AND SUBSTRING(SN, 2, 1) REGEXP '[A-Za-z]' GROUP BY name ORDER BY name"
    )

    const [monthRows] = await pool.query<any[]>(
      "SELECT TIME AS month, COUNT(*) AS count FROM device WHERE TIME IS NOT NULL AND TIME <> '' GROUP BY TIME ORDER BY TIME DESC LIMIT 12"
    )
    const byMonth = monthRows.reverse()

    const [recentRows] = await pool.query<any[]>(
      'SELECT ID, SN, TAG, TYPE, TIME, STATUS FROM device ORDER BY ID DESC LIMIT 100'
    )

    res.json({
      total,
      registered,
      lost,
      byType: typeRows,
      byCategory: catRows,
      byMonth,
      recent: recentRows
    })
  } catch (err) {
    next(err)
  }
})