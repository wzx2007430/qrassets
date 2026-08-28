import { ref } from 'vue'

// 侧栏展开/收起状态（会话内记忆），AdminShell 各页面实例共享，切换页面时保持不变
export const railOpen = ref(false)
