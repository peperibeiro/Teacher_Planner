import { computed, reactive, ref, watch } from 'vue'
import { PLAN_FIELDS, planDraftOf, planOf, type PlanDraft, type PlanError } from '@/domain/lessonPlan'
import { useDataStore } from '@/stores/data'

const messages: Record<PlanError, string> = {
  not_found: 'A aula não está mais na agenda.',
  cancelled: 'Aula cancelada não recebe um planejamento novo.',
  invalid_link: 'Use um endereço que comece com https://.',
  empty: 'Preencha ao menos um campo para salvar o rascunho.',
}

/** Estado do formulário de planejamento. O planejamento salvo fica só na store. */
export function useLessonPlanForm(lessonId: () => string | null) {
  const data = useDataStore()
  const plan = computed(() => planOf(data.lessonPlans, lessonId() ?? ''))
  const form = reactive<PlanDraft>(planDraftOf())
  const error = ref<PlanError | null>(null)
  const feedback = ref('')
  const message = computed(() => (error.value ? messages[error.value] : ''))
  const dirty = computed(() => {
    const saved = planDraftOf(plan.value)
    return PLAN_FIELDS.some((f) => form[f].trim() !== saved[f])
  })

  function reset() {
    Object.assign(form, planDraftOf(plan.value))
    error.value = null
    feedback.value = ''
  }
  // Trocar de aula nunca leva o texto de uma para a outra.
  watch(lessonId, reset, { immediate: true })

  function submit() {
    const id = lessonId()
    if (!id) return
    const result = data.saveLessonPlan(id, { ...form })
    feedback.value = ''
    if (!result.ok) { error.value = result.error; return }
    reset()
    feedback.value = !result.changed ? 'Nenhuma alteração para salvar.' : result.plan.link ? 'Planejamento concluído.' : 'Rascunho salvo. Anexe um link para concluir.'
  }

  return { plan, form, error, message, feedback, dirty, reset, submit }
}
