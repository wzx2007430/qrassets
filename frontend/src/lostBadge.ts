import { ref } from 'vue'

// 遗失资产待处理数量（左侧导航徽标），由 AdminShell 全局刷新、遗失资产页办结后即时更新
export const pendingLostCount = ref(0)

export function setPendingLostCount(value: number) {
  pendingLostCount.value = value
}
