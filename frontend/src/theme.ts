// 进入页面时按本地时间自动决定主题：06:00-18:00 亮色，其余时间暗色
// 页面内保留手动切换按钮；手动切换后本次会话内优先，刷新页面后重新按时间决定
const LIGHT_START_HOUR = 6
const LIGHT_END_HOUR = 18

let manualOverride = false

export function isDaytime(date = new Date()): boolean {
  const hour = date.getHours()
  return hour >= LIGHT_START_HOUR && hour < LIGHT_END_HOUR
}

export function applyAutoTheme(date = new Date()): void {
  if (manualOverride) return
  document.documentElement.setAttribute('data-theme', isDaytime(date) ? 'light' : 'dark')
}

// 手动切换：本次会话内优先于时间自动调整，不写入 localStorage
export function setManualTheme(isLight: boolean): void {
  manualOverride = true
  document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark')
}

// 监听 data-theme 变化（含自动切换），返回取消监听函数
export function watchThemeAttribute(onChange: (isLight: boolean) => void): () => void {
  const apply = () => onChange(document.documentElement.getAttribute('data-theme') === 'light')
  const observer = new MutationObserver(apply)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  apply()
  return () => observer.disconnect()
}

let boundaryTimer: number | undefined

function nextBoundary(now: Date): Date {
  const d = new Date(now)
  const hour = now.getHours()
  if (hour < LIGHT_START_HOUR) {
    d.setHours(LIGHT_START_HOUR, 0, 0, 0)
  } else if (hour < LIGHT_END_HOUR) {
    d.setHours(LIGHT_END_HOUR, 0, 0, 0)
  } else {
    d.setDate(d.getDate() + 1)
    d.setHours(LIGHT_START_HOUR, 0, 0, 0)
  }
  return d
}

function scheduleBoundary(): void {
  if (boundaryTimer !== undefined) window.clearTimeout(boundaryTimer)
  const now = new Date()
  const next = nextBoundary(now)
  boundaryTimer = window.setTimeout(() => {
    applyAutoTheme()
    scheduleBoundary()
  }, Math.max(1000, next.getTime() - now.getTime() + 500))
}

function onVisibility(): void {
  if (document.visibilityState === 'visible') {
    applyAutoTheme()
    scheduleBoundary()
  }
}

export function startAutoTheme(): void {
  manualOverride = false
  applyAutoTheme()
  scheduleBoundary()
  document.addEventListener('visibilitychange', onVisibility)
}

export function stopAutoTheme(): void {
  if (boundaryTimer !== undefined) window.clearTimeout(boundaryTimer)
  boundaryTimer = undefined
  document.removeEventListener('visibilitychange', onVisibility)
}
