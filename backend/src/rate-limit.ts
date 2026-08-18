interface AttemptRecord {
  count: number
  firstAt: number
}

// 内存版速率限制：窗口期内超过 maxAttempts 后返回剩余阻塞毫秒数，超时自动清理
export function createRateLimiter(maxAttempts: number, windowMs: number) {
  const attempts = new Map<string, AttemptRecord>()

  return {
    blockMs(key: string): number {
      const now = Date.now()
      const record = attempts.get(key)
      if (!record || now - record.firstAt >= windowMs) return 0
      if (record.count < maxAttempts) return 0
      return windowMs - (now - record.firstAt)
    },
    record(key: string): void {
      const now = Date.now()
      const record = attempts.get(key)
      if (!record || now - record.firstAt >= windowMs) {
        attempts.set(key, { count: 1, firstAt: now })
      } else {
        record.count += 1
      }
      if (attempts.size > 10000) {
        for (const [storedKey, value] of attempts) {
          if (now - value.firstAt >= windowMs) attempts.delete(storedKey)
        }
      }
    },
    reset(key: string): void {
      attempts.delete(key)
    }
  }
}
