import { computed, reactive, ref } from 'vue'
import { isCancellationCorrection, originalLessonId, type CancellationError } from '@/domain/cancellation'
import type { CancellationAuthor, Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'

const messages: Record<CancellationError, string> = {
  not_found: 'A aula não existe mais.',
  already_cancelled: 'Esta aula já está cancelada.',
  reason_required: 'Informe o motivo do cancelamento.',
  responsible_required: 'Escolha quem cancelou.',
  confirmation_required: 'Confirme a correção do resultado já registrado.',
}

/** Estado do formulário de cancelamento. A aula continua só na store. */
export function useLessonCancel(lesson: () => Lesson) {
  const data = useDataStore()
  const open = ref(false)
  const form = reactive({ reason: '', by: '' as CancellationAuthor | '', confirmCorrection: false })
  const error = ref<CancellationError | null>(null)
  const feedback = ref('')
  const available = computed(() => lesson().status !== 'cancelled')
  const correction = computed(() => isCancellationCorrection(lesson()))
  const message = computed(() => (error.value ? messages[error.value] : ''))
  /** O que acontece ao confirmar, dito antes da confirmação. */
  const consequences = computed(() => {
    const originalId = originalLessonId(data.lessons, lesson())
    const hasTask = data.allTasks.some((t) => t.type === 'resolve_cancellation' && t.lessonId === originalId)
    const isMakeup = originalId !== lesson().id && data.lessons.some((l) => l.id === originalId && l.status === 'cancelled')
    return [
      'A aula será mantida no histórico como cancelada.',
      isMakeup
        ? 'A aula original voltará a ficar com a resolução pendente, e a tarefa "Resolver cancelamento" dela será reaberta.'
        : hasTask ? 'A tarefa de resolução da aula original já existe; nenhuma outra será criada.' : 'Uma tarefa "Resolver cancelamento" será criada.',
      'Pela tarefa, você poderá remarcar a aula ou marcá-la como perdida.',
    ]
  })

  function start() {
    Object.assign(form, { reason: '', by: '', confirmCorrection: false })
    error.value = null
    feedback.value = ''
    open.value = true
  }
  const close = () => { open.value = false; error.value = null }
  function submit() {
    if (!open.value) return
    const result = data.cancelLesson(lesson().id, { ...form })
    if (!result.ok) { error.value = result.error; return }
    close()
    feedback.value = result.createdTasks.length ? 'Aula cancelada. Tarefa "Resolver cancelamento" criada.'
      : result.reopenedTaskIds.length > 1 ? 'Aula cancelada. As tarefas "Resolver cancelamento" das aulas originais foram reabertas.'
      : result.reopenedTaskIds.length ? 'Aula cancelada. A tarefa "Resolver cancelamento" da aula original foi reaberta.'
        : 'Aula cancelada. A tarefa de resolução da aula original já existia.'
  }

  return { open, form, error, message, consequences, feedback, available, correction, start, close, submit }
}
