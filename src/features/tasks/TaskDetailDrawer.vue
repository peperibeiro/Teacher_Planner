<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import { lessonEnd } from '@/domain/calendar'
import { canEvaluate } from '@/domain/evaluation'
import { canCompleteManually, taskTag } from '@/domain/tasks'
import type { Lesson, Student, Task } from '@/domain/types'
import { durationLabel, kindLabel } from '@/features/calendar/labels'
import { useUiStore } from '@/stores/ui'
import { shortDateTime } from '@/utils/format'
import CancellationResolution from './CancellationResolution.vue'
import { tagInfo, typeInfo } from './labels'

const props = defineProps<{ task: Task | null; student?: Student; lesson?: Lesson; now: Date }>()
const emit = defineEmits<{ close: []; complete: [id: string] }>()
const ui = useUiStore()
/** A tarefa "Avaliar aula" se conclui pela avaliação, feita nos detalhes da aula. */
function openLesson(id: string) {
  ui.openTaskId = null
  ui.openLessonId = id
}
const tag = computed(() => (props.task ? taskTag(props.task, props.now) : 'normal'))
</script>

<template>
  <BaseDrawer :open="!!task" title="Detalhes da tarefa" @close="emit('close')">
    <div v-if="task" class="body">
      <div class="tags">
        <BaseBadge :tone="tagInfo[tag].tone">{{ tagInfo[tag].label }}</BaseBadge>
        <BaseBadge tone="lavender"><component :is="typeInfo[task.type].icon" :size="14" aria-hidden="true" />{{ typeInfo[task.type].label }}</BaseBadge>
      </div>
      <h3>{{ task.title }}</h3>
      <p>{{ task.description }}</p>
      <dl>
        <dt>Aluno</dt><dd>{{ student?.name ?? '—' }}</dd>
        <template v-if="lesson">
          <dt>Aula</dt><dd class="tabular">{{ shortDateTime(lesson.start) }} até {{ shortDateTime(lessonEnd(lesson)).slice(-5) }} · {{ durationLabel(lesson.durationMinutes) }} · {{ kindLabel(lesson.kind) }}</dd>
        </template>
        <dt>Criada em</dt><dd class="tabular">{{ shortDateTime(task.createdAt) }}</dd>
        <dt>Prazo</dt><dd class="tabular">{{ shortDateTime(task.dueAt) }}</dd>
        <template v-if="task.completedAt"><dt>Concluída em</dt><dd class="tabular">{{ shortDateTime(task.completedAt) }}</dd></template>
      </dl>
      <!-- `key`: formulário e aviso não passam de uma tarefa para outra. -->
      <CancellationResolution v-if="task.type === 'resolve_cancellation' && task.lessonId" :key="task.id" :task="task" :original-id="task.lessonId" />
      <template v-if="task.type === 'prepare_plan' && lesson && lesson.status !== 'cancelled' && !lesson.agendaRemoval">
        <BaseButton variant="secondary" @click="ui.openPlan(lesson.id)">Abrir planejamento</BaseButton>
      </template>
      <template v-if="task.type === 'review_lesson'">
        <p class="note small">Esta tarefa é concluída ao salvar a avaliação da aula.</p>
        <BaseButton v-if="lesson && canEvaluate(lesson)" @click="openLesson(lesson.id)">Abrir aula para avaliar</BaseButton>
      </template>
      <p v-if="canCompleteManually(task)" class="note small"><strong>Simulação da Etapa 2:</strong> esta tarefa pode ser concluída para testar a interface. {{ typeInfo[task.type].futureRule }}</p>
      <BaseButton v-if="task.status === 'pending' && canCompleteManually(task)" @click="emit('complete', task.id)">Marcar como concluída</BaseButton>
    </div>
  </BaseDrawer>
</template>

<style scoped>
.body { display: grid; gap: var(--space-3); }
.tags { display: flex; gap: var(--space-2); flex-wrap: wrap; }
dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--space-2) var(--space-4); margin: 0; }
dt { color: var(--text-muted); font-size: 14px; }
dd { margin: 0; }
.note { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); }
.body :deep(.btn) { justify-self: start; }
</style>
