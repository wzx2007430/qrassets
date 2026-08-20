<template>
  <div class="spinner-state" :class="size ? 'spinner-' + size : ''">
    <span class="spinner" aria-hidden="true"></span>
    <span v-if="text" class="spinner-text">{{ text }}</span>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  text?: string
  size?: 'sm' | 'md' | 'lg'
}>()
</script>

<style scoped>
.spinner-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--ink-subtle);
}

.spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2.5px solid var(--hairline-strong);
  border-top-color: var(--primary);
  animation: spin 0.7s linear infinite;
  flex-shrink: 0;
}

.spinner-sm .spinner { width: 16px; height: 16px; border-width: 2px; }
.spinner-lg .spinner { width: 30px; height: 30px; border-width: 3px; }

.spinner-text {
  font-size: 13px;
  line-height: 1.4;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
