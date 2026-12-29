<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import { CATEGORY_SUGGESTIONS, emptyManualDraft, manualDraftOf, type ManualDraft, type ManualErrors } from '@/domain/manualTasks'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { shortDateTime } from '@/utils/format'

const data = useDataStore()
const ui = useUiStore()
const draft = ref<ManualDraft>(emptyManualDraft(data.now))
const errors = ref<ManualErrors>({})

// O formulário é preenchido só ao abrir: atualizar os dados não apaga o que está sendo digitado.
watch(() => ui.taskForm, (form) => {
  if (!form) return
  const task = data.allTasks.find((t) => t.id === form.id)
  draft.value = task ? manualDraftOf(task) : emptyManualDraft(data.now)
  errors.value = {}
}, { immediate: true })

const studentOptions = computed(() => [{ value: '', label: 'Nenhum' }, ...data.students.map((s) => ({ value: s.id, label: s.name }))])
/** Aulas dos últimos 14 dias em diante, do aluno escolhido (ou de todos), mais a já vinculada. */
const lessonOptions = computed(() => {
  if (!ui.taskForm) return []
  const since = data.now.getTime() - 14 * 86_400_000
  const { studentId, lessonId } = draft.value
  const list = data.allLessons.filter((l) => l.id === lessonId
    || (!l.agendaRemoval && l.start.getTime() >= since && (!studentId || l.studentId === studentId)))
  return [{ value: '', label: 'Nenhuma' }, ...list.map((l) => ({ value: l.id, label: `${shortDateTime(l.start)} · ${data.studentsById[l.studentId]?.name ?? 'aluno'}` }))]
})

function pickStudent(id: string) {
  draft.value.studentId = id
  const lesson = data.allLessons.find((l) => l.id === draft.value.lessonId)
  if (lesson && lesson.studentId !== id) draft.value.lessonId = ''
}
function pickLesson(id: string) {
  draft.value.lessonId = id
  const lesson = data.allLessons.find((l) => l.id === id)
  if (lesson) draft.value.studentId = lesson.studentId
}
function save() {
  const result = data.saveManualTask(draft.value, ui.taskForm?.id)
  if (result.ok) ui.taskForm = null
  else errors.value = result.errors
}
</script>

<template>
  <BaseDrawer :open="!!ui.taskForm" :title="ui.taskForm?.id ? 'Editar tarefa' : 'Nova tarefa'" @close="ui.taskForm = null">
    <form class="form" novalidate @submit.prevent="save">
      <BaseField v-model="draft.title" label="Título" :error="errors.title" />
      <BaseTextarea v-model="draft.description" label="Descrição (opcional)" />
      <BaseField v-model="draft.date" type="date" label="Data da tarefa" :error="errors.date" />
      <BaseField v-model="draft.deadline" type="date" label="Prazo (opcional)" :min="draft.date" :error="errors.deadline" />
      <BaseField v-model="draft.category" label="Categoria" :hint="`Exemplos: ${CATEGORY_SUGGESTIONS.join(', ')}.`" />
      <BaseSelect :model-value="draft.studentId" label="Aluno (opcional)" :options="studentOptions" :error="errors.studentId" @update:model-value="pickStudent($event ?? '')" />
      <BaseSelect :model-value="draft.lessonId" label="Aula (opcional)" :options="lessonOptions" :error="errors.lessonId" @update:model-value="pickLesson($event ?? '')" />
      <BaseButton type="submit">{{ ui.taskForm?.id ? 'Salvar alterações' : 'Criar tarefa' }}</BaseButton>
    </form>
  </BaseDrawer>
</template>

<style scoped>
.form { display: grid; gap: var(--space-3); }
.form :deep(.btn) { justify-self: start; }
</style>
