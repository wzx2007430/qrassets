import mysql from 'mysql2/promise'
import { config } from './config.js'

export const pool = mysql.createPool({
  ...config.mysql,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4'
})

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
      KEY idx_sn (SN),
      KEY idx_type (TYPE),
      KEY idx_time (TIME)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
  await pool.query(`
    CREATE TABLE IF NOT EXISTS category (
      name VARCHAR(50) NOT NULL PRIMARY KEY
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `)
}