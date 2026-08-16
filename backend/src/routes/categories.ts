import { Router } from 'express'
import { pool } from '../db.js'
import { requireAuth } from '../auth.js'

export const categoriesRouter = Router()

categoriesRouter.get('/', requireAuth, async (_req, res, next) => {
  try {
    const [categoryRows] = await pool.query<any[]>('SELECT name, 0 AS count FROM category ORDER BY name')
    const [deviceRows] = await pool.query<any[]>(
      "SELECT TYPE AS name, COUNT(*) AS count FROM device WHERE TYPE IS NOT NULL AND TYPE <> '' GROUP BY TYPE"
    )
    const map = new Map<string, number>()
    for (const row of categoryRows) map.set(row.name, 0)
    for (const row of deviceRows) map.set(row.name, Number(row.count))
    const categories = Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name))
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
    await pool.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [name])
    res.status(201).json({ ok: true })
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
    await pool.query('UPDATE device SET TYPE=? WHERE TYPE=?', [newName, oldName])
    await pool.query('DELETE FROM category WHERE name=?', [oldName])
    await pool.query('INSERT INTO category (name) VALUES (?) ON DUPLICATE KEY UPDATE name = VALUES(name)', [newName])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

categoriesRouter.delete('/:name', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.params.name || '').trim()
    await pool.query("UPDATE device SET TYPE='' WHERE TYPE=?", [name])
    await pool.query('DELETE FROM category WHERE name=?', [name])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})