<script setup lang="ts">
// Planejamento de uma ocorrência: consulta e edição no mesmo formulário, então não há como duplicar.
import { ExternalLink } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import BaseField from '@/components/BaseField.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import { canPlan, isPlanComplete, previousStart } from '@/domain/lessonPlan'
import { safeLink } from '@/domain/links'
import { durationLabel, kindLabel, statusInfo } from '@/features/calendar/labels'
import PreviousSuggestions from '@/features/evaluation/PreviousSuggestions.vue'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'
import PlanRevisions from './PlanRevisions.vue'
import { useLessonPlanForm } from './useLessonPlanForm'

const props = defineProps<{ lessonId: string | null }>()
const emit = defineEmits<{ close: [] }>()
const data = useDataStore()
const lesson = computed(() => data.lessons.find((l) => l.id === props.lessonId))
const student = computed(() => (lesson.value ? data.studentsById[lesson.value.studentId] : undefined))
const c = useLessonPlanForm(() => props.lessonId)
const form = c.form
const link = computed(() => safeLink(c.plan.value?.link))
const moved = computed(() => (lesson.value ? previousStart(lesson.value) : undefined))

const textFields = [
  ['objective', 'Objetivo ou tópico', 2], ['content', 'Conteúdo', 3], ['activities', 'Atividades', 3],
  ['materials', 'Materiais', 2], ['notes', 'Observações', 2],
] as const

// Fechar com texto não salvo pede confirmação.
const leaving = ref(false)
watch(() => props.lessonId, () => { leaving.value = false })
function close() {
  if (c.dirty.value && !leaving.value) { leaving.value = true; return }
  c.reset()
  emit('close')
}
</script>

<template>
  <BaseDrawer :open="lesson !== undefined" title="Planejamento da aula" @close="close">
    <div v-if="lesson && student" class="plan">
      <div>
        <strong>{{ student.name }}</strong>
        <p class="muted small tabular">{{ shortDateTime(lesson.start) }} · {{ durationLabel(lesson.durationMinutes) }} · {{ kindLabel(lesson.kind) }}</p>
        <p v-if="moved" class="muted small tabular">Reagendada: era {{ shortDateTime(moved) }}.</p>
      </div>
      <div class="tags">
        <BaseBadge :tone="isPlanComplete(c.plan.value) ? 'mint' : 'neutral'">{{ isPlanComplete(c.plan.value) ? 'Planejamento concluído' : 'Planejamento pendente' }}</BaseBadge>
        <BaseBadge tone="neutral">Aula {{ statusInfo[lesson.status].label.toLowerCase() }}</BaseBadge>
      </div>
      <a v-if="link" class="open" :href="link" target="_blank" rel="noopener noreferrer"><ExternalLink :size="16" aria-hidden="true" />Abrir link do planejamento</a>

      <PreviousSuggestions :lesson="lesson" />

      <form v-if="canPlan(lesson, c.plan.value)" novalidate aria-label="Planejamento" @submit.prevent="c.submit">
        <BaseTextarea v-for="[key, label, rows] in textFields" :key="key" v-model="form[key]" :label="label" :rows="rows" />
        <BaseField v-model="form.link" type="url" label="Link do planejamento" placeholder="https://" hint="Necessário para concluir. Sem link, fica como rascunho." :error="c.error.value === 'invalid_link' ? c.message.value : undefined" />
        <p v-if="c.error.value && c.error.value !== 'invalid_link'" role="alert"><strong>{{ c.message.value }}</strong></p>
        <p class="feedback" role="status">{{ c.feedback.value }}</p>
        <div v-if="leaving && c.dirty.value" class="leave" role="alert">
          <p>Há alterações não salvas.</p>
          <div class="buttons">
            <BaseButton variant="secondary" @click="leaving = false">Continuar editando</BaseButton>
            <BaseButton variant="ghost" @click="close">Descartar e fechar</BaseButton>
          </div>
        </div>
        <BaseButton type="submit">Salvar planejamento</BaseButton>
      </form>
      <p v-else class="muted small">Esta aula foi cancelada sem planejamento.</p>

      <PlanRevisions v-if="c.plan.value" :key="c.plan.value.id" :revisions="c.plan.value.revisions" />
    </div>
  </BaseDrawer>
</template>

<style scoped>
.plan, form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
p { margin: 0; overflow-wrap: anywhere; }
.tags, .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.open { display: inline-flex; align-items: center; gap: var(--space-2); min-height: 44px; color: var(--primary-strong); font-weight: 600; }
.leave { display: grid; gap: var(--space-2); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--rose); }
.feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); font-weight: 600; }
</style>
