<script setup lang="ts">
import { FolderOpen, Link2, NotebookPen, Video } from '@lucide/vue'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { computed } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import ActionRow from '@/components/ActionRow.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import LessonEvaluationActions from '@/features/evaluation/LessonEvaluationActions.vue'
import PreviousSuggestions from '@/features/evaluation/PreviousSuggestions.vue'
import { linkEditTarget } from '@/app/linkTarget'
import { canPlan, isPlanComplete, planOf } from '@/domain/lessonPlan'
import { safeLink } from '@/domain/links'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { durationLabel, kindLabel, statusInfo, timeRange } from './labels'
import LessonCancelActions from './LessonCancelActions.vue'
import LessonChangeActions from './LessonChangeActions.vue'
import LessonOutcomeActions from './LessonOutcomeActions.vue'
import LessonRemoveActions from './LessonRemoveActions.vue'

const props = defineProps<{ lesson: Lesson | null; student: Student | undefined }>()
const emit = defineEmits<{ close: [] }>()

const data = useDataStore()
const ui = useUiStore()
const plan = computed(() => (props.lesson ? planOf(data.lessonPlans, props.lesson.id) : undefined))
const color = computed(() => colorOf(props.student?.colorKey ?? ''))
// Links individuais do aluno. Sem link válido, o botão dá lugar a um aviso (cadastro na Etapa 3).
const meet = computed(() => safeLink(props.student?.meetUrl))
const drive = computed(() => safeLink(props.student?.driveUrl))
const when = computed(() => (props.lesson ? format(props.lesson.start, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR }) : ''))
</script>

<template>
  <BaseDrawer :open="lesson !== null" title="Detalhes da aula" @close="emit('close')">
    <div v-if="lesson && student" class="detail">
      <div class="who">
        <BaseAvatar :name="student.name" :strong="color.strong" :soft="color.soft" />
        <div><strong>{{ student.name }}</strong><p class="muted small">{{ student.level }}</p></div>
      </div>
      <dl class="facts">
        <div><dt>Data</dt><dd class="cap">{{ when }}</dd></div>
        <div><dt>Horário</dt><dd class="tabular">{{ timeRange(lesson) }} · {{ durationLabel(lesson.durationMinutes) }}</dd></div>
        <div>
          <dt>Natureza e situação</dt>
          <dd class="tags">
            <BaseBadge :tone="lesson.kind === 'makeup' ? 'lavender' : 'mint'">{{ kindLabel(lesson.kind) }}</BaseBadge>
            <BaseBadge tone="neutral"><component :is="statusInfo[lesson.status].icon" :size="14" aria-hidden="true" />{{ statusInfo[lesson.status].label }}</BaseBadge>
          </dd>
        </div>
      </dl>

      <PreviousSuggestions :lesson="lesson" />

      <div v-if="canPlan(lesson, plan)" class="actions">
        <BaseBadge :tone="isPlanComplete(plan) ? 'mint' : 'neutral'">{{ isPlanComplete(plan) ? 'Planejamento concluído' : 'Planejamento pendente' }}</BaseBadge>
        <ActionRow :icon="NotebookPen" @click="ui.openPlan(lesson.id)">{{ plan ? 'Ver planejamento' : 'Preparar aula' }}</ActionRow>
      </div>

      <!-- `key`: confirmação e aviso não passam de uma aula para outra. -->
      <LessonChangeActions :key="`change-${lesson.id}`" :lesson="lesson" :student-name="student.name" />
      <LessonOutcomeActions :key="lesson.id" :lesson="lesson" />
      <LessonEvaluationActions :key="`review-${lesson.id}`" :lesson="lesson" />
      <LessonCancelActions :key="`cancel-${lesson.id}`" :lesson="lesson" />

      <div class="actions">
        <ActionRow v-if="meet" :icon="Video" :href="meet">Acessar aula (Google Meet)</ActionRow>
        <p v-else class="muted small">
          Link do Google Meet não cadastrado para este aluno.
        </p>
        <ActionRow v-if="!meet" :icon="Link2" :to="linkEditTarget(student.id, 'meet')">Cadastrar link<span class="sr-only"> do Google Meet</span></ActionRow>
        <ActionRow v-if="drive" :icon="FolderOpen" :href="drive">Abrir materiais (Google Drive)</ActionRow>
        <p v-else class="muted small">
          Pasta do Google Drive não cadastrada para este aluno.
        </p>
        <ActionRow v-if="!drive" :icon="Link2" :to="linkEditTarget(student.id, 'drive')">Cadastrar link<span class="sr-only"> do Google Drive</span></ActionRow>
      </div>
      <LessonRemoveActions :key="`remove-${lesson.id}`" :lesson="lesson" />
    </div>
  </BaseDrawer>
</template>

<style scoped>
.detail { display: grid; gap: var(--space-4); }
.who { display: flex; align-items: center; gap: var(--space-3); }
.facts { display: grid; gap: var(--space-3); margin: 0; }
.facts dt { font-size: 13px; color: var(--text-muted); }
.facts dd { margin: 0; font-weight: 600; }
.cap::first-letter { text-transform: uppercase; }
.tags { display: flex; gap: var(--space-2); flex-wrap: wrap; margin-top: var(--space-1) !important; }
.actions { display: grid; gap: var(--space-2); justify-items: start; }
</style>
