<script setup lang="ts">
// Cartão de uma ocorrência: usado nas próximas aulas e no quadro.
import { computed } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import { activeMakeup } from '@/domain/cancellation'
import { canPlan, isPlanComplete, previousStart, type LessonCardData } from '@/domain/lessonPlan'
import { hasEnded } from '@/domain/lessonOutcome'
import { durationLabel, statusInfo } from '@/features/calendar/labels'
import { colorOf } from '@/services/demoService'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { shortDateTime } from '@/utils/format'

const props = defineProps<{ card: LessonCardData }>()
const data = useDataStore()
const ui = useUiStore()
const lesson = computed(() => props.card.lesson)
const student = computed(() => data.studentsById[lesson.value.studentId])
const color = computed(() => colorOf(student.value?.colorKey ?? ''))
const done = computed(() => isPlanComplete(props.card.plan))
const planable = computed(() => canPlan(lesson.value, props.card.plan))
const moved = computed(() => previousStart(lesson.value))
const makeup = computed(() => (lesson.value.resolution === 'makeup_scheduled' ? activeMakeup(data.lessons, lesson.value.id) : undefined))
const awaiting = computed(() => lesson.value.status === 'scheduled' && hasEnded(lesson.value, data.now))
const action = computed(() => (props.card.plan ? 'Ver planejamento' : 'Preparar aula'))
const who = computed(() => `${student.value?.name}, ${shortDateTime(lesson.value.start)}`)
</script>

<template>
  <article class="card" :style="{ borderLeftColor: color.strong }">
    <div class="who">
      <BaseAvatar :name="student?.name ?? '?'" :strong="color.strong" :soft="color.soft" aria-hidden="true" />
      <div>
        <strong>{{ student?.name }}</strong>
        <p class="muted small tabular">{{ shortDateTime(lesson.start) }} · {{ durationLabel(lesson.durationMinutes) }}</p>
      </div>
    </div>
    <p v-if="card.plan?.objective" class="objective">{{ card.plan.objective }}</p>
    <p v-if="moved" class="muted small tabular">Era {{ shortDateTime(moved) }}</p>
    <p v-if="makeup" class="muted small tabular">Reposição em {{ shortDateTime(makeup.start) }}</p>
    <div class="tags">
      <BaseBadge v-if="planable" :tone="done ? 'mint' : 'neutral'">{{ done ? 'Plano pronto' : card.plan ? 'Rascunho' : 'Sem plano' }}</BaseBadge>
      <BaseBadge v-if="lesson.kind === 'makeup'" tone="lavender">Reposição</BaseBadge>
      <BaseBadge v-if="lesson.status === 'student_absence' || lesson.status === 'teacher_absence'" tone="neutral">{{ statusInfo[lesson.status].label }}</BaseBadge>
      <BaseBadge v-if="moved || makeup" tone="lavender">Reagendada</BaseBadge>
      <BaseBadge v-if="awaiting" tone="neutral">Aguardando resultado</BaseBadge>
    </div>
    <div class="actions">
      <button v-if="planable" type="button" :aria-label="`${action}: ${who}`" @click="ui.openPlan(lesson.id)">{{ action }}</button>
      <button type="button" class="plain" :aria-label="`Detalhes da aula: ${who}`" @click="ui.openLessonId = lesson.id">Detalhes</button>
    </div>
  </article>
</template>

<style scoped>
.card { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-2); padding: var(--space-3); background: var(--surface); border: 1px solid var(--border); border-left: 4px solid; border-radius: var(--radius-sm); box-shadow: var(--shadow-sm); }
p { margin: 0; overflow-wrap: anywhere; }
.who { display: flex; align-items: center; gap: var(--space-2); min-width: 0; }
.who > div:last-child { min-width: 0; overflow-wrap: anywhere; }
.objective { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font-size: 14px; }
.tags, .actions { display: flex; flex-wrap: wrap; gap: var(--space-1); }
button { min-height: 44px; padding: 0 10px; border: 0; border-radius: 999px; background: var(--primary); color: var(--on-primary); font: 600 13px var(--font-ui); cursor: pointer; }
button:hover { background: var(--primary-hover); }
button.plain { background: var(--surface-muted); color: var(--text); }
</style>
