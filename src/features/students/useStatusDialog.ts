// Lógica do diálogo de pausa e reativação. Sem DOM: o componente só exibe o que este módulo calcula.
// A prévia vem de `previewPause`/`previewResume` e a confirmação de `pauseStudent`/`resumeStudent`; nenhuma regra é repetida aqui.
import { computed, ref, watch } from 'vue'
import { dayKey } from '@/domain/calendar'
import { describeConflict } from '@/domain/conflicts'
import { isEditableFuture, makeupOrigins } from '@/domain/reconcile'
import { scheduledReturn } from '@/domain/studentPlan'
import { describeStatusImpact, pauseTiming, statusMessage, validateEffectiveDate, type StatusAction } from '@/domain/studentStatus'
import { useDataStore } from '@/stores/data'

const MAX_CONFLICTS = 5

export function useStatusDialog(getMode: () => StatusAction, getId: () => string | null) {
  const data = useDataStore()
  const today = computed(() => dayKey(data.now))
  const student = computed(() => { const id = getId(); return id ? data.studentsById[id] : undefined })
  /** Pausa de quem já tem retorno programado: não pode começar antes dele. */
  const returnsOn = computed(() => (getMode() === 'pause' && student.value?.status === 'active' ? scheduledReturn(student.value, today.value) : undefined))
  const date = ref(returnsOn.value ?? today.value)
  const submitting = ref(false)
  // Cada abertura começa limpa: a primeira data permitida e sem envio em andamento.
  watch([getId, getMode], () => { date.value = returnsOn.value ?? today.value; submitting.value = false })

  // Virada do dia com o painel aberto: quem estava em "hoje" acompanha o novo dia.
  watch(today, (now, previous) => { if (date.value === previous) date.value = now })

  /** Pausar só vale para quem está ativo; reativar, para quem está pausado. */
  const available = computed(() => !!student.value && !student.value.archive && student.value.status === (getMode() === 'pause' ? 'active' : 'paused'))
  const timing = computed(() => (student.value ? pauseTiming(student.value, today.value) : 'none'))
  /** Pausa que ainda não começou: reativar apenas a cancela, então a data de retorno é sempre hoje. */
  const dateLocked = computed(() => getMode() === 'resume' && timing.value === 'scheduled')
  const effectiveDate = computed(() => (dateLocked.value ? today.value : date.value))
  const error = computed(() => (dateLocked.value || !available.value ? null : validateEffectiveDate(date.value, today.value, returnsOn.value)))

  /** Escolha explícita de retirar as aulas regulares do período; começa desmarcada. */
  const withdraw = ref(false)
  watch([getId, getMode, date], () => { withdraw.value = false })
  const regular = computed(() => {
    const s = student.value
    if (!s || !available.value || error.value || getMode() !== 'pause') return 0
    const origins = makeupOrigins(data.allLessons)
    return (data.previewPause(s.id, effectiveDate.value).pauseLessons ?? []).filter((l) => isEditableFuture(l, data.now, origins)).length
  })
  const options = () => ({ withdrawRegular: withdraw.value })

  const plan = computed(() => {
    const s = student.value
    if (!s || !available.value || error.value) return null
    return getMode() === 'pause' ? data.previewPause(s.id, effectiveDate.value, options()) : data.previewResume(s.id, effectiveDate.value)
  })
  const impact = computed(() => (plan.value && !plan.value.blocked && student.value ? describeStatusImpact(plan.value, getMode(), student.value, data.lessons, data.now) : null))
  /** Aulas que impedem a pausa. */
  const pauseLessons = computed(() => plan.value?.pauseLessons ?? [])
  const conflictTotal = computed(() => plan.value?.conflicts.length ?? 0)
  const conflicts = computed(() => (plan.value?.conflicts ?? []).slice(0, MAX_CONFLICTS).map((c) => describeConflict(c, (id) => data.studentsById[id]?.name ?? 'Aluno')))
  const canConfirm = computed(() => available.value && !error.value && !!plan.value?.ok && !submitting.value)

  /** Aplica a ação e devolve a mensagem de confirmação; `null` se nada foi feito. Chamar de novo não repete a ação. */
  function confirm(): string | null {
    data.refreshNow()
    const s = student.value
    if (!s || !impact.value || !canConfirm.value) return null
    const message = statusMessage(impact.value, s.name) // antes de aplicar: depois a situação do aluno já mudou
    submitting.value = true
    const result = getMode() === 'pause' ? data.pauseStudent(s.id, effectiveDate.value, options()) : data.resumeStudent(s.id, effectiveDate.value)
    if (!result.ok) { submitting.value = false; return null }
    return message
  }

  return { today, student, date, returnsOn, available, dateLocked, effectiveDate, error, plan, impact, pauseLessons, regular, withdraw, conflicts, conflictTotal, canConfirm, submitting, confirm }
}
