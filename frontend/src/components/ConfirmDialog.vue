<template>
  <div v-if="state.open" class="modal-overlay" v-click-guard @click.self="cancel">
    <div class="modal confirm-dialog">
      <div class="confirm-header">
        <h3>{{ state.title }}</h3>
        <button class="modal-close" aria-label="关闭" @click="cancel">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        </button>
      </div>
      <p class="confirm-message">{{ state.message }}</p>
      <div class="modal-actions">
        <button class="btn" type="button" @click="cancel">{{ state.cancelText }}</button>
        <button class="btn" :class="state.danger ? 'btn-danger' : 'btn-primary'" type="button" @click="confirm">
          {{ state.confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { confirmState as state, resolveConfirm } from '../confirm'

function confirm() {
  resolveConfirm(true)
}

function cancel() {
  resolveConfirm(false)
}
</script>

<style scoped>
.confirm-dialog {
  width: 400px;
  gap: 14px;
}

.confirm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.confirm-header h3 {
  margin: 0;
}

.modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: var(--ink-subtle);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.modal-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}

.confirm-message {
  margin: 0;
  color: var(--ink-muted);
  font-size: 14px;
  line-height: 1.7;
  white-space: pre-line;
  word-break: break-word;
}
</style>