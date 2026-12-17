<script setup lang="ts">
withDefaults(defineProps<{ lines?: number }>(), { lines: 3 })
</script>

<template>
  <div class="loading" role="status" aria-live="polite">
    <span class="sr-only">Carregando…</span>
    <span v-for="n in lines" :key="n" class="bar" :style="{ width: `${100 - n * 12}%` }" aria-hidden="true" />
  </div>
</template>

<style scoped>
.loading { display: grid; gap: var(--space-3); }
.bar { height: 16px; border-radius: 8px; background: linear-gradient(90deg, var(--surface-muted), var(--lavender), var(--surface-muted)); background-size: 200% 100%; animation: shimmer 1.4s linear infinite; }
@keyframes shimmer { to { background-position: -200% 0; } }
</style>
