import { computed, reactive, ref } from 'vue'
import { draftOf, emptyDraft, evaluationOf, type EvaluationDraft, type EvaluationError, type RequiredField } from '@/domain/evaluation'
import { useDataStore } from '@/stores/data'

const messages: Record<EvaluationError, string> = {
  not_found: 'A aula não existe mais.',
  not_completed: 'Só aulas concluídas podem ser avaliadas.',
  incomplete: 'Preencha os campos obrigatórios marcados.',
}

/** Estado do formulário. A avaliação salva fica só na store. */
export function useEvaluationForm(lessonId: () => string) {
  const data = useDataStore()
  const evaluation = computed(() => evaluationOf(data.evaluations, lessonId()))
  const open = ref(false)
  const form = reactive<EvaluationDraft>(emptyDraft())
  const error = ref<EvaluationError | null>(null)
  const missing = ref<RequiredField[]>([])
  const feedback = ref('')
  const message = computed(() => (error.value ? messages[error.value] : ''))
  const fieldError = (field: RequiredField) => (missing.value.includes(field) && !form[field] ? 'Escolha uma opção.' : undefined)

  function start() {
    Object.assign(form, evaluation.value ? draftOf(evaluation.value) : emptyDraft())
    error.value = null
    missing.value = []
    feedback.value = ''
    open.value = true
  }
  const close = () => { open.value = false; error.value = null; missing.value = [] }
  function submit() {
    if (!open.value) return
    const result = data.saveEvaluation(lessonId(), { ...form })
    if (!result.ok) { error.value = result.error; missing.value = result.missing; return }
    close()
    feedback.value = result.created ? 'Avaliação salva.' : 'Avaliação atualizada.'
  }

  return { evaluation, open, form, error, message, fieldError, feedback, start, close, submit }
}
