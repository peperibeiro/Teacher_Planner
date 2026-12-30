<script setup lang="ts">
// Versões anteriores, só para consulta: a mais recente primeiro.
import { computed } from 'vue'
import type { PlanRevision } from '@/domain/types'
import { shortDateTime } from '@/utils/format'
import PlanContent from './PlanContent.vue'

const props = defineProps<{ revisions: readonly PlanRevision[] }>()
const newest = computed(() => [...props.revisions].reverse())
</script>

<template>
  <section v-if="newest.length" aria-label="Versões anteriores">
    <h3>Versões anteriores ({{ newest.length }})</h3>
    <details v-for="(revision, i) in newest" :key="newest.length - i">
      <summary class="tabular">Versão {{ newest.length - i }}, salva em {{ shortDateTime(revision.savedAt) }}</summary>
      <PlanContent :plan="revision" />
    </details>
  </section>
</template>

<style scoped>
section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2); }
h3 { margin: 0; font-size: 15px; }
details { padding: 0 var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-sm); }
summary { min-height: 44px; padding: var(--space-3) 0; cursor: pointer; font-weight: 600; }
details[open] { padding-bottom: var(--space-3); }
</style>
