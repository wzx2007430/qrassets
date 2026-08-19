<template>
  <div ref="root" class="mp" :class="{ open }">
    <button
      type="button"
      class="mp-trigger"
      :class="{ 'is-placeholder': !displayValue }"
      @click="toggle"
    >
      <span class="mp-value">{{ displayValue || placeholder }}</span>
      <svg class="mp-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
    </button>
    <Transition name="sd-drop">
      <div v-if="open" class="mp-menu">
        <div class="mp-nav">
          <button type="button" class="mp-nav-btn" aria-label="上一年" @click="viewYear--">&lsaquo;</button>
          <span class="mp-nav-title">{{ viewYear }} 年</span>
          <button type="button" class="mp-nav-btn" aria-label="下一年" @click="viewYear++">&rsaquo;</button>
        </div>
        <div class="mp-grid">
          <button
            v-for="m in 12"
            :key="m"
            type="button"
            class="mp-month"
            :class="{ active: isActive(m), today: isToday(m) }"
            @click="choose(m)"
          >
            {{ m }}月
          </button>
        </div>
        <div v-if="clearable && modelValue" class="mp-clear-row">
          <button type="button" class="mp-clear" @click="clear">清除</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  modelValue: string
  placeholder?: string
  clearable?: boolean
}>(), {
  placeholder: '请选择',
  clearable: false
})

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const root = ref<HTMLElement | null>(null)
const open = ref(false)
const viewYear = ref(new Date().getFullYear())

const displayValue = computed(() => props.modelValue || '')

const isActive = (m: number) => props.modelValue === `${viewYear.value}-${String(m).padStart(2, '0')}`
const isToday = (m: number) => {
  const now = new Date()
  return now.getFullYear() === viewYear.value && now.getMonth() + 1 === m
}

function toggle() {
  if (open.value) {
    open.value = false
    return
  }
  if (props.modelValue && /^\d{4}-\d{2}$/.test(props.modelValue)) {
    viewYear.value = Number(props.modelValue.slice(0, 4))
  }
  open.value = true
}

function choose(m: number) {
  emit('update:modelValue', `${viewYear.value}-${String(m).padStart(2, '0')}`)
  open.value = false
}

function clear() {
  emit('update:modelValue', '')
  open.value = false
}

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) {
    open.value = false
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
.mp { position: relative; width: 100%; }

.mp-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 8px 12px;
  background: var(--surface-1);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-md);
  color: var(--ink);
  font-size: 14px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: border-color var(--transition), box-shadow var(--transition);
}
.mp-trigger:hover { border-color: var(--hairline-tertiary); }
.mp-trigger:focus-visible { outline: none; border-color: var(--primary-focus); box-shadow: var(--focus-ring); }

.mp-value { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.is-placeholder .mp-value { color: var(--ink-tertiary); }
.mp-arrow { flex: none; color: var(--ink-subtle); transition: transform var(--transition); }
.mp.open .mp-arrow { transform: rotate(180deg); }

.mp-menu {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  width: 240px;
  padding: 8px;
  background: var(--surface-2);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-overlay);
  z-index: 40;
}

.mp-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 8px;
}
.mp-nav-title { font-size: 13px; font-weight: 600; color: var(--ink-muted); }
.mp-nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-subtle);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  transition: background var(--transition), color var(--transition), border-color var(--transition);
}
.mp-nav-btn:hover { background: var(--surface-3); color: var(--ink); }

.mp-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}
.mp-month {
  padding: 7px 0;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-muted);
  font-size: 13px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition), border-color var(--transition);
}
.mp-month:hover { background: var(--surface-3); color: var(--ink); }
.mp-month.active { background: var(--primary-soft); color: var(--primary-hover); border-color: var(--primary-focus); font-weight: 600; }
.mp-month.today { color: var(--primary-hover); }
.mp-month.today:not(.active) { border-color: var(--primary-focus); }

.mp-clear-row { border-top: 1px solid var(--hairline); margin-top: 8px; padding-top: 8px; }
.mp-clear {
  width: 100%;
  padding: 6px 0;
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-subtle);
  font-size: 13px;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
}
.mp-clear:hover { background: var(--danger-soft); color: var(--danger-hover); }

.sd-drop-enter-active, .sd-drop-leave-active { transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out); }
.sd-drop-enter-from, .sd-drop-leave-to { opacity: 0; transform: translateY(4px); }
</style>
