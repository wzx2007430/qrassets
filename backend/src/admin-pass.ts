import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { pool } from './db.js'
import { config } from './config.js'

const SETTING_KEY = 'admin_pass'
const SALT_LEN = 16
const KEY_LEN = 32

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LEN, (err, derived) => (err ? reject(err) : resolve(derived)))
  })
}

// 校验管理员密码：优先数据库存储的加盐哈希，未设置时回退环境变量 ADMIN_PASS
export async function verifyAdminPass(input: string): Promise<boolean> {
  if (!input) return false
  const [rows] = await pool.query<any[]>(
    'SELECT setting_value FROM website_setting WHERE setting_key = ?',
    [SETTING_KEY]
  )
  const stored = rows.length ? String(rows[0].setting_value ?? '').trim() : ''
  if (stored) {
    const [saltHex, hashHex] = stored.split(':')
    if (!saltHex || !hashHex) return false
    const derived = await scryptAsync(input, Buffer.from(saltHex, 'hex'))
    const expected = Buffer.from(hashHex, 'hex')
    return derived.length === expected.length && timingSafeEqual(derived, expected)
  }
  const left = createHash('sha256').update(input).digest()
  const right = createHash('sha256').update(config.adminPass).digest()
  return timingSafeEqual(left, right)
}

// 保存新管理员密码（scrypt 加盐哈希），修改后立即生效并持久化
export async function setAdminPass(password: string): Promise<void> {
  const salt = randomBytes(SALT_LEN)
  const derived = await scryptAsync(password, salt)
  await pool.query(
    'INSERT INTO website_setting (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
    [SETTING_KEY, `${salt.toString('hex')}:${derived.toString('hex')}`]
  )
}