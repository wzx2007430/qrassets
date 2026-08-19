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
    <Transition name="sd-drop">
      <div v-if="open" class="sd-menu" role="listbox">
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
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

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
const open = ref(false)
const activeIndex = ref(-1)

const selectedLabel = computed(() => props.options.find((o) => o.value === props.modelValue)?.label ?? '')

function resetActiveIndex() {
  const index = props.options.findIndex((o) => o.value === props.modelValue)
  activeIndex.value = index >= 0 ? index : (props.options.length ? 0 : -1)
}

function toggle() {
  if (props.disabled) return
  open.value = !open.value
  if (open.value) resetActiveIndex()
}

function choose(opt: Option) {
  emit('update:modelValue', opt.value)
  open.value = false
  activeIndex.value = -1
}

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) {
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
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 100%;
  max-height: 260px;
  overflow: auto;
  padding: 4px;
  background: var(--surface-2);
  border: 1px solid var(--hairline-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-overlay);
  z-index: 40;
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
