<script setup lang="ts">
// Avaliação dentro dos detalhes da aula: pendente → formulário; salva → consulta e edição.
import { nextTick, ref } from 'vue'
import { ClipboardCheck, Eye, EyeOff, Pencil } from '@lucide/vue'
import ActionRow from '@/components/ActionRow.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import { canEvaluate } from '@/domain/evaluation'
import type { Lesson } from '@/domain/types'
import EvaluationDetails from './EvaluationDetails.vue'
import EvaluationForm from './EvaluationForm.vue'
import { useEvaluationForm } from './useEvaluationForm'

const props = defineProps<{ lesson: Lesson }>()
const c = useEvaluationForm(() => props.lesson.id)
const showing = ref(false)

// O botão acionado some da tela: o foco vai para a seção, para não se perder.
const box = ref<HTMLElement | null>(null)
async function focusBox() {
  await nextTick()
  box.value?.focus()
}
function start() {
  c.start()
  void focusBox()
}
</script>

<template>
  <section v-if="canEvaluate(lesson) || c.evaluation.value" ref="box" class="review" tabindex="-1" aria-label="Avaliação">
    <template v-if="!canEvaluate(lesson)">
      <p class="muted small">Há uma avaliação guardada, mas esta aula não consta mais como ministrada.</p>
      <EvaluationDetails v-if="c.evaluation.value" :evaluation="c.evaluation.value" />
    </template>

    <EvaluationForm v-else-if="c.open.value" :controller="c" @done="focusBox" />

    <template v-else-if="c.evaluation.value">
      <ActionRow :icon="showing ? EyeOff : Eye" :aria-expanded="showing" @click="showing = !showing">{{ showing ? 'Ocultar avaliação' : 'Ver avaliação' }}</ActionRow>
      <EvaluationDetails v-if="showing" :evaluation="c.evaluation.value" />
      <ActionRow :icon="Pencil" @click="start">Editar avaliação</ActionRow>
    </template>

    <template v-else>
      <BaseBadge tone="neutral">Avaliação pendente</BaseBadge>
      <ActionRow :icon="ClipboardCheck" @click="start">Avaliar aula</ActionRow>
    </template>

    <p class="feedback" role="status">{{ c.feedback.value }}</p>
  </section>
</template>

<style scoped>
.review { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); justify-items: start; }
.review:focus { outline: none; }
p { margin: 0; }
.feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); font-weight: 600; justify-self: stretch; }
</style>
