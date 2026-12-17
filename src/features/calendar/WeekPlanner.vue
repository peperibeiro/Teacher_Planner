<script setup lang="ts">
import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/vue'
import { addDays, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed, onMounted, ref } from 'vue'
import { isSameDay, lessonsOnDay, minutesSinceMidnight, placement, SLOT_MINUTES, SLOTS_PER_DAY, slotLabel, weekDays } from '@/domain/calendar'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { kindLabel, statusInfo, timeRange } from './labels'
import TodayLessons from './TodayLessons.vue'

const props = defineProps<{ selected: Date; today: Date; lessons: Lesson[]; studentsById: Record<string, Student> }>()
const emit = defineEmits<{ select: [date: Date]; open: [lessonId: string] }>()

const days = computed(() => weekDays(props.selected))
const range = computed(() => {
  const first = days.value[0]!, last = days.value[6]!
  const f = (d: Date, y: boolean) => format(d, y ? "d MMM yyyy" : 'd MMM', { locale: ptBR }).replace(/\./g, '')
  return `${f(first, false)} – ${f(last, true)}`
})
const selectedLessons = computed(() => lessonsOnDay(props.lessons, props.selected))
const slots = Array.from({ length: SLOTS_PER_DAY }, (_, i) => i)
const scroller = ref<HTMLElement | null>(null)

onMounted(() => {
  // Posição inicial às 07:00 (ou um intervalo antes da primeira aula da semana, se for mais cedo).
  const starts = days.value.flatMap((d) => lessonsOnDay(props.lessons, d)).map((l) => placement(l).startSlot)
  const first = Math.min(14, starts.length ? Math.min(...starts) - 1 : 14)
  const slotH = parseFloat(getComputedStyle(scroller.value!).getPropertyValue('--slot-h')) || 28
  scroller.value!.scrollTop = Math.max(0, first) * slotH
})

const wd = (d: Date) => format(d, 'EEEE', { locale: ptBR }).replace('-feira', '')
const student = (l: Lesson) => props.studentsById[l.studentId]
const colorFor = (l: Lesson) => colorOf(student(l)?.colorKey ?? '')
function blockStyle(l: Lesson) {
  const p = placement(l)
  const c = colorFor(l)
  return { top: `calc(var(--slot-h) * ${p.startSlot})`, height: `calc(var(--slot-h) * ${p.spanSlots} - 2px)`, background: c.soft, borderLeftColor: c.strong }
}
const isCompact = (l: Lesson) => l.durationMinutes < SLOT_MINUTES * 1.5
function blockLabel(l: Lesson) {
  return `${student(l)?.name}, ${format(l.start, "EEEE, d 'de' MMMM", { locale: ptBR })}, ${timeRange(l)}, ${l.durationMinutes} minutos, ${kindLabel(l.kind)}, ${statusInfo[l.status].label}`
}
const nowTop = computed(() => `calc(var(--slot-h) * ${minutesSinceMidnight(props.today) / SLOT_MINUTES})`)
</script>

<template>
  <div class="planner">
    <header class="head">
      <h3>Planner semanal</h3>
      <div class="nav">
        <button type="button" class="icon" aria-label="Semana anterior" @click="emit('select', addDays(selected, -7))"><ChevronLeft :size="20" aria-hidden="true" /></button>
        <span class="range tabular" aria-live="polite">{{ range }}</span>
        <button type="button" class="icon" aria-label="Próxima semana" @click="emit('select', addDays(selected, 7))"><ChevronRight :size="20" aria-hidden="true" /></button>
      </div>
    </header>

    <div class="strip" role="group" aria-label="Dias da semana">
      <button
        v-for="d in days" :key="d.toISOString()" type="button" class="strip-day"
        :class="{ sel: isSameDay(d, selected), now: isSameDay(d, today) }" :aria-pressed="isSameDay(d, selected)"
        :aria-label="format(d, 'EEEE, d \'de\' MMMM', { locale: ptBR })" @click="emit('select', d)">
        <span class="small">{{ wd(d).slice(0, 3) }}</span><strong class="tabular">{{ format(d, 'd') }}</strong>
      </button>
    </div>

    <TodayLessons :date="selected" :today="today" :lessons="selectedLessons" :students-by-id="studentsById" @open="emit('open', $event)" />

    <div ref="scroller" class="scroll" tabindex="0" role="group" aria-label="Grade horária da semana, de 00:00 a 23:30, em intervalos de 30 minutos">
      <div class="grid">
        <div class="corner" aria-hidden="true" />
        <button
          v-for="d in days" :key="`h-${d.toISOString()}`" type="button" class="dayhead"
          :class="{ sel: isSameDay(d, selected), now: isSameDay(d, today), 'hide-small': !isSameDay(d, selected) }"
          :aria-pressed="isSameDay(d, selected)" :aria-label="format(d, 'EEEE, d \'de\' MMMM', { locale: ptBR })" @click="emit('select', d)">
          <span class="small">{{ wd(d) }}</span><strong class="tabular">{{ format(d, 'd') }}</strong>
        </button>

        <div class="times" aria-hidden="true">
          <span v-for="i in slots" :key="i" class="time tabular" :class="{ half: i % 2 === 1 }">{{ slotLabel(i) }}</span>
        </div>
        <div v-for="d in days" :key="`c-${d.toISOString()}`" class="col" :class="{ sel: isSameDay(d, selected), 'hide-small': !isSameDay(d, selected) }">
          <span v-if="isSameDay(d, today)" class="nowline" :style="{ top: nowTop }" aria-hidden="true" />
          <button
            v-for="l in lessonsOnDay(lessons, d)" :key="l.id" type="button" class="block"
            :class="{ compact: isCompact(l), cancelled: l.status === 'cancelled' }" :style="blockStyle(l)"
            :aria-label="blockLabel(l)" :title="`${student(l)?.name} · ${timeRange(l)} · ${statusInfo[l.status].label}`" @click="emit('open', l.id)">
            <span class="b-name"><RotateCcw v-if="l.kind === 'makeup'" :size="13" aria-hidden="true" class="mk" />{{ student(l)?.name }}</span>
            <span class="b-time tabular">{{ timeRange(l) }}</span>
            <component :is="statusInfo[l.status].icon" v-if="l.status !== 'scheduled'" :size="13" aria-hidden="true" class="st" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.planner { --slot-h: 28px; display: grid; gap: var(--space-4); }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.nav { display: flex; align-items: center; gap: var(--space-2); }
.range { font-weight: 600; font-size: 14px; min-width: 150px; text-align: center; }
.icon { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 999px; background: var(--surface-muted); color: var(--text); cursor: pointer; }
.icon:hover { background: var(--lavender); }

.strip { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: var(--space-1); }
.strip-day { display: grid; justify-items: center; min-height: 56px; padding: var(--space-1); border: 0; border-radius: var(--radius-sm); background: var(--surface-muted); color: var(--text); font: inherit; cursor: pointer; text-transform: capitalize; }
.strip-day.now strong { box-shadow: 0 2px 0 var(--primary-soft); }
.strip-day.sel { background: var(--primary); color: var(--on-primary); }

.scroll { max-height: min(60dvh, 560px); overflow-y: auto; overflow-x: hidden; border-radius: var(--radius-sm); background: var(--surface); box-shadow: inset 0 0 0 1px var(--border); }
.grid { display: grid; grid-template-columns: 56px minmax(0, 1fr); }
.corner, .dayhead { position: sticky; top: 0; z-index: 3; background: var(--surface); }
.dayhead { display: none; justify-items: center; padding: var(--space-2) 0; border: 0; border-bottom: 1px solid var(--border); font: inherit; color: var(--text); cursor: pointer; text-transform: capitalize; }
.corner { display: none; border-bottom: 1px solid var(--border); }
.dayhead.sel strong { background: var(--primary); color: var(--on-primary); }
.dayhead strong { display: grid; place-items: center; min-width: 30px; height: 30px; border-radius: 999px; }
.dayhead.now strong { box-shadow: inset 0 0 0 2px var(--primary-soft); }
.dayhead.sel.now strong { box-shadow: none; }

.times { display: grid; grid-auto-rows: var(--slot-h); }
.time { height: var(--slot-h); padding-right: var(--space-2); text-align: right; font-size: 12px; line-height: 16px; padding-top: 3px; color: var(--text-muted); }
.time.half { font-size: 11px; opacity: 0.8; }
.col {
  position: relative; height: calc(var(--slot-h) * 48); border-left: 1px solid var(--border);
  background-image:
    repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--slot-h) * 2 - 1px), var(--border) calc(var(--slot-h) * 2 - 1px), var(--border) calc(var(--slot-h) * 2)),
    repeating-linear-gradient(to bottom, transparent 0, transparent calc(var(--slot-h) - 1px), var(--surface-muted) calc(var(--slot-h) - 1px), var(--surface-muted) var(--slot-h));
}
.col.sel { background-color: color-mix(in srgb, var(--lavender) 22%, transparent); }
.hide-small { display: none; }
.nowline { position: absolute; left: 0; right: 0; height: 2px; background: var(--primary-soft); z-index: 1; }
.nowline::before { content: ''; position: absolute; left: -4px; top: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--primary-soft); }

.block {
  position: absolute; left: 3px; right: 3px; z-index: 2; overflow: hidden; display: grid; align-content: start; gap: 0;
  padding: 3px 6px; border: 0; border-left: 4px solid; border-radius: 8px; color: var(--text); font: inherit; font-size: 12px; line-height: 1.25; text-align: left; cursor: pointer;
  box-shadow: var(--shadow-sm);
}
.block:hover { filter: brightness(0.97); }
.block .st { position: absolute; top: 3px; right: 4px; }
.mk { vertical-align: -2px; margin-right: 3px; }
.b-name { font-weight: 600; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-right: 16px; }
.b-time { font-size: 12px; color: var(--text-muted); white-space: nowrap; }
.block.compact { display: flex; align-items: center; gap: var(--space-1); padding-block: 0; }
.block.compact .b-time { display: none; }
.block.compact .b-name { padding-right: 18px; }
.block.cancelled { background: var(--surface) !important; box-shadow: inset 0 0 0 1.5px var(--field-border); border-left-style: dashed; }
.block.cancelled .b-name { text-decoration: line-through; }

@media (min-width: 1024px) {
  .strip { display: none; }
  .grid { grid-template-columns: 56px repeat(7, minmax(0, 1fr)); }
  .corner, .dayhead { display: grid; }
  .hide-small { display: grid; }
  .col.hide-small { display: block; }
  .dayhead.hide-small { display: grid; }
  .times { grid-row: 2; }
  .b-name { font-size: 12px; }
}
</style>
