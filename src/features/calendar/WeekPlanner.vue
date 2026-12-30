<script setup lang="ts">
import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/vue'
import { addDays, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed, onMounted, ref } from 'vue'
import { continuationPlacement, continuationsForDay, dayKey, lessonsForDay, minutesSinceMidnight, placement, SLOT_MINUTES, SLOTS_PER_DAY, slotLabel, weekDays, type LessonIndex } from '@/domain/calendar'
import { spDate, toSP } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { kindLabel, statusInfo, timeRange } from './labels'
import TodayLessons from './TodayLessons.vue'

const props = withDefaults(defineProps<{ selected: Date; today: Date; lessonsByDay: LessonIndex; studentsById: Record<string, Student>; mode?: 'week' | 'day' }>(), { mode: 'week' })
const emit = defineEmits<{ select: [date: Date]; open: [lessonId: string] }>()

const selectedKey = computed(() => dayKey(props.selected))
const todayKey = computed(() => dayKey(props.today))
// A semana só é recalculada quando a segunda-feira muda; selecionar outro dia da mesma semana não refaz nada abaixo.
const weekKey = computed(() => dayKey(weekDays(props.selected)[0]!))
const days = computed(() => {
  const [y, m, d] = weekKey.value.split('-').map(Number)
  return weekDays(spDate(y!, m! - 1, d!))
})
const step = computed(() => (props.mode === 'day' ? 1 : 7))
const range = computed(() => {
  if (props.mode === 'day') return format(props.selected, "EEEE, d 'de' MMMM", { locale: ptBR })
  const first = days.value[0]!, last = days.value[6]!
  const f = (d: Date, y: boolean) => format(d, y ? 'd MMM yyyy' : 'd MMM', { locale: ptBR }).replace(/\./g, '')
  return `${f(first, false)} – ${f(last, true)}`
})
const selectedLessons = computed(() => lessonsForDay(props.lessonsByDay, props.selected))
const slots = Array.from({ length: SLOTS_PER_DAY }, (_, i) => i)
const scroller = ref<HTMLElement | null>(null)
const list = ref<InstanceType<typeof TodayLessons> | null>(null)
defineExpose({ revealDayList: () => list.value?.reveal() })

function blockModel(l: Lesson, continued = false) {
  const p = continued ? continuationPlacement(l) : placement(l)
  const c = colorOf(props.studentsById[l.studentId]?.colorKey ?? '')
  const name = props.studentsById[l.studentId]?.name ?? ''
  const hours = timeRange(l)
  const status = statusInfo[l.status].label
  return {
    id: l.id, key: continued ? `${l.id}:cont` : l.id, continued, startSlot: p.startSlot, name, hours, status: l.status, makeup: l.kind === 'makeup',
    compact: p.spanSlots < 1.5, tiny: p.spanSlots < 1, cancelled: l.status === 'cancelled',
    style: { top: `calc(var(--slot-h) * ${p.startSlot})`, height: `calc(var(--slot-h) * ${p.spanSlots} - 2px)`, background: c.soft, borderLeftColor: c.strong },
    label: `${continued ? 'Continuação da véspera: ' : ''}${name}, ${format(toSP(l.start), "EEEE, d 'de' MMMM", { locale: ptBR })}, ${hours}, ${l.durationMinutes} minutos, ${kindLabel(l.kind)}, ${status}`,
    title: `${name} · ${hours} · ${status}`,
  }
}

// Colunas e blocos pré-calculados: dependem da semana, das aulas e dos alunos, não do dia selecionado.
const dayCols = computed(() => days.value.map((day) => {
  const key = dayKey(day)
  return {
    day, key, num: day.getDate(),
    wd: format(day, 'EEEE', { locale: ptBR }).replace('-feira', ''),
    aria: format(day, "EEEE, d 'de' MMMM", { locale: ptBR }),
    blocks: [
      ...continuationsForDay(props.lessonsByDay, day).map((l) => blockModel(l, true)),
      ...(props.lessonsByDay.get(key) ?? []).map((l) => blockModel(l)),
    ],
  }
}))

onMounted(() => {
  // Posição inicial às 07:00 (ou um intervalo antes da primeira aula da semana, se for mais cedo).
  const starts = dayCols.value.flatMap((c) => c.blocks.flatMap((b) => (b.continued ? [] : [b.startSlot])))
  const first = Math.min(14, starts.length ? Math.min(...starts) - 1 : 14)
  const slotH = parseFloat(getComputedStyle(scroller.value!).getPropertyValue('--slot-h')) || 28
  scroller.value!.scrollTop = Math.max(0, first) * slotH
})

const nowTop = computed(() => `calc(var(--slot-h) * ${minutesSinceMidnight(props.today) / SLOT_MINUTES})`)
</script>

<template>
  <div class="planner" :class="{ day: mode === 'day' }">
    <header class="head">
      <h3>{{ mode === 'day' ? 'Agenda do dia' : 'Planner semanal' }}</h3>
      <div class="nav">
        <button type="button" class="icon" :aria-label="mode === 'day' ? 'Dia anterior' : 'Semana anterior'" @click="emit('select', addDays(selected, -step))"><ChevronLeft :size="20" aria-hidden="true" /></button>
        <span class="range tabular" aria-live="polite">{{ range }}</span>
        <button type="button" class="today-btn" @click="emit('select', today)">Hoje</button>
        <button type="button" class="icon" :aria-label="mode === 'day' ? 'Próximo dia' : 'Próxima semana'" @click="emit('select', addDays(selected, step))"><ChevronRight :size="20" aria-hidden="true" /></button>
      </div>
    </header>

    <div v-if="mode === 'week'" class="strip" role="group" aria-label="Dias da semana">
      <button
        v-for="c in dayCols" :key="c.key" type="button" class="strip-day"
        :class="{ sel: c.key === selectedKey, now: c.key === todayKey }" :aria-pressed="c.key === selectedKey"
        :aria-label="c.aria" @click="emit('select', c.day)">
        <span class="small">{{ c.wd.slice(0, 3) }}</span><strong class="tabular">{{ c.num }}</strong>
      </button>
    </div>

    <TodayLessons ref="list" :continued="continuationsForDay(lessonsByDay, selected)" :date="selected" :today="today" :lessons="selectedLessons" :students-by-id="studentsById" @open="emit('open', $event)" />

    <div ref="scroller" class="scroll" tabindex="0" role="group" :aria-label="`Grade horária ${mode === 'day' ? 'do dia' : 'da semana'}, de 00:00 a 23:30, em intervalos de 30 minutos`">
      <div class="grid">
        <div class="corner" aria-hidden="true" />
        <button
          v-for="c in dayCols" :key="`h-${c.key}`" type="button" class="dayhead"
          :class="{ sel: c.key === selectedKey, now: c.key === todayKey, 'hide-small': c.key !== selectedKey }"
          :aria-pressed="c.key === selectedKey" :aria-label="c.aria" @click="emit('select', c.day)">
          <span class="small">{{ c.wd }}</span><strong class="tabular">{{ c.num }}</strong>
        </button>

        <div class="times" aria-hidden="true">
          <span v-for="i in slots" :key="i" class="time tabular" :class="{ half: i % 2 === 1 }">{{ slotLabel(i) }}</span>
        </div>
        <div v-for="c in dayCols" :key="`c-${c.key}`" class="col" :class="{ sel: c.key === selectedKey, 'hide-small': c.key !== selectedKey }">
          <span v-if="c.key === todayKey" class="nowline" :style="{ top: nowTop }" aria-hidden="true" />
          <button
            v-for="b in c.blocks" :key="b.key" type="button" class="block"
            :class="{ compact: b.compact, tiny: b.tiny, cancelled: b.cancelled }" :style="b.style"
            :aria-label="b.label" :title="b.title" @click="emit('open', b.id)">
            <span class="b-name"><RotateCcw v-if="b.makeup" :size="13" aria-hidden="true" class="mk" />{{ b.name }}</span>
            <span class="b-time tabular">{{ b.continued ? `continuação · ${b.hours}` : b.hours }}</span>
            <component :is="statusInfo[b.status].icon" v-if="b.status !== 'scheduled'" :size="13" aria-hidden="true" class="st" />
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
/* pt-BR: só a primeira letra maiúscula ("Segunda-feira, 7 de dezembro"). */
.range::first-letter { text-transform: uppercase; }
.today-btn { min-width: 44px; height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: var(--lavender); color: var(--primary-strong); font: 600 14px var(--font-ui); cursor: pointer; }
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
/* 15 min: o bloco tem meia linha da grade; o texto precisa caber sem avançar sobre o horário seguinte. */
.block.tiny { font-size: 11px; line-height: 1; border-radius: 4px; }
.block.tiny .b-name { font-size: 11px; line-height: 12px; }
.block.tiny .st { display: none; }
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
/* Modo "dia": uma única coluna em qualquer largura. */
.planner.day .grid { grid-template-columns: 56px minmax(0, 1fr); }
.planner.day .hide-small { display: none; }
</style>
