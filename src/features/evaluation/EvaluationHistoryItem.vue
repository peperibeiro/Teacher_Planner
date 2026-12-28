<script setup lang="ts">
import { nextTick, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import { canEvaluate, type EvaluationRecord } from '@/domain/evaluation'
import EvaluationDetails from './EvaluationDetails.vue'
import EvaluationForm from './EvaluationForm.vue'
import { useEvaluationForm } from './useEvaluationForm'

const props = defineProps<{ record: EvaluationRecord; title: string }>()
const c = useEvaluationForm(() => props.record.lesson.id)

const summary = ref<HTMLElement | null>(null)
async function focusSummary() {
  await nextTick()
  summary.value?.focus()
}
</script>

<template>
  <details>
    <summary ref="summary" class="tabular">{{ title }}</summary>
    <div class="content">
      <p v-if="!canEvaluate(record.lesson)" class="muted small">Esta aula não consta mais como ministrada. A avaliação foi preservada para consulta.</p>
      <EvaluationForm v-if="c.open.value" :controller="c" @done="focusSummary" />
      <template v-else>
        <EvaluationDetails :evaluation="record.evaluation" />
        <BaseButton v-if="canEvaluate(record.lesson)" variant="secondary" @click="c.start()">Editar avaliação</BaseButton>
      </template>
      <p v-if="c.feedback.value" class="small" role="status">{{ c.feedback.value }}</p>
    </div>
  </details>
</template>

<style scoped>
details { border: 1px solid var(--border); border-radius: var(--radius-sm); }
summary { min-height: 44px; padding: var(--space-3); font-weight: 600; cursor: pointer; }
.content { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); justify-items: start; padding: 0 var(--space-3) var(--space-3); }
p { margin: 0; }
</style>
