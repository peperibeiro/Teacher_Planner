<script setup lang="ts">
import { RotateCcw } from '@lucide/vue'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed, ref } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import { isSameDay } from '@/domain/calendar'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { durationLabel, kindLabel, statusInfo, timeRange } from './labels'

const props = defineProps<{ date: Date; today: Date; lessons: Lesson[]; studentsById: Record<string, Student>; continued?: Lesson[] }>()
const emit = defineEmits<{ open: [lessonId: string] }>()

const isToday = computed(() => isSameDay(props.date, props.today))
const title = computed(() => {
  if (isToday.value) return 'Aulas de hoje'
  const wd = format(props.date, 'EEEE', { locale: ptBR }).replace('-feira', '').slice(0, 3)
  return `Aulas de ${wd}., ${format(props.date, 'd')} ${format(props.date, 'MMM', { locale: ptBR }).replace('.', '')}.`
})
const fullDate = computed(() => format(props.date, "EEEE, d 'de' MMMM", { locale: ptBR }))
const root = ref<HTMLElement | null>(null)
/** Rola até a lista (ou o estado vazio) e leva o foco para ela. */
function reveal() {
  root.value?.scrollIntoView({ block: 'start' })
  root.value?.focus({ preventScroll: true })
}
defineExpose({ reveal })
function student(l: Lesson) { return props.studentsById[l.studentId] }
</script>

<template>
  <section ref="root" class="today" tabindex="-1" aria-labelledby="today-title">
    <header class="head">
      <h3 id="today-title">{{ title }}</h3>
      <p class="muted small date">{{ fullDate }}</p>
    </header>
    <p v-for="l in continued" :key="l.id" class="muted small">
      Continuação da véspera: {{ student(l)?.name }}, {{ timeRange(l) }}.
      <BaseButton variant="ghost" :aria-label="`Detalhes da aula de ${student(l)?.name} iniciada na véspera`" @click="emit('open', l.id)">Detalhes</BaseButton>
    </p>
    <p v-if="lessons.length === 0" class="muted empty">{{ continued?.length ? 'Nenhuma aula começa neste dia.' : 'Nenhuma aula neste dia.' }}</p>
    <ul v-else class="list">
      <li v-for="l in lessons" :key="l.id" class="item" :class="{ cancelled: l.status === 'cancelled' }">
        <span class="time tabular">{{ timeRange(l) }}</span>
        <BaseAvatar :name="student(l)?.name ?? '?'" :strong="colorOf(student(l)?.colorKey ?? '').strong" :soft="colorOf(student(l)?.colorKey ?? '').soft" />
        <span class="who">
          <strong class="name">{{ student(l)?.name }}</strong>
          <span class="muted small">{{ durationLabel(l.durationMinutes) }}</span>
        </span>
        <span class="tags">
          <BaseBadge :tone="l.kind === 'makeup' ? 'lavender' : 'mint'">
            <RotateCcw v-if="l.kind === 'makeup'" :size="14" aria-hidden="true" />{{ kindLabel(l.kind) }}
          </BaseBadge>
          <BaseBadge tone="neutral">
            <component :is="statusInfo[l.status].icon" :size="14" aria-hidden="true" />{{ statusInfo[l.status].label }}
          </BaseBadge>
        </span>
        <BaseButton variant="ghost" :aria-label="`Detalhes da aula de ${student(l)?.name}`" @click="emit('open', l.id)">Detalhes</BaseButton>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.today { display: grid; gap: var(--space-3); padding: var(--space-4); border-radius: var(--radius); background: var(--surface-muted); scroll-margin-top: var(--space-4); }
.head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.date { display: block; }
.date::first-letter { text-transform: uppercase; }
.empty { padding-block: var(--space-2); }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
.item {
  display: grid; grid-template-columns: auto auto minmax(0, 1fr) auto auto; align-items: center; gap: var(--space-3);
  padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface); box-shadow: var(--shadow-sm);
}
.time { font-weight: 600; font-size: 14px; min-width: 96px; }
.who { display: grid; min-width: 0; }
.name { overflow-wrap: anywhere; }
.item.cancelled .name { text-decoration: line-through; }
.tags { display: flex; gap: var(--space-2); flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 1023px) {
  .item { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'time time time' 'avatar who btn' 'tags tags tags'; row-gap: var(--space-2); }
  .time { grid-area: time; }
  .item > :nth-child(2) { grid-area: avatar; }
  .who { grid-area: who; }
  .tags { grid-area: tags; justify-content: flex-start; }
  .item > :last-child { grid-area: btn; }
}
</style>
