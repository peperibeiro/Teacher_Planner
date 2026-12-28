<script setup lang="ts">
import { CalendarDays } from '@lucide/vue'
import { computed, nextTick, onMounted, ref } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import DataState from '@/components/DataState.vue'
import { lessonsForDay, continuationsForDay } from '@/domain/calendar'
import MonthCalendar from '@/features/calendar/MonthCalendar.vue'
import OneOffLesson from '@/features/calendar/OneOffLesson.vue'
import StudentFilter from '@/features/calendar/StudentFilter.vue'
import TodayLessons from '@/features/calendar/TodayLessons.vue'
import WeekPlanner from '@/features/calendar/WeekPlanner.vue'
import { useAgendaStore, type CalendarMode } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'

const data = useDataStore()
const agenda = useAgendaStore()
const ui = useUiStore()
onMounted(() => { if (data.status === 'idle') data.load() })

const list = ref<InstanceType<typeof TodayLessons> | null>(null)
// Espera a lista refletir o dia escolhido antes de rolar até ela.
const revealList = async () => { await nextTick(); list.value?.reveal() }
const modes: { key: CalendarMode; label: string }[] = [
  { key: 'month', label: 'Mensal' },
  { key: 'week', label: 'Semanal' },
  { key: 'day', label: 'Diária' },
]
const dayLessons = computed(() => lessonsForDay(agenda.lessonsByDay, agenda.selected))
</script>

<template>
  <div class="page">
    <header class="head">
      <span class="chip"><CalendarDays :size="24" aria-hidden="true" /></span>
      <div><h1>Calendário</h1><p class="muted">Consulte a agenda por mês, semana ou dia.</p></div>
    </header>
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <BaseCard>
        <div class="tools">
          <div class="modes" role="group" aria-label="Visualização">
            <button v-for="m in modes" :key="m.key" type="button" :aria-pressed="agenda.mode === m.key" :class="{ on: agenda.mode === m.key }" @click="agenda.mode = m.key">{{ m.label }}</button>
          </div>
          <StudentFilter :model-value="agenda.studentFilter" :students="data.students" @update:model-value="agenda.setFilter" />
          <OneOffLesson :date="agenda.selected" :student-id="agenda.studentFilter" @created="agenda.select" />
        </div>
        <template v-if="agenda.mode === 'month'">
          <MonthCalendar :selected="agenda.selected" :today="data.now" :lessons-by-day="agenda.lessonsByDay" :students-by-id="data.studentsById" @select="agenda.select" @open="ui.openLessonId = $event" @reveal="revealList" />
          <div class="below">
            <TodayLessons ref="list" :continued="continuationsForDay(agenda.lessonsByDay, agenda.selected)" :date="agenda.selected" :today="data.now" :lessons="dayLessons" :students-by-id="data.studentsById" @open="ui.openLessonId = $event" />
          </div>
        </template>
        <WeekPlanner v-else :mode="agenda.mode" :selected="agenda.selected" :today="data.now" :lessons-by-day="agenda.lessonsByDay" :students-by-id="data.studentsById" @select="agenda.select" @open="ui.openLessonId = $event" />
      </BaseCard>
    </DataState>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.head { display: flex; align-items: center; gap: var(--space-4); }
.chip { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: var(--radius); background: var(--sky); color: var(--text); }
.tools { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-4); }
.modes { display: inline-flex; gap: var(--space-1); padding: var(--space-1); border-radius: 999px; background: var(--surface-muted); }
.modes button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: transparent; color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
.modes button.on { background: var(--primary); color: var(--on-primary); }
.below { margin-top: var(--space-4); }
</style>
