import { DURATION_ERROR, isValidDuration } from '@/domain/schedule'
import { computed, reactive, ref, watch } from 'vue'
import { clock, dayKey } from '@/domain/calendar'
import { makeupCoverage } from '@/domain/finance'
import { useFinanceStore } from '@/stores/finance'
import { resolutionBlock, type MakeupError, type MakeupInput } from '@/domain/makeup'
import { conflictLines } from '@/features/calendar/useLessonChange'
import { useDataStore } from '@/stores/data'

const messages: Record<MakeupError, string> = {
  not_found: 'A aula cancelada não existe mais.',
  not_cancelled: 'A aula original não está cancelada.',
  not_original: 'A resolução é feita na aula original.',
  has_makeup: 'Esta aula já tem uma reposição ativa.',
  already_lost: 'Esta aula já foi marcada como perdida.',
  invalid_date: 'Informe uma data válida.',
  invalid_time: 'Informe um horário válido.',
  invalid_duration: DURATION_ERROR,
  past: 'A reposição precisa começar depois de agora.',
  archived: 'O aluno está arquivado ou ainda não retornou nesse período. Nenhuma aula pode ser marcada nele.',
  paused: 'O aluno está em pausa nesse período. Nenhuma aula pode ser marcada nele.',
  conflict: 'Este horário conflita com outra aula. Nada foi salvo.',
  duplicate_origin: 'A mesma aula foi escolhida duas vezes.',
  invalid_origin: 'Uma das aulas escolhidas não pode mais ser usada. Escolha novamente.',
}
/** Impedimentos mostrados enquanto se preenche; os de campo só depois de tentar confirmar. */
const LIVE: readonly MakeupError[] = ['past', 'archived', 'paused', 'conflict']

/** Estado da resolução de um cancelamento: escolher, remarcar ou confirmar a perda. */
export function useCancellationResolution(originalId: () => string) {
  const data = useDataStore()
  const step = ref<'choose' | 'makeup' | 'lost'>('choose')
  const tried = ref(false)
  const feedback = ref('')
  const failure = ref<MakeupError | null>(null)
  const fin = useFinanceStore()
  const form = reactive({ date: '', time: '', duration: '', others: [] as string[], confirmUnused: false })
  /** Duração sugerida pela aula original; só vale enquanto ela for a única origem e a professora não escolher outra. */
  let suggested = ''
  let untouched = true
  const chooseDuration = () => { untouched = false }
  const input = (): MakeupInput => ({ date: form.date, time: form.time, durationMinutes: Number(form.duration), otherOriginIds: [...form.others] })

  const original = computed(() => data.lessons.find((l) => l.id === originalId()))
  const block = computed(() => resolutionBlock(data.allLessons, originalId()))
  const preview = computed(() => (step.value === 'makeup' ? data.previewMakeup(originalId(), input()) : null))
  const candidate = computed(() => (preview.value ? (preview.value.ok ? preview.value.makeup : preview.value.candidate) : undefined))
  const error = computed<MakeupError | null>(() => {
    if (failure.value) return failure.value
    const p = preview.value
    if (!p || p.ok || !(tried.value || LIVE.includes(p.error))) return null
    return p.error
  })
  const message = computed(() => (error.value ? messages[error.value] : ''))
  const conflicts = computed(() => (preview.value && !preview.value.ok ? conflictLines(preview.value.conflicts, data) : []))
  const today = computed(() => dayKey(data.now))
  /** Outras aulas canceladas do mesmo aluno que podem entrar na mesma reposição. */
  const candidates = computed(() => data.allLessons.filter((l) => l.id !== originalId() && l.studentId === original.value?.studentId
    && resolutionBlock(data.allLessons, l.id) === null))

  /** Resumo das origens escolhidas, pela mesma cobertura usada no financeiro. */
  const summary = computed(() => {
    const lesson = original.value
    if (step.value !== 'makeup' || !lesson) return null
    const ids = [originalId(), ...form.others]
    const duration = Number(form.duration) || 0
    const draft = { ...lesson, id: 'preview:makeup', kind: 'makeup' as const, status: 'scheduled' as const, makeupForId: ids[0], makeupForIds: ids, durationMinutes: duration }
    const cover = makeupCoverage(draft, new Map(data.allLessons.map((l) => [l.id, l])), fin.charges)
    const total = cover.origins.reduce((sum, o) => sum + o.minutes, 0)
    return {
      // Sem duração escolhida, mostra o que as origens já têm pago.
      total, duration, billed: duration ? cover.fromOrigins : cover.billedMinutes,
      complement: cover.fromComplement, covered: cover.coveredMinutes, ambiguous: cover.ambiguous,
      excess: duration ? cover.remainingMinutes : 0,
      unused: duration ? Math.max(0, total - duration) : 0,
    }
  })
  watch(() => form.others.length, (count, before) => {
    if (!untouched) return
    if (count && !before) form.duration = ''
    else if (!count && before) form.duration = suggested
  }, { flush: 'sync' })
  // A confirmação vale só para o resumo que foi lido.
  watch(() => `${summary.value?.total}:${summary.value?.duration}`, () => { form.confirmUnused = false }, { flush: 'sync' })
  const needsConfirmation = ref(false)

  function reset(next: 'choose' | 'makeup' | 'lost') {
    step.value = next
    tried.value = false
    failure.value = null
    needsConfirmation.value = false
    feedback.value = ''
  }
  function startMakeup() {
    const lesson = original.value
    if (!lesson) return
    suggested = isValidDuration(lesson.durationMinutes) ? String(lesson.durationMinutes) : ''
    reset('makeup')
    Object.assign(form, { others: [], date: '', time: clock(lesson.start), duration: suggested, confirmUnused: false })
    untouched = true
  }
  const startLost = () => reset('lost')
  const back = () => reset('choose')
  function confirmMakeup() {
    if (step.value !== 'makeup') return // impede envio duplo
    tried.value = true
    failure.value = null
    needsConfirmation.value = !!summary.value?.unused && !form.confirmUnused
    if (needsConfirmation.value) return
    const result = data.scheduleMakeup(originalId(), input())
    if (!result.ok) return // a prévia mostra o motivo
    reset('choose')
    feedback.value = 'Reposição agendada. Tarefa concluída.'
  }
  function confirmLost() {
    if (step.value !== 'lost') return
    const result = data.markLessonLost(originalId())
    if (!result.ok) { failure.value = result.error; return }
    reset('choose')
    feedback.value = 'Aula marcada como perdida. Tarefa concluída.'
  }

  return { step, form, original, block, candidate, candidates, summary, needsConfirmation, chooseDuration, error, message, conflicts, today, feedback, startMakeup, startLost, back, confirmMakeup, confirmLost }
}
