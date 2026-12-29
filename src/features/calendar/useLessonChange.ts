import { parseMoneyToCents } from '@/domain/money'
import { computed, reactive, ref } from 'vue'
import { describeConflict, type Conflict } from '@/domain/conflicts'
import { changeInputOf, isChangeCorrection, type LessonChangeError, type LessonChangeInput } from '@/domain/lessonChange'
import { DURATION_ERROR, DURATIONS, isValidDuration } from '@/domain/schedule'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { durationLabel } from './labels'

const messages: Record<LessonChangeError, string> = {
  not_found: 'A aula não existe mais.',
  cancelled: 'Aulas canceladas não podem ser alteradas.',
  invalid_date: 'Informe uma data válida.',
  invalid_time: 'Informe um horário válido.',
  invalid_duration: DURATION_ERROR,
  unchanged: 'Nada mudou: altere a data, o horário ou a duração.',
  not_ended: 'Uma aula concluída ou com falta precisa terminar antes de agora.',
  past: 'O novo início precisa ser depois de agora.',
  archived: 'O aluno está arquivado ou ainda não retornou nesse período. Nenhuma aula pode ser marcada nele.',
  paused: 'O aluno está em pausa nesse período. Nenhuma aula pode ser marcada nele.',
  conflict: 'Este horário conflita com outra aula. Nada foi salvo.',
  confirmation_required: 'Confirme a correção da aula já registrada.',
  invalid_price: 'Use um valor em reais maior que zero, como 80 ou 80,50.',
}
/** Impedimentos mostrados enquanto se preenche; os demais só depois de tentar confirmar. */
const LIVE: readonly LessonChangeError[] = ['not_found', 'cancelled', 'not_ended', 'past', 'archived', 'paused', 'conflict']

/** As durações permitidas e, quando a atual é histórica, também ela, para poder ser mantida. */
export function durationChoices(current?: number) {
  const list = DURATIONS.map((m) => ({ value: String(m), label: durationLabel(m) }))
  return current === undefined || isValidDuration(current) ? list : [...list, { value: String(current), label: `${durationLabel(current)} (atual)` }]
}

/** Uma linha por aula conflitante. */
export function conflictLines(found: readonly Conflict[], data: ReturnType<typeof useDataStore>) {
  const known = new Set(data.lessons.map((l) => l.id))
  return found.map((c) => {
    const t = describeConflict(c, (id) => data.studentsById[id]?.name ?? 'aluno')
    // Fora das aulas já geradas, o conflito é com a programação semanal.
    return { id: c.other.id, text: `${t.other.name}, ${t.date}, ${t.other.range}${known.has(c.other.id) ? '' : ' (programação semanal)'}` }
  })
}

/** Estado do formulário de alteração individual. A aula continua só na store. */
export function useLessonChange(lesson: () => Lesson) {
  const data = useDataStore()
  const open = ref(false)
  const tried = ref(false)
  const feedback = ref('')
  const form = reactive({ date: '', time: '', duration: '', price: '', confirmCorrection: false })
  const input = (): LessonChangeInput => ({ date: form.date, time: form.time, durationMinutes: Number(form.duration), confirmCorrection: form.confirmCorrection,
    priceCents: form.price.trim() === '' ? undefined : parseMoneyToCents(form.price) ?? 0 })

  const available = computed(() => lesson().status !== 'cancelled')
  const correction = computed(() => isChangeCorrection(lesson()))
  const preview = computed(() => (open.value ? data.previewLessonChange(lesson().id, input()) : null))
  /** Nova data, horário e duração, quando os campos formam uma mudança. */
  const candidate = computed(() => preview.value?.candidate ?? null)
  const error = computed<LessonChangeError | null>(() => {
    const p = preview.value
    if (!p || p.ok || !(tried.value || LIVE.includes(p.error))) return null
    return p.error
  })
  const message = computed(() => (error.value ? messages[error.value] : ''))
  const conflicts = computed(() => (preview.value && !preview.value.ok ? conflictLines(preview.value.conflicts, data) : []))

  function start() {
    const now = changeInputOf(lesson())
    Object.assign(form, { date: now.date, time: now.time, duration: String(now.durationMinutes), price: '', confirmCorrection: false })
    tried.value = false
    feedback.value = ''
    open.value = true
  }
  const close = () => { open.value = false }
  function submit() {
    if (!open.value) return // impede envio duplo
    tried.value = true
    if (!data.changeLesson(lesson().id, input()).ok) return
    close()
    feedback.value = 'Aula alterada. A programação semanal não mudou.'
  }

  return { open, form, feedback, available, correction, candidate, error, message, conflicts, start, close, submit }
}
