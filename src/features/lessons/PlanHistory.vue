<script setup lang="ts">
// Planejamentos de aulas que saíram da agenda: somente consulta, fora do quadro.
import { computed, ref } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import { retiredPlans } from '@/domain/lessonPlan'
import type { RetireReason } from '@/domain/types'
import { durationLabel, kindLabel } from '@/features/calendar/labels'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'
import PlanContent from './PlanContent.vue'
import PlanRevisions from './PlanRevisions.vue'

const props = defineProps<{ studentId: string }>()
const data = useDataStore()
const PAGE = 8
const limit = ref(PAGE)
const all = computed(() => retiredPlans(data.lessonPlans).filter((p) => !props.studentId || p.studentId === props.studentId))
const reasons: Record<RetireReason, string> = {
  pause: 'Pausa do aluno', schedule: 'Alteração da programação ou do cadastro',
  archive: 'Arquivamento do aluno', agenda: 'Removida da agenda',
}
</script>

<template>
  <BaseCard as="section" class="section" aria-labelledby="history-title" data-section="history">
    <h2 id="history-title">Histórico de planejamentos <span class="tabular">({{ all.length }})</span></h2>
    <p class="muted small">Planejamentos de aulas que saíram da agenda. Não são cancelamentos nem reagendamentos.</p>
    <details v-for="plan in all.slice(0, limit)" :key="plan.id">
      <summary>
        <strong>{{ data.studentsById[plan.studentId]?.name }}</strong>
        <span class="tabular">{{ shortDateTime(plan.retired!.originalStart) }}</span>
        <span class="muted small">{{ reasons[plan.retired!.reason] }}</span>
      </summary>
      <div class="body">
        <p class="muted small tabular">
          {{ kindLabel(plan.retired!.kind) }} de {{ durationLabel(plan.retired!.durationMinutes) }}.
          <template v-if="plan.retired!.originalStart.getTime() !== plan.retired!.start.getTime()">Estava reagendada para {{ shortDateTime(plan.retired!.start) }}.</template>
          Retirada em {{ shortDateTime(plan.retired!.at) }}.
        </p>
        <PlanContent :plan="plan" />
        <PlanRevisions :revisions="plan.revisions" />
      </div>
    </details>
    <button v-if="all.length > limit" type="button" @click="limit += PAGE * 2">Mostrar mais ({{ all.length - limit }})</button>
  </BaseCard>
</template>

<style scoped>
.section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); margin-top: var(--space-4); }
p { margin: 0; }
details { padding: 0 var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-sm); }
summary { min-height: 44px; padding: var(--space-3) 0; cursor: pointer; overflow-wrap: anywhere; }
summary > * { margin-right: var(--space-3); }
.body { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); padding-bottom: var(--space-3); }
button { justify-self: start; min-height: 44px; padding: 0 var(--space-4); border: 1px dashed var(--field-border); border-radius: var(--radius-sm); background: transparent; color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
</style>
