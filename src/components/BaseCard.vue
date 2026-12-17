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
  background: var(--surface); border: 0;
}
.card--mint { background: var(--mint); }
.card--lavender { background: var(--lavender); }
.card--sky { background: var(--sky); }
.card--rose { background: var(--rose); }
@media (max-width: 767px) { .card { border-radius: var(--radius-lg); padding: var(--space-4); } }
</style>
