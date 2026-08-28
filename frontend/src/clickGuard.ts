import type { Directive } from 'vue'

type GuardEl = HTMLElement & { __clickGuardCleanup?: () => void }

// v-click-guard：防止「在弹窗内拖选文字后，到遮罩空白处松开鼠标」误触发遮罩点击关闭。
// 遮罩自身的 @click.self 关闭逻辑保持不变；本指令在捕获阶段拦截这类误触 click。
export const clickGuard: Directive<GuardEl> = {
  mounted(el) {
    let downTarget: EventTarget | null = null
    let downX = 0
    let downY = 0

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      downTarget = e.target
      downX = e.clientX
      downY = e.clientY
    }

    const onClickCapture = (e: MouseEvent) => {
      // 只有目标确实是遮罩自身时，@click.self 才可能被触发
      if (e.target !== el) return
      // mousedown 起点在弹窗内容（遮罩子元素）上：属于「选中文字后滑出」，拦截
      if (downTarget !== el) {
        e.stopPropagation()
        return
      }
      // mousedown/mouseup 之间位移过大（如划选、拖动），同样视为误触
      const dx = e.clientX - downX
      const dy = e.clientY - downY
      if (dx * dx + dy * dy > 16) {
        e.stopPropagation()
      }
    }

    el.addEventListener('mousedown', onMouseDown, true)
    el.addEventListener('click', onClickCapture, true)
    el.__clickGuardCleanup = () => {
      el.removeEventListener('mousedown', onMouseDown, true)
      el.removeEventListener('click', onClickCapture, true)
      delete el.__clickGuardCleanup
    }
  },
  unmounted(el) {
    el.__clickGuardCleanup?.()
  }
}
