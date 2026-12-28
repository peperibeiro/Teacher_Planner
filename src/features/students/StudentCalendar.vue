<script setup lang="ts">
import { continuationsForDay } from '@/domain/calendar'
import { nextTick, ref } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import MonthCalendar from '@/features/calendar/MonthCalendar.vue'
import TodayLessons from '@/features/calendar/TodayLessons.vue'
import WeekPlanner from '@/features/calendar/WeekPlanner.vue'
import OneOffLesson from '@/features/calendar/OneOffLesson.vue'
import type { Lesson } from '@/domain/types'
import type { CalendarMode } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useStudentCalendar } from './useStudentCalendar'

const props = defineProps<{ lessons: readonly Lesson[]; studentId?: string }>()
const data = useDataStore()
const c = useStudentCalendar(() => props.lessons)
const list = ref<InstanceType<typeof TodayLessons> | null>(null)
const revealList = async () => { await nextTick(); list.value?.reveal() }
const modes: { key: CalendarMode; label: string }[] = [
  { key: 'month', label: 'Mensal' },
  { key: 'week', label: 'Semanal' },
  { key: 'day', label: 'Diária' },
]
</script>

<template>
  <BaseCard as="section" aria-labelledby="student-calendar-title">
    <div class="tools">
      <h2 id="student-calendar-title">Calendário de aulas</h2>
      <div class="modes" role="group" aria-label="Visualização do calendário do aluno">
        <button v-for="m in modes" :key="m.key" type="button" :aria-pressed="c.mode.value === m.key" :class="{ on: c.mode.value === m.key }" @click="c.mode.value = m.key">{{ m.label }}</button>
      </div>
      <OneOffLesson v-if="studentId" :date="c.selected.value" :student-id="studentId" @created="c.select" />
    </div>
    <p v-if="lessons.length === 0" class="muted none">Este aluno ainda não tem aulas no calendário.</p>
    <template v-if="c.mode.value === 'month'">
      <MonthCalendar :selected="c.selected.value" :today="data.now" :lessons-by-day="c.lessonsByDay.value" :students-by-id="data.studentsById" @select="c.select" @open="c.open" @reveal="revealList" />
      <div class="below">
        <TodayLessons ref="list" :continued="continuationsForDay(c.lessonsByDay.value, c.selected.value)" :date="c.selected.value" :today="data.now" :lessons="c.dayLessons.value" :students-by-id="data.studentsById" @open="c.open" />
      </div>
    </template>
    <WeekPlanner v-else :mode="c.mode.value" :selected="c.selected.value" :today="data.now" :lessons-by-day="c.lessonsByDay.value" :students-by-id="data.studentsById" @select="c.select" @open="c.open" />
  </BaseCard>
</template>

<style scoped>
.tools { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; margin-bottom: var(--space-4); }
h2 { font-size: 20px; }
.modes { display: inline-flex; gap: var(--space-1); padding: var(--space-1); border-radius: 999px; background: var(--surface-muted); }
.modes button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: transparent; color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
.modes button.on { background: var(--primary); color: var(--on-primary); }
.none { margin-bottom: var(--space-3); }
.below { margin-top: var(--space-4); }
</style>
