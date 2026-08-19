import { Router } from 'express'
import { nextCategoryCode, pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const categoriesRouter = Router()

categoriesRouter.get('/', requireAuth, async (_req, res, next) => {
  try {
    const [[categoryRows], [deviceRows]] = await Promise.all([
      pool.query<any[]>('SELECT name, code, 0 AS count FROM category ORDER BY name'),
      pool.query<any[]>(
        "SELECT TYPE AS name, COUNT(*) AS count FROM device WHERE TYPE IS NOT NULL AND TYPE <> '' GROUP BY TYPE"
      )
    ])
    const map = new Map<string, number>()
    for (const row of categoryRows) map.set(row.name, 0)
    for (const row of deviceRows) map.set(row.name, Number(row.count))
    const categoryCodeMap = new Map(categoryRows.map((row) => [row.name, String(row.code || '')]))
    const categories = Array.from(map.entries())
      .map(([name, count]) => ({ name, code: categoryCodeMap.get(name) || '', count }))
      .sort((a, b) => {
        const codeA = Number(a.code)
        const codeB = Number(b.code)
        const validA = Number.isInteger(codeA) && a.code !== ''
        const validB = Number.isInteger(codeB) && b.code !== ''
        if (validA && validB) return codeA - codeB
        if (validA !== validB) return validA ? -1 : 1
        return a.name.localeCompare(b.name)
      })
    res.json({ categories })
  } catch (err) {
    next(err)
  }
})

categoriesRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim()
    if (!name || name.length > 50) {
      return res.status(400).json({ message: '类别名称不能为空且不能超过 50 个字符' })
    }

    const conn = await pool.getConnection()
    let locked = false
    try {
      const [lockRows] = await conn.query<any[]>("SELECT GET_LOCK('qrservice_category_code', 10) AS locked")
      if (Number(lockRows[0]?.locked) !== 1) {
        return res.status(503).json({ message: '系统繁忙，请稍后重试' })
      }
      locked = true

      const [duplicateRows] = await conn.query<any[]>('SELECT name FROM category WHERE name = ?', [name])
      if (duplicateRows.length) {
        return res.status(400).json({ message: '类别名称已存在' })
      }

      const code = await nextCategoryCode(conn)
      await conn.query('INSERT INTO category (name, code) VALUES (?, ?)', [name, code])
      res.status(201).json({ ok: true })
    } finally {
      if (locked) await conn.query("SELECT RELEASE_LOCK('qrservice_category_code')")
      conn.release()
    }
  } catch (err) {
    next(err)
  }
})

categoriesRouter.put('/:name', requireAuth, async (req, res, next) => {
  try {
    const oldName = String(req.params.name || '').trim()
    const newName = String(req.body?.name || '').trim()
    if (!oldName || !newName || newName.length > 50) {
      return res.status(400).json({ message: '类别名称不能为空且不能超过 50 个字符' })
    }
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      const [oldRows] = await conn.query<any[]>('SELECT code FROM category WHERE name = ? FOR UPDATE', [oldName])
      if (!oldRows.length) {
        await conn.rollback()
        return res.status(404).json({ message: '未找到该类别' })
      }
      const [dupRows] = await conn.query<any[]>('SELECT name FROM category WHERE name = ? AND name <> ?', [newName, oldName])
      if (dupRows.length) {
        await conn.rollback()
        return res.status(400).json({ message: '类别名称已存在' })
      }

      await conn.query('UPDATE device SET TYPE=? WHERE TYPE=?', [newName, oldName])
      await conn.query('UPDATE category SET name=? WHERE name=?', [newName, oldName])
      await conn.commit()
      res.json({ ok: true })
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

categoriesRouter.delete('/:name', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.params.name || '').trim()
    const conn = await pool.getConnection()
    try {
      await conn.beginTransaction()
      const [rows] = await conn.query<any[]>('SELECT name FROM category WHERE name = ? FOR UPDATE', [name])
      if (!rows.length) {
        await conn.rollback()
        return res.status(404).json({ message: '未找到该类别' })
      }
      await conn.query("UPDATE device SET TYPE='' WHERE TYPE=?", [name])
      await conn.query('DELETE FROM category WHERE name=?', [name])
      await conn.commit()
      res.json({ ok: true })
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
