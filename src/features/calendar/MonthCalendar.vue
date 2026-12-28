<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { addDays, addMonths, format, isSameMonth, startOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed, nextTick, ref, watch } from 'vue'
import { clock, dayKey, monthGrid, weekDays, type LessonIndex } from '@/domain/calendar'
import { nowSP } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { createClickMemory, dayActivation } from './dayActivation'
import { dayLabel, dayMarks } from './dayCell'

const props = defineProps<{ selected: Date; today: Date; lessonsByDay: LessonIndex; studentsById: Record<string, Student> }>()
/** `open` e `reveal` vêm do duplo clique: abrir a única aula do dia ou mostrar a lista diária. */
const emit = defineEmits<{ select: [date: Date]; open: [lessonId: string]; reveal: [] }>()

const viewMonth = ref(startOfMonth(props.selected))
watch(() => props.selected, (d) => { if (!isSameMonth(d, viewMonth.value)) viewMonth.value = startOfMonth(d) })

const title = computed(() => format(viewMonth.value, "MMMM 'de' yyyy", { locale: ptBR }))
const weekdayNames = weekDays(nowSP()).map((d) => format(d, 'EEEE', { locale: ptBR }).replace('-feira', ''))
const grid = ref<HTMLElement | null>(null)
const MAX_CHIPS = 2
const selectedKey = computed(() => dayKey(props.selected))
const todayKey = computed(() => dayKey(props.today))

interface Cell {
  key: string; day: Date; num: number; out: boolean; label: string
  marks: { id: string; initials: string; cancelled: boolean; style: Record<string, string> }[]; extraMarks: number
  chips: { id: string; cancelled: boolean; style: Record<string, string>; time: string; name: string }[]; extraChips: number
}

// Modelo das 35–42 células: calculado uma vez por mês, aulas ou alunos. Selecionar um dia não o recalcula.
const weeks = computed<Cell[][]>(() => {
  const month = viewMonth.value.getMonth()
  return monthGrid(viewMonth.value).map((week) => week.map((day): Cell => {
    const key = dayKey(day)
    const lessons: Lesson[] = props.lessonsByDay.get(key) ?? []
    const { marks, extra } = dayMarks(lessons, props.studentsById)
    const colorKey = (l: Lesson) => props.studentsById[l.studentId]?.colorKey ?? ''
    return {
      key, day, num: day.getDate(), out: day.getMonth() !== month,
      label: dayLabel(format(day, "EEEE, d 'de' MMMM", { locale: ptBR }), lessons, props.studentsById),
      marks: marks.map((m) => {
        const c = colorOf(m.colorKey)
        return { id: m.id, initials: m.initials, cancelled: m.cancelled, style: { background: c.soft, borderColor: c.strong } }
      }),
      extraMarks: extra,
      chips: lessons.slice(0, MAX_CHIPS).map((l) => {
        const c = colorOf(colorKey(l))
        return { id: l.id, cancelled: l.status === 'cancelled', style: { background: c.soft, borderLeftColor: c.strong }, time: clock(l.start), name: (props.studentsById[l.studentId]?.name ?? '').split(' ')[0] ?? '' }
      }),
      extraChips: Math.max(0, lessons.length - MAX_CHIPS),
    }
  }))
})

const clicks = createClickMemory()
function onClick(e: MouseEvent, day: Date) {
  clicks.click(e.detail, day)
  emit('select', day)
}
function onDoubleClick(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('.cell')) return
  const day = clicks.take()
  if (!day) return
  emit('select', day)
  const action = dayActivation(props.lessonsByDay, day)
  if (action.kind === 'lesson') emit('open', action.lessonId)
  else emit('reveal')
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
  grid.value?.querySelector<HTMLElement>(`[data-day="${dayKey(next)}"]`)?.focus()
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
    <div ref="grid" class="grid" role="grid" :aria-label="`Calendário de ${title}`" @dblclick="onDoubleClick">
      <div class="row names" role="row">
        <span v-for="n in weekdayNames" :key="n" class="wd" role="columnheader"><span class="abbr" aria-hidden="true">{{ n.slice(0, 3) }}</span><span class="full">{{ n }}</span></span>
      </div>
      <div v-for="(week, wi) in weeks" :key="wi" class="row" role="row">
        <div v-for="cell in week" :key="cell.key" role="gridcell" class="cell-wrap" :aria-selected="cell.key === selectedKey">
          <button
            type="button" class="cell"
            :class="{ out: cell.out, sel: cell.key === selectedKey, now: cell.key === todayKey }"
            :data-day="cell.key" :tabindex="cell.key === selectedKey ? 0 : -1"
            :aria-label="cell.label" :aria-current="cell.key === todayKey ? 'date' : undefined"
            @click="onClick($event, cell.day)" @keydown="onKey($event, cell.day)">
            <span class="num tabular">{{ cell.num }}</span>
            <span class="marks" aria-hidden="true">
              <span v-for="m in cell.marks" :key="m.id" class="mark" :class="{ cancelled: m.cancelled }" :style="m.style">{{ m.initials }}</span>
              <span v-if="cell.extraMarks > 0" class="more tabular">+{{ cell.extraMarks }}</span>
            </span>
            <span class="chips" aria-hidden="true">
              <span v-for="c in cell.chips" :key="c.id" class="chip" :class="{ cancelled: c.cancelled }" :style="c.style">
                <span class="tabular">{{ c.time }}</span> {{ c.name }}
              </span>
              <span v-if="cell.extraChips > 0" class="more tabular">+{{ cell.extraChips }}</span>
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
  touch-action: manipulation; user-select: none;
}
.cell:hover { background: var(--lavender); }
.cell.out { background: transparent; color: var(--text-muted); }
.cell.now .num { box-shadow: inset 0 0 0 2px var(--primary-soft); }
.cell.sel { background: var(--lavender); box-shadow: inset 0 0 0 2px var(--primary); }
.cell.sel .num { background: var(--primary); color: var(--on-primary); box-shadow: none; }
.num { display: grid; place-items: center; min-width: 28px; height: 28px; border-radius: 999px; font-size: 14px; font-weight: 600; }
.marks { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 2px; min-width: 0; max-width: 100%; }
.mark { min-width: 22px; padding: 0 2px; border: 1.5px solid; border-radius: 6px; font-size: 11px; font-weight: 700; line-height: 14px; color: var(--text); }
.mark.cancelled { background: var(--surface) !important; border-style: dashed; text-decoration: line-through; }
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
  .marks { display: none; }
  .chips { display: grid; gap: 3px; min-width: 0; }
  .chip { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 2px 6px; font-size: 12px; border-left: 4px solid; border-radius: 6px; color: var(--text); }
  .chip.cancelled { text-decoration: line-through; opacity: 0.75; }
}
</style>
