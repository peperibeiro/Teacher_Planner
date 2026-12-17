<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { addDays, addMonths, format, isSameDay, isSameMonth, startOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed, nextTick, ref, watch } from 'vue'
import { clock, lessonsOnDay, monthGrid, weekDays } from '@/domain/calendar'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'

const props = defineProps<{ selected: Date; today: Date; lessons: Lesson[]; studentsById: Record<string, Student> }>()
const emit = defineEmits<{ select: [date: Date] }>()

const viewMonth = ref(startOfMonth(props.selected))
watch(() => props.selected, (d) => { if (!isSameMonth(d, viewMonth.value)) viewMonth.value = startOfMonth(d) })

const weeks = computed(() => monthGrid(viewMonth.value))
const title = computed(() => format(viewMonth.value, "MMMM 'de' yyyy", { locale: ptBR }))
const weekdayNames = weekDays(new Date()).map((d) => format(d, 'EEEE', { locale: ptBR }).replace('-feira', ''))
const grid = ref<HTMLElement | null>(null)
const MAX_DOTS = 4
const MAX_CHIPS = 2

function dayLessons(day: Date) { return lessonsOnDay(props.lessons, day) }
function dotColor(l: Lesson) { return colorOf(props.studentsById[l.studentId]?.colorKey ?? '').strong }
function chipStyle(l: Lesson) {
  const c = colorOf(props.studentsById[l.studentId]?.colorKey ?? '')
  return { background: c.soft, borderLeftColor: c.strong }
}
function firstName(l: Lesson) { return (props.studentsById[l.studentId]?.name ?? '').split(' ')[0] }

function label(day: Date) {
  const n = dayLessons(day).filter((l) => l.status !== 'cancelled').length
  const aulas = n === 0 ? 'sem aulas' : n === 1 ? '1 aula' : `${n} aulas`
  return `${format(day, "EEEE, d 'de' MMMM", { locale: ptBR })}, ${aulas}`
}

function goMonth(delta: number) { viewMonth.value = addMonths(viewMonth.value, delta) }
function goToday() { emit('select', props.today); viewMonth.value = startOfMonth(props.today) }

async function onKey(e: KeyboardEvent, day: Date) {
  const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[e.key]
  if (step === undefined) return
  e.preventDefault()
  const next = addDays(day, step)
  emit('select', next)
  viewMonth.value = startOfMonth(next)
  await nextTick()
  grid.value?.querySelector<HTMLElement>(`[data-day="${format(next, 'yyyy-MM-dd')}"]`)?.focus()
}
</script>

<template>
  <div class="month">
    <header class="head">
      <h3 class="title" aria-live="polite">{{ title }}</h3>
      <div class="nav">
        <button type="button" class="icon" aria-label="Mês anterior" @click="goMonth(-1)"><ChevronLeft :size="20" aria-hidden="true" /></button>
        <button type="button" class="today-btn" @click="goToday">Hoje</button>
        <button type="button" class="icon" aria-label="Próximo mês" @click="goMonth(1)"><ChevronRight :size="20" aria-hidden="true" /></button>
      </div>
    </header>

    <div ref="grid" class="grid" role="grid" :aria-label="`Calendário de ${title}`">
      <div class="row names" role="row">
        <span v-for="n in weekdayNames" :key="n" class="wd" role="columnheader"><span class="abbr" aria-hidden="true">{{ n.slice(0, 3) }}</span><span class="full">{{ n }}</span></span>
      </div>
      <div v-for="(week, wi) in weeks" :key="wi" class="row" role="row">
        <div v-for="day in week" :key="day.toISOString()" role="gridcell" class="cell-wrap" :aria-selected="isSameDay(day, selected)">
          <button
            type="button" class="cell"
            :class="{ out: !isSameMonth(day, viewMonth), sel: isSameDay(day, selected), now: isSameDay(day, today) }"
            :data-day="format(day, 'yyyy-MM-dd')" :tabindex="isSameDay(day, selected) ? 0 : -1"
            :aria-label="label(day)" :aria-current="isSameDay(day, today) ? 'date' : undefined"
            @click="emit('select', day)" @keydown="onKey($event, day)">
            <span class="num tabular">{{ format(day, 'd') }}</span>
            <span class="dots" aria-hidden="true">
              <span v-for="l in dayLessons(day).slice(0, MAX_DOTS)" :key="l.id" class="dot" :class="{ cancelled: l.status === 'cancelled' }" :style="{ '--c': dotColor(l) }" />
              <span v-if="dayLessons(day).length > MAX_DOTS" class="more tabular">+{{ dayLessons(day).length - MAX_DOTS }}</span>
            </span>
            <span class="chips" aria-hidden="true">
              <span v-for="l in dayLessons(day).slice(0, MAX_CHIPS)" :key="l.id" class="chip" :class="{ cancelled: l.status === 'cancelled' }" :style="chipStyle(l)">
                <span class="tabular">{{ clock(l.start) }}</span> {{ firstName(l) }}
              </span>
              <span v-if="dayLessons(day).length > MAX_CHIPS" class="more tabular">+{{ dayLessons(day).length - MAX_CHIPS }}</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.month { display: grid; gap: var(--space-4); }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.title::first-letter { text-transform: uppercase; }
.nav { display: flex; align-items: center; gap: var(--space-2); }
.icon, .today-btn {
  display: grid; place-items: center; min-width: 44px; height: 44px; border: 0; border-radius: 999px;
  background: var(--surface-muted); color: var(--text); cursor: pointer; font: 600 14px var(--font-ui);
}
.today-btn { padding: 0 var(--space-4); background: var(--lavender); color: var(--primary-strong); }
.icon:hover { background: var(--lavender); }
.grid { display: grid; gap: var(--space-1); }
.row { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1); }
.wd { text-align: center; font-size: 13px; font-weight: 600; color: var(--text-muted); text-transform: capitalize; padding-block: var(--space-1); }
.cell-wrap { min-width: 0; display: flex; }
.cell {
  flex: 1; min-width: 0; display: grid; align-content: start; justify-items: center; gap: var(--space-1);
  min-height: 52px; padding: var(--space-1); border: 0; border-radius: var(--radius-sm);
  background: var(--surface-muted); color: var(--text); font: inherit; cursor: pointer; text-align: center;
}
.cell:hover { background: var(--lavender); }
.cell.out { background: transparent; color: var(--text-muted); }
.cell.now .num { box-shadow: inset 0 0 0 2px var(--primary-soft); }
.cell.sel { background: var(--lavender); box-shadow: inset 0 0 0 2px var(--primary); }
.cell.sel .num { background: var(--primary); color: var(--on-primary); box-shadow: none; }
.num { display: grid; place-items: center; min-width: 28px; height: 28px; border-radius: 999px; font-size: 14px; font-weight: 600; }
.dots { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 3px; min-height: 8px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
.dot.cancelled { background: transparent; box-shadow: inset 0 0 0 1.5px var(--c); }
.more { font-size: 11px; font-weight: 600; color: var(--text-muted); }
.chips { display: none; }
.abbr { display: inline; }
.full { display: none; }
.wd .abbr { display: inline; }
@media (min-width: 768px) {
  .wd .abbr { display: none; }
  .wd .full { display: inline; }
  .cell { min-height: 76px; padding: var(--space-2); }
}
@media (min-width: 1024px) {
  .cell { min-height: 104px; justify-items: stretch; text-align: left; }
  .num { justify-self: start; }
  .dots { display: none; }
  .chips { display: grid; gap: 3px; min-width: 0; }
  .chip { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 6px; font-size: 12px; border-left: 4px solid; border-radius: 6px; color: var(--text); }
  .chip.cancelled { text-decoration: line-through; opacity: 0.75; }
}
</style>
