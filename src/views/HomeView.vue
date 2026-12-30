<script setup lang="ts">
import { CalendarCheck, ListChecks, Wallet } from '@lucide/vue'
import { computed, nextTick, onMounted, ref } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseCard from '@/components/BaseCard.vue'
import DataState from '@/components/DataState.vue'
import MonthCalendar from '@/features/calendar/MonthCalendar.vue'
import StudentFilter from '@/features/calendar/StudentFilter.vue'
import WeekPlanner from '@/features/calendar/WeekPlanner.vue'
import TaskPanel from '@/features/tasks/TaskPanel.vue'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { useUiStore } from '@/stores/ui'
import { formatCents } from '@/domain/money'

const data = useDataStore()
const fin = useFinanceStore()
const money = computed(() => fin.overview())
const agenda = useAgendaStore()
const ui = useUiStore()
const planner = ref<InstanceType<typeof WeekPlanner> | null>(null)
const revealList = async () => { await nextTick(); planner.value?.revealDayList() }
onMounted(() => { if (data.status === 'idle') data.load() })
</script>

<template>
  <div class="page">
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <div class="stats">
        <BaseCard tone="lavender" class="stat"><CalendarCheck :size="22" aria-hidden="true" /><p class="num tabular">{{ data.summary.lessonsToday }}</p><p class="small">aulas hoje</p></BaseCard>
        <BaseCard tone="rose" class="stat"><ListChecks :size="22" aria-hidden="true" /><p class="num tabular">{{ data.summary.pendingTasks }}</p><p class="small">tarefas pendentes<template v-if="data.summary.urgentTasks"> · {{ data.summary.urgentTasks }} urgentes</template></p></BaseCard>
        <BaseCard tone="sky" class="stat"><Wallet :size="22" aria-hidden="true" /><p class="num tabular">{{ formatCents(money.forecast.cents) }}</p><p class="small">previsto no mês ({{ money.forecast.lessons }} aulas)</p><p class="small">recebido no mês: {{ formatCents(money.receivedCents) }}</p></BaseCard>
      </div>

      <div class="main-grid">
        <BaseCard aria-labelledby="cal-title">
          <div class="row-head">
            <h2 id="cal-title">Calendário</h2>
            <StudentFilter :model-value="agenda.studentFilter" :students="data.students" @update:model-value="agenda.setFilter" />
            <BaseBadge tone="neutral">Dados de exemplo</BaseBadge>
          </div>
          <MonthCalendar :selected="agenda.selected" :today="data.now" :lessons-by-day="agenda.lessonsByDay" :students-by-id="data.studentsById" @select="agenda.select" @open="ui.openLessonId = $event" @reveal="revealList" />
        </BaseCard>
        <BaseCard aria-labelledby="tasks-title"><TaskPanel /></BaseCard>
      </div>

      <BaseCard aria-label="Planner semanal e aulas do dia">
        <WeekPlanner ref="planner" :selected="agenda.selected" :today="data.now" :lessons-by-day="agenda.lessonsByDay" :students-by-id="data.studentsById" @select="agenda.select" @open="ui.openLessonId = $event" />
      </BaseCard>
    </DataState>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
.num { font: 32px var(--font-display); line-height: 1.1; margin-top: var(--space-2); overflow-wrap: anywhere; }
.main-grid { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); align-items: start; }
.row-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-4); }
@media (min-width: 1280px) { .main-grid { grid-template-columns: minmax(0, 1fr) 380px; } }
@media (max-width: 767px) {
  .stats { gap: var(--space-2); }
  .stats .stat { padding: var(--space-3); }
  .stats .num { font-size: 20px; white-space: nowrap; }
  .stats .small { font-size: 12px; line-height: 1.3; }
}
</style>
