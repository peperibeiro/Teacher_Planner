<script setup lang="ts">
// Faltas do aluno e ausências da professora, separadas do quadro.
import { computed, ref } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import { notTaughtLessons, planOf, type NotTaught } from '@/domain/lessonPlan'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import LessonCard from './LessonCard.vue'

const props = defineProps<{ lessons: readonly Lesson[] }>()
const data = useDataStore()
const PAGE = 6
const filter = ref<NotTaught | 'all'>('all')
const limit = ref(PAGE)
const all = computed(() => notTaughtLessons(props.lessons))
const options = computed(() => ([
  ['all', 'Todas', all.value.length],
  ['student_absence', 'Falta do aluno', all.value.filter((l) => l.status === 'student_absence').length],
  ['teacher_absence', 'Ausência da professora', all.value.filter((l) => l.status === 'teacher_absence').length],
] as const))
const shown = computed(() => all.value.filter((l) => filter.value === 'all' || l.status === filter.value))
const cards = computed(() => shown.value.slice(0, limit.value).map((lesson) => ({ lesson, plan: planOf(data.lessonPlans, lesson.id) })))
function choose(value: NotTaught | 'all') {
  filter.value = value
  limit.value = PAGE
}
</script>

<template>
  <BaseCard as="section" class="section" aria-labelledby="not-taught-title" data-section="not-taught">
    <h2 id="not-taught-title">Ocorrências não ministradas</h2>
    <div class="filters" role="group" aria-label="Filtrar ocorrências">
      <button v-for="[value, label, count] in options" :key="value" type="button" :aria-pressed="filter === value" :class="{ on: filter === value }" @click="choose(value)">
        {{ label }} <span class="tabular">({{ count }})</span>
      </button>
    </div>
    <p v-if="!shown.length" class="muted small">Nenhuma ocorrência.</p>
    <div v-else class="cards"><LessonCard v-for="card in cards" :key="card.lesson.id" :card="card" /></div>
    <button v-if="shown.length > limit" type="button" @click="limit += PAGE * 2">Mostrar mais ({{ shown.length - limit }})</button>
  </BaseCard>
</template>

<style scoped>
.section { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); margin-top: var(--space-4); }
p { margin: 0; }
.filters { display: flex; flex-wrap: wrap; gap: var(--space-2); }
button { justify-self: start; min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: var(--surface-muted); color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
button.on { background: var(--primary); color: var(--on-primary); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: var(--space-3); }
</style>
