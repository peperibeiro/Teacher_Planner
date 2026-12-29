<script setup lang="ts">
// Textos registrados nas avaliações do período, cada um com a aula de origem.
import { computed } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import type { EvaluationRecord } from '@/domain/evaluation'
import { textFields } from '@/features/evaluation/labels'
import { shortDateTime } from '@/utils/format'

const props = defineProps<{ records: readonly EvaluationRecord[] }>()
const groups = computed(() => [
  { title: 'Observações', keys: ['notes', 'evolutionNotes'] as const, empty: 'Nenhuma observação no período.' },
  { title: 'Sugestões', keys: ['suggestions'] as const, empty: 'Nenhuma sugestão no período.' },
].map((g) => ({
  ...g,
  // Mais recentes primeiro.
  items: [...props.records].reverse().flatMap((r) =>
    textFields.filter(([key]) => (g.keys as readonly string[]).includes(key) && r.evaluation[key])
      .map(([key, label]) => ({ id: `${r.evaluation.id}:${key}`, start: r.lesson.start, label, text: r.evaluation[key]! }))),
})))
</script>

<template>
  <BaseCard v-for="g in groups" :key="g.title" as="section" :aria-label="g.title">
    <h2>{{ g.title }}</h2>
    <p v-if="g.items.length === 0" class="muted small">{{ g.empty }}</p>
    <ul v-else tabindex="0" :aria-label="`${g.title} do período`">
      <li v-for="i in g.items" :key="i.id">
        <p class="muted small tabular">{{ shortDateTime(i.start) }} · {{ i.label }}</p>
        <p class="text">{{ i.text }}</p>
      </li>
    </ul>
  </BaseCard>
</template>

<style scoped>
h2 { font-size: 20px; margin-bottom: var(--space-3); }
ul { display: grid; gap: var(--space-3); max-height: 320px; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
.text { white-space: pre-line; overflow-wrap: anywhere; }
</style>
