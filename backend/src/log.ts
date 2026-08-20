import type { Pool, PoolConnection } from 'mysql2/promise'

export type OperationAction = 'add' | 'update' | 'delete' | 'import' | 'batch' | 'lost' | 'recover' | 'close'

export interface OperationLogEntry {
  deviceId?: number | null
  sn?: string
  tag?: string
  type?: string
  cat?: string
  action: OperationAction
  detail?: string
}

type Queryable = Pick<Pool, 'query'> | Pick<PoolConnection, 'query'>

// 写入系统操作日志（与业务写入同一事务/连接，保证一致性）
export async function writeOperationLog(db: Queryable, entry: OperationLogEntry) {
  await db.query(
    'INSERT INTO operation_log (DEVICE_ID, SN, TAG, TYPE, CAT, ACTION, DETAIL) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      entry.deviceId ?? null,
      String(entry.sn ?? ''),
      String(entry.tag ?? ''),
      String(entry.type ?? ''),
      String(entry.cat ?? ''),
      entry.action,
      String(entry.detail ?? '')
    ]
  )
}

// 由 SN 推导标签类别（SN 第二位英文字母）
export function snCategory(sn: string) {
  return String(sn || '').charAt(1).toUpperCase() || ''
}
