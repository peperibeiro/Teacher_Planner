<script setup lang="ts">
// Aulas que a janela de 90 dias não pôde criar por conflito de horário: cada uma é informada.
import { TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { describeConflict } from '@/domain/conflicts'
import { useDataStore } from '@/stores/data'

const data = useDataStore()
const rows = computed(() => data.horizonConflicts.map((c) => ({
  id: c.candidate.id,
  ...describeConflict(c, (id) => data.studentsById[id]?.name ?? 'Aluno'),
})))
</script>

<template>
  <details v-if="rows.length" class="horizon">
    <summary><TriangleAlert :size="18" aria-hidden="true" />{{ rows.length }} {{ rows.length === 1 ? 'aula não foi criada' : 'aulas não foram criadas' }} por conflito de horário</summary>
    <ul>
      <li v-for="r in rows" :key="r.id">
        <strong>{{ r.date }}</strong>: {{ r.candidate.name }}, {{ r.candidate.range }}, coincide com {{ r.other.name }}, {{ r.other.range }}
      </li>
    </ul>
    <p class="small">Ajuste os horários de um dos alunos para que essas aulas sejam criadas.</p>
  </details>
</template>

<style scoped>
.horizon { margin-bottom: var(--space-4); padding: var(--space-2) var(--space-4); background: var(--rose); border-radius: var(--radius-sm); }
summary { min-height: 44px; align-content: center; font-weight: 600; cursor: pointer; }
summary svg { margin-right: var(--space-2); vertical-align: -3px; }
ul { max-height: 40dvh; overflow-y: auto; padding-left: var(--space-5); }
</style>
