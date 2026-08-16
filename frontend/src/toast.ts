import { reactive, readonly } from 'vue'

export type ToastType = 'success' | 'error'

export interface ToastItem {
  id: number
  message: string
  type: ToastType
  duration: number
}

export interface ToastOptions {
  type?: ToastType
  duration?: number
}

const state = reactive<ToastItem[]>([])
export const toasts: readonly ToastItem[] = readonly(state)

let nextId = 1
const timers = new Map<number, ReturnType<typeof setTimeout>>()

export function showToast(message: string, options: ToastOptions = {}): number {
  const type = options.type || 'success'
  const duration = options.duration ?? 5000
  const id = nextId++
  state.push({ id, message, type, duration })
  timers.set(id, setTimeout(() => closeToast(id), duration))
  return id
}

export function closeToast(id: number) {
  const timer = timers.get(id)
  if (timer) {
    clearTimeout(timer)
    timers.delete(id)
  }
  const index = state.findIndex((t) => t.id === id)
  if (index >= 0) {
    state.splice(index, 1)
  }
}