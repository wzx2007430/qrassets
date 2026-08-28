<template>
  <div ref="root" class="sd" :class="{ open }">
    <button
      type="button"
      class="sd-trigger"
      :class="{ 'is-placeholder': !selectedLabel }"
      :disabled="disabled"
      @click="toggle"
    >
      <span class="sd-value">{{ selectedLabel || placeholder }}</span>
      <svg class="sd-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
    </button>
    <!-- 菜单挂载到 body：避免被弹窗/滚动容器裁剪，并自动向上翻转避免超出可视区 -->
    <Teleport to="body">
      <Transition name="sd-drop">
        <div v-if="open && menuStyle" ref="menuRef" class="sd-menu" :style="menuStyle" role="listbox">
          <button
            v-for="(opt, index) in options"
            :key="String(opt.value)"
            type="button"
            role="option"
            class="sd-option"
            :aria-selected="activeIndex === index"
            :class="{ active: modelValue === opt.value || activeIndex === index }"
            @click="choose(opt)"
            @mouseenter="activeIndex = index"
          >
            {{ opt.label }}
          </button>
          <div v-if="!options.length" class="sd-empty">无可用选项</div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

interface Option {
  label: string
  value: string | number
}

const props = withDefaults(defineProps<{
  modelValue: string | number
  options: Option[]
  placeholder?: string
  disabled?: boolean
}>(), {
  placeholder: '请选择',
  disabled: false
})

const emit = defineEmits<{ (e: 'update:modelValue', value: string | number): void }>()

const root = ref<HTMLElement | null>(null)
const menuRef = ref<HTMLElement | null>(null)
const open = ref(false)
const activeIndex = ref(-1)
const menuStyle = ref<Record<string, string> | null>(null)

const MENU_MAX_HEIGHT = 260
// 估算菜单高度：每项约 37px，加上下 padding 与边框
function estimatedMenuHeight() {
  return Math.min(props.options.length * 37 + 10, MENU_MAX_HEIGHT)
}

// 依据 trigger 位置计算固定定位：下方空间不足时向上翻转
function positionMenu() {
  const el = root.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const menuHeight = estimatedMenuHeight()
  const spaceBelow = window.innerHeight - rect.bottom
  const flipUp = spaceBelow < menuHeight && rect.top > spaceBelow
  const style: Record<string, string> = {
    position: 'fixed',
    left: `${Math.max(8, rect.left)}px`,
    width: `${rect.width}px`,
    zIndex: '60'
  }
  if (flipUp) {
    style.bottom = `${Math.max(8, window.innerHeight - rect.top + 6)}px`
  } else {
    style.top = `${rect.bottom + 6}px`
  }
  menuStyle.value = style
}

const selectedLabel = computed(() => props.options.find((o) => o.value === props.modelValue)?.label ?? '')

function resetActiveIndex() {
  const index = props.options.findIndex((o) => o.value === props.modelValue)
  activeIndex.value = index >= 0 ? index : (props.options.length ? 0 : -1)
}

function toggle() {
  if (props.disabled) return
  open.value = !open.value
}

function choose(opt: Option) {
  emit('update:modelValue', opt.value)
  open.value = false
  activeIndex.value = -1
}

function onDocClick(e: MouseEvent) {
  if (!open.value) return
  const target = e.target as Node
  if (root.value && !root.value.contains(target) && !menuRef.value?.contains(target)) {
    open.value = false
  }
}

function onKey(e: KeyboardEvent) {
  if (!open.value) {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      open.value = true
      resetActiveIndex()
    }
    return
  }

  if (e.key === 'Escape') {
    open.value = false
    activeIndex.value = -1
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    activeIndex.value = props.options.length ? (activeIndex.value + 1) % props.options.length : -1
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    activeIndex.value = props.options.length ? (activeIndex.value <= 0 ? props.options.length - 1 : activeIndex.value - 1) : -1
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    const option = props.options[activeIndex.value]
    if (option) choose(option)
  }
}

function onReposition() {
  if (open.value) positionMenu()
}

watch(open, (val) => {
  if (val) {
    resetActiveIndex()
    positionMenu()
  } else {
    menuStyle.value = null
  }
})

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKey)
  window.addEventListener('resize', onReposition)
  // capture 阶段捕获页面内所有滚动容器的滚动，保持菜单跟随 trigger
  window.addEventListener('scroll', onReposition, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', onReposition)
  window.removeEventListener('scroll', onReposition, true)
})
</script>

<style scoped>
.sd { position: relative; width: 100%; }

.sd-trigger {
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
.sd-trigger:hover:not(:disabled) { border-color: var(--hairline-tertiary); }
.sd-trigger:focus-visible { outline: none; border-color: var(--primary-focus); box-shadow: var(--focus-ring); }
.sd-trigger:disabled { opacity: 0.55; cursor: not-allowed; }

.sd-value { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.is-placeholder .sd-value { color: var(--ink-tertiary); }
.sd-arrow { flex: none; color: var(--ink-subtle); transition: transform var(--transition); }
.sd.open .sd-arrow { transform: rotate(180deg); }

.sd-menu {
  position: fixed;
  max-height: 260px;
  overflow: auto;
  padding: 4px;
  background: var(--surface-2);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-overlay);
}

.sd-option {
  display: block;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-muted);
  font-size: 14px;
  text-align: left;
  cursor: pointer;
  transition: background var(--transition), color var(--transition);
}
.sd-option:hover { background: var(--surface-3); color: var(--ink); }
.sd-option.active { background: var(--primary-soft); color: var(--primary-hover); font-weight: 500; }

.sd-empty { padding: 10px; text-align: center; color: var(--ink-tertiary); font-size: 13px; }

.sd-drop-enter-active, .sd-drop-leave-active { transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out); }
.sd-drop-enter-from, .sd-drop-leave-to { opacity: 0; transform: translateY(-4px); }
</style>