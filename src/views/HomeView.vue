<script setup lang="ts">
import { CalendarCheck, ListChecks, Wallet } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseCard from '@/components/BaseCard.vue'
import LoadingState from '@/components/LoadingState.vue'
import { lessonsOnDay, startOfDay } from '@/domain/calendar'
import type { Student } from '@/domain/types'
import LessonDetailDrawer from '@/features/calendar/LessonDetailDrawer.vue'
import MonthCalendar from '@/features/calendar/MonthCalendar.vue'
import WeekPlanner from '@/features/calendar/WeekPlanner.vue'
import { getHomeDemo } from '@/services/demoService'
import { brl } from '@/utils/format'

type Demo = Awaited<ReturnType<typeof getHomeDemo>>
const data = ref<Demo | null>(null)
const today = new Date()
// No primeiro acesso, a data selecionada é o dia atual.
const selected = ref(startOfDay(today))
const openLessonId = ref<string | null>(null)

onMounted(async () => { data.value = await getHomeDemo(today) })

const studentsById = computed<Record<string, Student>>(() => Object.fromEntries((data.value?.students ?? []).map((s) => [s.id, s])))
const lessonsToday = computed(() => lessonsOnDay(data.value?.lessons ?? [], today).filter((l) => l.status !== 'cancelled').length)
const openLesson = computed(() => data.value?.lessons.find((l) => l.id === openLessonId.value) ?? null)
const openStudent = computed(() => (openLesson.value ? studentsById.value[openLesson.value.studentId] : undefined))
function select(date: Date) { selected.value = startOfDay(date) }
</script>

<template>
  <div class="page">
    <LoadingState v-if="!data" :lines="4" />
    <template v-else>
      <div class="stats">
        <BaseCard tone="lavender" class="stat"><CalendarCheck :size="22" aria-hidden="true" /><p class="num tabular">{{ lessonsToday }}</p><p class="small">aulas hoje</p></BaseCard>
        <BaseCard tone="rose" class="stat"><ListChecks :size="22" aria-hidden="true" /><p class="num tabular">{{ data.summary.pendingTasks }}</p><p class="small">tarefas pendentes (exemplo)</p></BaseCard>
        <BaseCard tone="sky" class="stat"><Wallet :size="22" aria-hidden="true" /><p class="num tabular">{{ brl(data.summary.forecast, false) }}</p><p class="small">previsto no mês (exemplo)</p></BaseCard>
      </div>

      <BaseCard aria-labelledby="cal-title">
        <div class="row-head"><h2 id="cal-title">Calendário</h2><BaseBadge tone="neutral">Dados de exemplo</BaseBadge></div>
        <MonthCalendar :selected="selected" :today="today" :lessons="data.lessons" :students-by-id="studentsById" @select="select" />
      </BaseCard>

      <BaseCard aria-label="Planner semanal e aulas do dia">
        <WeekPlanner :selected="selected" :today="today" :lessons="data.lessons" :students-by-id="studentsById" @select="select" @open="openLessonId = $event" />
      </BaseCard>
    </template>

    <LessonDetailDrawer :lesson="openLesson" :student="openStudent" @close="openLessonId = null" />
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
.num { font: 32px var(--font-display); line-height: 1.1; margin-top: var(--space-2); overflow-wrap: anywhere; }
.row-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-4); }
@media (max-width: 767px) {
  .stats { gap: var(--space-2); }
  .stats .stat { padding: var(--space-3); }
  .stats .num { font-size: 20px; white-space: nowrap; }
  .stats .small { font-size: 12px; line-height: 1.3; }
}
</style>
