import { DURATION_ERROR } from '@/domain/schedule'
import { computed, reactive, ref } from 'vue'
import { dayKey } from '@/domain/calendar'
import { isValidKey } from '@/domain/dateKey'
import { formatCents } from '@/domain/money'
import { composition, lessonPrice } from '@/domain/price'
import type { OneOffError, OneOffInput } from '@/domain/oneOffLesson'
import { useDataStore } from '@/stores/data'
import { useToastStore } from '@/stores/toast'
import { conflictLines } from './useLessonChange'

const messages: Record<OneOffError, string> = {
  student_required: 'Escolha um aluno.',
  inactive: 'O aluno está pausado. Reative-o para marcar uma aula.',
  invalid_date: 'Informe uma data válida.',
  invalid_time: 'Informe um horário válido.',
  invalid_duration: DURATION_ERROR,
  past: 'A aula precisa começar depois de agora.',
  archived: 'O aluno está arquivado ou ainda não retornou nesse período. Nenhuma aula pode ser marcada nele.',
  paused: 'O aluno está em pausa nesse período. Nenhuma aula pode ser marcada nele.',
  conflict: 'Este horário conflita com outra aula. Nada foi salvo.',
}
/** Impedimentos mostrados enquanto se preenche; os demais só depois de tentar confirmar. */
const LIVE: readonly OneOffError[] = ['inactive', 'past', 'archived', 'paused', 'conflict']

/** Estado do cadastro de uma aula avulsa. */
export function useOneOffLesson() {
  const data = useDataStore()
  const open = ref(false)
  const tried = ref(false)
  const form = reactive({ studentId: '', date: '', time: '', duration: '60' })
  const input = (): OneOffInput => ({ studentId: form.studentId, date: form.date, time: form.time, durationMinutes: Number(form.duration) })

  const preview = computed(() => (open.value ? data.previewOneOff(input()) : null))
  const candidate = computed(() => (preview.value ? (preview.value.ok ? preview.value.lesson : preview.value.candidate) : undefined))
  const error = computed<OneOffError | null>(() => {
    const p = preview.value
    if (!p || p.ok || !(tried.value || LIVE.includes(p.error))) return null
    return p.error
  })
  const message = computed(() => (error.value ? messages[error.value] : ''))
  const conflicts = computed(() => (preview.value && !preview.value.ok ? conflictLines(preview.value.conflicts, data) : []))
  /** Valor que a aula terá: o vigente na data escolhida, mesmo antes de o horário ser informado. */
  const price = computed(() => {
    const student = data.studentsById[form.studentId]
    if (!student || !isValidKey(form.date)) return ''
    const value = lessonPrice(student, form.date, Number(form.duration))
    return value.hourlyCents === undefined ? formatCents(value.priceCents) : composition(value.hourlyCents, Number(form.duration))
  })
  const today = computed(() => dayKey(data.now))

  /** A data selecionada só é sugerida quando ainda pode receber aula (hoje ou depois). */
  function start(preset: { studentId?: string | null; date?: Date } = {}) {
    const date = preset.date ? dayKey(preset.date) : ''
    Object.assign(form, { studentId: preset.studentId ?? '', date: date >= today.value ? date : '', time: '', duration: '60' })
    tried.value = false
    open.value = true
  }
  const close = () => { open.value = false }
  /** Devolve o início da aula criada, para o calendário ir até ela. */
  function submit(): Date | undefined {
    if (!open.value) return // impede envio duplo
    tried.value = true
    const result = data.createOneOff(input())
    if (!result.ok) return
    close()
    useToastStore().show({ message: 'Aula avulsa agendada.' })
    return result.lesson.start
  }

  return { open, form, preview, candidate, error, message, conflicts, price, today, start, close, submit }
}
