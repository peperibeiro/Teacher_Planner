<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'neutral' | 'mint' | 'lavender' | 'sky' | 'rose' }>(), { tone: 'neutral' })
</script>

<template>
  <span class="badge" :class="`badge--${tone}`"><slot /></span>
</template>

<style scoped>
.badge {
  display: inline-flex; align-items: center; gap: var(--space-1); padding: 2px 10px;
  border-radius: 999px; font-size: 13px; font-weight: 600; color: var(--text); white-space: nowrap;
}
.badge--neutral { background: var(--surface-muted); }
.badge--mint { background: var(--mint); }
.badge--lavender { background: var(--lavender); }
.badge--sky { background: var(--sky); }
.badge--rose { background: var(--rose); }
</style>
