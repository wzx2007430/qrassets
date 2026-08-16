import mysql from 'mysql2/promise'
import { config } from './config.js'

export const pool = mysql.createPool({
  ...config.mysql,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4'
})

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

export async function ensureCategoryCodes() {
  const [rows] = await pool.query<any[]>('SELECT name, code FROM category ORDER BY name')
  const used = new Set<string>()
  let next = 1
  for (const row of rows) {
    const current = String(row.code || '')
    if (/^\d{2}$/.test(current) && !used.has(current)) {
      used.add(current)
      continue
    }
    while (next <= 99 && used.has(twoDigits(next))) next++
    if (next > 99) throw new Error('类别数量超过 99 个，无法分配两位识别码')
    const code = twoDigits(next)
    await pool.query('UPDATE category SET code = ? WHERE name = ?', [code, row.name])
    used.add(code)
    next++
  }
}

export async function nextCategoryCode(db: any = pool) {
  const [rows] = await db.query("SELECT code FROM category WHERE code IS NOT NULL AND code <> ''")
  const used = new Set<string>(rows.map((row: any) => String(row.code)))
  for (let value = 1; value <= 99; value++) {
    const code = twoDigits(value)
    if (!used.has(code)) return code
  }
  throw new Error('类别数量超过 99 个，无法分配两位识别码')
}

export async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS device (
      ID INT NOT NULL,
      SN VARCHAR(15) NOT NULL,
      TAG VARCHAR(255) DEFAULT '',
      TYPE VARCHAR(50) NOT NULL DEFAULT '',
      TIME VARCHAR(15) DEFAULT '',
      NOTE MEDIUMTEXT,
      N1 MEDIUMTEXT,
      N2 MEDIUMTEXT,
      STATUS TINYINT NOT NULL DEFAULT 1,
      SHOW_NOTE TINYINT NOT NULL DEFAULT 1,
      SHOW_N1 TINYINT NOT NULL DEFAULT 1,
      SHOW_N2 TINYINT NOT NULL DEFAULT 1,
      PRIMARY KEY (ID),
      UNIQUE KEY uq_sn (SN),
      KEY idx_type (TYPE),
      KEY idx_time (TIME)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS category (
      name VARCHAR(50) NOT NULL PRIMARY KEY,
      code VARCHAR(2) NULL,
      UNIQUE KEY uq_category_code (code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
  const [columns] = await pool.query<any[]>(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'category' AND COLUMN_NAME = 'code'"
  )
  if (!columns.length) {
    await pool.query('ALTER TABLE category ADD COLUMN code VARCHAR(2) NULL')
  }
  await ensureCategoryCodes()

  const [categoryIndexes] = await pool.query<any[]>(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'category' AND INDEX_NAME = 'uq_category_code'"
  )
  if (!categoryIndexes.length) {
    await pool.query('ALTER TABLE category ADD UNIQUE KEY uq_category_code (code)')
  }

  await ensureDeviceSnUnique()
}

async function ensureDeviceSnUnique() {
  const [duplicateRows] = await pool.query<any[]>(
    'SELECT SN FROM device WHERE SN IS NOT NULL AND SN <> \'\' GROUP BY SN HAVING COUNT(*) > 1 LIMIT 1'
  )
  if (duplicateRows.length) {
    console.warn('[ensureSchema] device.SN 存在重复值，跳过添加唯一索引：', duplicateRows[0]?.SN)
    return
  }

  const [indexes] = await pool.query<any[]>(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'device' AND INDEX_NAME = 'uq_sn'"
  )
  if (!indexes.length) {
    await pool.query('ALTER TABLE device ADD UNIQUE KEY uq_sn (SN)')
  }
}
