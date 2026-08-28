import mysql from 'mysql2/promise'
import { config } from './config.js'

export const pool = mysql.createPool({
  ...config.mysql,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  // 统一按 UTC 存取时间，接口输出时再转换为北京时间（UTC+8）
  timezone: 'Z'
})

// 每个连接强制使用 UTC 会话时区，保证 NOW()/CURRENT_TIMESTAMP 写入 UTC
pool.on('connection', (conn: any) => {
  conn.query("SET time_zone = '+00:00'", (err: any) => {
    if (err) console.warn('[db] 设置会话时区失败：', err?.message)
  })
})

function twoDigits(value: number) {
  return String(value).padStart(2, '0')
}

export async function ensureCategoryCodes() {
  try {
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
  } catch (err) {
    // 忽略错误，继续执行
    console.log('ensureCategoryCodes skipped due to:', (err as Error).message)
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
      IS_CLOSED TINYINT NOT NULL DEFAULT 0 COMMENT '是否已办结：0 待处理，1 已办结',
      PRIMARY KEY (ID),
      UNIQUE KEY uq_sn (SN),
      KEY idx_type (TYPE),
      KEY idx_time (TIME),
      KEY idx_closed (IS_CLOSED)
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

  // 检查并添加 IS_CLOSED 字段
  const [closedColumn] = await pool.query<any[]>(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'device' AND COLUMN_NAME = 'IS_CLOSED'"
  )
  if (!closedColumn.length) {
    await pool.query('ALTER TABLE device ADD COLUMN IS_CLOSED TINYINT NOT NULL DEFAULT 0 COMMENT "是否已办结：0 待处理，1 已办结" AFTER SHOW_N2')
    await pool.query('ALTER TABLE device ADD INDEX idx_closed (IS_CLOSED)')
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS website_setting (
      setting_key VARCHAR(50) NOT NULL PRIMARY KEY,
      setting_value MEDIUMTEXT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
  await pool.query(`
    INSERT IGNORE INTO website_setting (setting_key, setting_value) VALUES
      ('site_title', 'Wxuann QR Service'),
      ('notify_sms_template', '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。'),
      ('notify_email_subject', '物品遗落，请联系我'),
      ('notify_email_template', '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。'),
      ('notify_webhooks', '[]')
  `)

  // 独立遗失记录表：同一资产可有多条遗失记录，登记时间为网页点击上报时的数据库时间戳
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lost_record (
      ID INT NOT NULL AUTO_INCREMENT,
      DEVICE_ID INT NOT NULL,
      SN VARCHAR(15) NOT NULL,
      LOST_TIME DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '登记时间：网页点击上报的时刻',
      CLOSED_TIME DATETIME NULL COMMENT '办结时间',
      STATUS TINYINT NOT NULL DEFAULT 0 COMMENT '0 待处理，1 已办结',
      PRIMARY KEY (ID),
      KEY idx_device (DEVICE_ID),
      KEY idx_status (STATUS)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS operation_log (
      ID INT NOT NULL AUTO_INCREMENT,
      DEVICE_ID INT NULL,
      SN VARCHAR(15) NOT NULL DEFAULT '',
      TAG VARCHAR(255) NOT NULL DEFAULT '',
      TYPE VARCHAR(50) NOT NULL DEFAULT '',
      CAT VARCHAR(1) NOT NULL DEFAULT '' COMMENT '标签类别：SN 第二位字母',
      ACTION VARCHAR(20) NOT NULL COMMENT '日志类型：add/update/delete/import/batch/lost/recover/close',
      DETAIL MEDIUMTEXT NULL,
      CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (ID),
      KEY idx_action (ACTION),
      KEY idx_created (CREATED_AT)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)

  await backfillLostRecords()

  await ensureDeviceSnUnique()
}

// 将 device 中已有的遗失状态迁移为独立遗失记录（仅当 lost_record 为空时执行一次）
async function backfillLostRecords() {
  const [rows] = await pool.query<any[]>('SELECT COUNT(*) AS c FROM lost_record')
  if (Number(rows[0]?.c || 0) > 0) return
  await pool.query(`
    INSERT INTO lost_record (DEVICE_ID, SN, LOST_TIME, CLOSED_TIME, STATUS)
    SELECT d.ID, d.SN,
      CASE WHEN d.TIME REGEXP '^[0-9]{4}-(0[1-9]|1[0-2])$'
           THEN STR_TO_DATE(CONCAT(d.TIME, '-01'), '%Y-%m-%d')
           ELSE NOW() END,
      CASE WHEN d.IS_CLOSED = 1 THEN NOW() ELSE NULL END,
      CASE WHEN d.IS_CLOSED = 1 THEN 1 ELSE 0 END
    FROM device d
    WHERE d.IS_CLOSED = 1 OR d.STATUS = 0
  `)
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