<template>
  <div class="timeline-col">
    <div class="tl-head">遗失流程</div>
    <ol class="timeline">
      <li class="tl-item done">
        <span class="tl-node done"></span>
        <div class="tl-body">
          <span class="tl-name">登记丢失</span>
          <span class="tl-time mono">{{ lostTime || '—' }}</span>
        </div>
      </li>
      <li class="tl-item" :class="closed ? 'done' : 'active'">
        <span class="tl-node" :class="closed ? 'done' : 'active'"></span>
        <div class="tl-body">
          <span class="tl-name">待取回</span>
          <span class="tl-time mono">{{ closed ? (lostTime || '—') : '进行中' }}</span>
        </div>
      </li>
      <li class="tl-item" :class="closed ? 'done' : 'todo'">
        <span class="tl-node" :class="closed ? 'done' : 'todo'"></span>
        <div class="tl-body">
          <span class="tl-name">已办结</span>
          <span class="tl-time mono">{{ closed ? (closedTime || '—') : '待办结' }}</span>
        </div>
      </li>
    </ol>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  lostTime?: string | null
  closedTime?: string | null
  closed?: boolean
}>()
</script>

<style scoped>
.timeline-col {
  border-right: 1px solid var(--hairline);
  padding-right: 18px;
}

.tl-head {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.5px;
  text-transform: uppercase;
  color: var(--ink-subtle);
  margin-bottom: 18px;
}

.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
}

.tl-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding-bottom: 22px;
}
.tl-item:last-child { padding-bottom: 0; }

.tl-item::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 17px;
  bottom: -3px;
  width: 2px;
  background: var(--hairline-strong);
  border-radius: 2px;
}
.tl-item:last-child::before { display: none; }
.tl-item.done::before { background: var(--success); }
.tl-item.active::before { background: var(--hairline-strong); }

.tl-node {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 5px;
}
.tl-node.done { background: var(--success); }
.tl-node.active { background: var(--primary); }
.tl-node.todo { background: var(--surface-3); border: 2px solid var(--hairline-strong); }

.tl-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-top: 1px;
  min-width: 0;
}
.tl-name { font-size: 13.5px; font-weight: 600; color: var(--ink); }
.tl-time { font-size: 12px; color: var(--ink-subtle); }

@media (max-width: 560px) {
  .timeline-col { border-right: 0; border-bottom: 1px solid var(--hairline); padding-right: 0; padding-bottom: 16px; }
}
</style>