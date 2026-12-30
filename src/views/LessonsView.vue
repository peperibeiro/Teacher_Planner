<script setup lang="ts">
import { BookOpen } from '@lucide/vue'
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseCard from '@/components/BaseCard.vue'
import DataState from '@/components/DataState.vue'
import EmptyState from '@/components/EmptyState.vue'
import { buildBoard, lessonIndicators, planOf, UPCOMING_DAYS, upcomingLessons } from '@/domain/lessonPlan'
import StudentFilter from '@/features/calendar/StudentFilter.vue'
import LessonBoard from '@/features/lessons/LessonBoard.vue'
import LessonCard from '@/features/lessons/LessonCard.vue'
import NotTaughtSection from '@/features/lessons/NotTaughtSection.vue'
import PlanHistory from '@/features/lessons/PlanHistory.vue'
import { useDataStore } from '@/stores/data'

const data = useDataStore()
const route = useRoute()
const router = useRouter()
onMounted(() => { if (data.status === 'idle') data.load() })

// O filtro fica no endereço: o perfil abre o quadro do aluno e Voltar preserva a escolha.
const studentId = computed(() => (typeof route.query.aluno === 'string' && Object.hasOwn(data.studentsById, route.query.aluno) ? route.query.aluno : ''))
const filter = (id: string | null) => router.replace({ query: id ? { aluno: id } : {} })
const lessons = computed(() => (studentId.value ? data.lessons.filter((l) => l.studentId === studentId.value) : data.lessons))
const board = computed(() => buildBoard(lessons.value, data.lessonPlans, data.now))
const totals = computed(() => lessonIndicators(board.value, lessons.value, data.lessonPlans, data.now))
const next = computed(() => upcomingLessons(lessons.value, data.now).slice(0, 4).map((lesson) => ({ lesson, plan: planOf(data.lessonPlans, lesson.id) })))
const stats = computed(() => [
  ['Planejamentos pendentes', totals.value.pending], ['Planejamentos concluídos', totals.value.planned],
  ['Aulas concluídas', totals.value.completed], ['Aulas canceladas', totals.value.cancelled],
  ['Aulas reagendadas', totals.value.rescheduled],
] as const)
</script>

<template>
  <div class="page">
    <header class="head">
      <span class="chip"><BookOpen :size="24" aria-hidden="true" /></span>
      <div class="title"><h1>Aulas</h1><p class="muted">Prepare cada aula e acompanhe o que já aconteceu.</p></div>
      <!-- `""` no filtro significa todos os alunos. -->
      <StudentFilter :model-value="studentId || null" :students="data.students" @update:model-value="filter" />
    </header>
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <div class="overview">
        <section class="next" aria-labelledby="next-title">
          <h2 id="next-title">Próximas aulas</h2>
          <EmptyState v-if="!next.length" title="Nenhuma aula futura" text="Agende pelo Calendário ou pelo cadastro do aluno." />
          <div v-else class="cards"><LessonCard v-for="card in next" :key="card.lesson.id" :card="card" /></div>
        </section>
        <section class="progress" aria-labelledby="progress-title">
          <h2 id="progress-title">Preparação dos próximos {{ UPCOMING_DAYS }} dias</h2>
          <p class="big tabular">{{ totals.progress === null ? '—' : `${totals.progress}%` }}</p>
          <progress :value="totals.progress ?? 0" max="100" aria-label="Progresso de preparação" />
          <p v-if="totals.upcoming" class="tabular">{{ totals.prepared }} de {{ totals.upcoming }} aulas com plano pronto</p>
          <p v-else>Nenhuma aula neste período.</p>
        </section>
      </div>
      <dl class="stats">
        <BaseCard v-for="[label, value] in stats" :key="label" class="stat">
          <dt>{{ label }}</dt><dd class="tabular">{{ value }}</dd>
        </BaseCard>
      </dl>
      <h2>Quadro de acompanhamento</h2>
      <LessonBoard :key="studentId" :board="board" />
      <NotTaughtSection :key="`absences-${studentId}`" :lessons="lessons" />
      <PlanHistory :key="`history-${studentId}`" :student-id="studentId" />
    </DataState>
  </div>
</template>

<style scoped>
.page { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-5); }
.page :deep(h2) { font-size: 20px; margin: 0 0 var(--space-3); }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); }
.title { flex: 1 1 200px; min-width: 0; }
.chip { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: var(--radius); background: var(--sky); color: var(--text); }
.overview { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: var(--space-4); margin-bottom: var(--space-4); }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: var(--space-3); }
.progress { align-self: start; display: grid; gap: var(--space-3); padding: var(--space-5); border-radius: var(--radius-lg); background: var(--nav-dark); color: #fff; }
.progress h2, .progress p { margin: 0; }
.big { font: 56px/1 var(--font-display); }
progress { width: 100%; height: 10px; appearance: none; border: 0; border-radius: 999px; overflow: hidden; background: rgb(255 255 255 / 25%); }
progress::-webkit-progress-bar { background: rgb(255 255 255 / 25%); }
progress::-webkit-progress-value { background: var(--primary-soft); border-radius: 999px; }
progress::-moz-progress-bar { background: var(--primary-soft); }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: var(--space-3); margin: 0 0 var(--space-5); }
.stats dt { font-size: 13px; font-weight: 600; color: var(--text-muted); }
.stats dd { margin: 0; }
.stats dt + dd { font: 32px var(--font-display); }
@media (max-width: 1023px) { .overview { grid-template-columns: minmax(0, 1fr); } .progress { order: -1; } }
</style>
