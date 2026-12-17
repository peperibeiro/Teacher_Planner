<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'white' | 'mint' | 'lavender' | 'sky' | 'rose'; as?: string }>(), {
  tone: 'white', as: 'section',
})
</script>

<template>
  <component :is="as" class="card" :class="`card--${tone}`"><slot /></component>
</template>

<style scoped>
.card {
  min-width: 0; padding: var(--space-5); border-radius: var(--radius); box-shadow: var(--shadow);
  background: var(--surface-warm); border: 1px solid var(--border);
}
.card--mint { background: var(--mint); border-color: transparent; }
.card--lavender { background: var(--lavender); border-color: transparent; }
.card--sky { background: var(--sky); border-color: transparent; }
.card--rose { background: var(--rose); border-color: transparent; }
@media (max-width: 767px) { .card { border-radius: var(--radius-lg); padding: var(--space-4); } }
</style>
