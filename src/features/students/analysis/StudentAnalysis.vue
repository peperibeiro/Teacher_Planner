<script setup lang="ts">
// Aba Análise do perfil. O filtro de período vale para frequência, desempenho, textos e histórico de avaliações;
// os níveis mostram sempre o atual, e o calendário tem a própria navegação.
import { computed, ref } from 'vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { attendance, invalidRange, periodEvaluations, periodRange, type PeriodPreset } from '@/domain/analysis'
import { dayKey } from '@/domain/calendar'
import { evaluationHistory } from '@/domain/evaluation'
import type { Lesson, Student } from '@/domain/types'
import EvaluationHistory from '@/features/evaluation/EvaluationHistory.vue'
import { useDataStore } from '@/stores/data'
import StudentCalendar from '../StudentCalendar.vue'
import AttendancePanel from './AttendancePanel.vue'
import { periodOptions } from './labels'
import LevelsPanel from './LevelsPanel.vue'
import NotesPanel from './NotesPanel.vue'
import PedagogyPanel from './PedagogyPanel.vue'

const props = defineProps<{ student: Student; lessons: readonly Lesson[] }>()
const data = useDataStore()
const preset = ref<PeriodPreset>('90d')
const from = ref('')
const to = ref('')
const range = computed(() => periodRange(preset.value, dayKey(data.now), { from: from.value, to: to.value }))
const invalid = computed(() => invalidRange(range.value))
const history = computed(() => evaluationHistory(data.allLessons, data.evaluations, props.student.id))
const frequency = computed(() => attendance(props.lessons, range.value))
const evaluations = computed(() => periodEvaluations(history.value, props.lessons, range.value))
/** Histórico do período, inclusive o de aulas corrigidas (e até de aulas retiradas da agenda). */
const inRange = computed(() => [...evaluations.value.considered, ...evaluations.value.setAside]
  .sort((a, b) => b.lesson.start.getTime() - a.lesson.start.getTime()))
</script>

<template>
  <div class="analysis">
    <div class="filter">
      <BaseSelect v-model="preset" label="Período" :options="periodOptions" />
      <template v-if="preset === 'custom'">
        <BaseField v-model="from" label="De" type="date" />
        <BaseField v-model="to" label="Até" type="date" />
      </template>
    </div>
    <p v-if="invalid" role="alert" class="invalid">A data inicial é posterior à final.</p>

    <div class="grid">
      <AttendancePanel :data="frequency" />
      <LevelsPanel :student="student" />
    </div>
    <PedagogyPanel :data="evaluations" />
    <div class="grid"><NotesPanel :records="evaluations.considered" /></div>
    <StudentCalendar :lessons="lessons" :student-id="student.archive ? undefined : student.id" />
    <EvaluationHistory :student-id="student.id" :records="inRange" empty-text="Nenhuma avaliação no período." />
  </div>
</template>

<style scoped>
.analysis { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
.filter { display: flex; flex-wrap: wrap; gap: var(--space-3); }
.filter > * { flex: 0 1 220px; min-width: 0; }
.grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); align-items: start; }
.invalid { color: var(--danger); font-weight: 600; }
</style>
