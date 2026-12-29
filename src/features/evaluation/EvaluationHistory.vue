<script setup lang="ts">
// Histórico de avaliações no perfil do aluno, da aula mais recente para a mais antiga.
import { computed } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import { evaluationHistory, type EvaluationRecord } from '@/domain/evaluation'
import { durationLabel, kindLabel } from '@/features/calendar/labels'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'
import EvaluationHistoryItem from './EvaluationHistoryItem.vue'

/** `records` mostra um recorte (ex.: o período da Análise); sem ele, o histórico inteiro do aluno. */
const props = defineProps<{ studentId: string; records?: readonly EvaluationRecord[]; emptyText?: string }>()
const data = useDataStore()
const list = computed(() => props.records ?? evaluationHistory(data.allLessons, data.evaluations, props.studentId))
</script>

<template>
  <BaseCard as="section" aria-label="Avaliações">
    <h2>Avaliações</h2>
    <p v-if="list.length === 0" class="muted small">{{ emptyText ?? 'Nenhuma avaliação registrada.' }}</p>
    <ol v-else>
      <li v-for="r in list" :key="r.evaluation.id">
        <EvaluationHistoryItem
          :record="r" :title="`${shortDateTime(r.lesson.start)} · ${durationLabel(r.lesson.durationMinutes)} · ${kindLabel(r.lesson.kind)}`" />
      </li>
    </ol>
  </BaseCard>
</template>

<style scoped>
h2 { font-size: 20px; margin-bottom: var(--space-3); }
ol { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
</style>
