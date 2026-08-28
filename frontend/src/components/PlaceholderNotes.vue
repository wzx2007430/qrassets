<template>
  <div class="placeholder-notes">
    <p class="field-hint">可用占位符（Liquid 风格，如 {{ placeholderSample }}，大小写不敏感）：</p>
    <ul class="placeholder-list">
      <li v-for="item in placeholders" :key="item.key">
        <code>{{ item.token }}</code>
        <span>{{ item.label }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
const placeholderSample = '{{SN}}'

const placeholders = [
  { key: 'SN', token: '{{SN}}', label: '资产序列号' },
  { key: 'TAG', token: '{{TAG}}', label: '资产标签（TAG）' },
  { key: 'TYPE', token: '{{TYPE}}', label: '资产类别' },
  { key: 'TIME', token: '{{TIME}}', label: '登记时间（YYYY-MM）' },
  { key: 'NOTE', token: '{{NOTE}}', label: '备注信息' },
  { key: 'N1', token: '{{N1}}', label: '自定义字段 N1' },
  { key: 'N2', token: '{{N2}}', label: '自定义字段 N2' },
  { key: 'LOST_TIME', token: '{{LOST_TIME}}', label: '遗失登记时间（北京时间）' },
  { key: 'SITE_TITLE', token: '{{SITE_TITLE}}', label: '网站标题' }
]
</script>

<style scoped>
.placeholder-notes {
  padding: 10px 12px;
  border: 1px dashed var(--border);
  border-radius: 8px;
  background: var(--surface-1);
}
.placeholder-notes .field-hint {
  margin: 0 0 6px;
}
.placeholder-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 14px;
}
.placeholder-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-muted);
}
.placeholder-list code {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
  font-size: 12px;
  color: var(--primary);
  background: var(--surface-2);
  border-radius: 4px;
  padding: 1px 6px;
  flex-shrink: 0;
}
@media (max-width: 640px) {
  .placeholder-list {
    grid-template-columns: 1fr;
  }
}
</style>