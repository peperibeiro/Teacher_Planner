// Lógica do diálogo de arquivar e restaurar. Sem DOM: a prévia e a confirmação vêm da store.
import { computed, ref, watch } from 'vue'
import type { ArchiveBlockReason } from '@/domain/archive'
import { dayKey } from '@/domain/calendar'
import { describeConflict } from '@/domain/conflicts'
import { formatKeyBr } from '@/domain/dateKey'
import { validateEffectiveDate } from '@/domain/studentStatus'
import { useDataStore } from '@/stores/data'

export type ArchiveMode = 'archive' | 'restore'
const MAX_CONFLICTS = 5

export const archiveBlockLabels: Record<ArchiveBlockReason, string> = {
  makeup: 'Reposição',
  one_off: 'Aula avulsa',
  report: 'Com relatório',
  altered: 'Alterada individualmente',
  other: 'Situação especial',
}

export function useArchiveDialog(getMode: () => ArchiveMode, getId: () => string | null) {
  const data = useDataStore()
  const today = computed(() => dayKey(data.now))
  const student = computed(() => { const id = getId(); return id ? data.studentsById[id] : undefined })
  const available = computed(() => !!student.value && !!student.value.archive === (getMode() === 'restore'))
  const wasPaused = computed(() => student.value?.archive?.previousStatus === 'paused')

  /** Escolha explícita de retirar as aulas regulares; começa desmarcada. */
  const withdraw = ref(false)
  const date = ref(today.value)
  const submitting = ref(false)
  watch([getId, getMode], () => { withdraw.value = false; date.value = today.value; submitting.value = false })
  watch(today, (now, previous) => { if (date.value === previous) date.value = now })

  const error = computed(() => (getMode() === 'restore' && available.value && !wasPaused.value ? validateEffectiveDate(date.value, today.value) : null))
  const archive = computed(() => (getMode() === 'archive' && available.value ? data.previewArchive(student.value!.id, { withdrawRegular: withdraw.value }) : null))
  const restore = computed(() => (getMode() === 'restore' && available.value && !error.value ? data.previewRestoreStudent(student.value!.id, date.value) : null))
  const conflictTotal = computed(() => restore.value?.conflicts.length ?? 0)
  const conflicts = computed(() => (restore.value?.conflicts ?? []).slice(0, MAX_CONFLICTS).map((c) => describeConflict(c, (id) => data.studentsById[id]?.name ?? 'Aluno')))
  const canConfirm = computed(() => available.value && !error.value && !!(archive.value ?? restore.value)?.ok && !submitting.value)

  /** Aplica a ação e devolve a mensagem de confirmação; `null` se nada foi feito. Chamar de novo não repete a ação. */
  function confirm(): string | null {
    data.refreshNow()
    const s = student.value
    if (!s || !canConfirm.value) return null
    submitting.value = true
    if (getMode() === 'archive') {
      const result = data.archiveStudent(s.id, { withdrawRegular: withdraw.value })
      if (!result.ok) { submitting.value = false; return null }
      const n = result.removed.length
      return `${s.name} foi arquivado.${n ? ` ${n} ${n === 1 ? 'aula regular retirada' : 'aulas regulares retiradas'} da agenda.` : ''}`
    }
    const result = data.restoreStudent(s.id, date.value)
    if (!result.ok) { submitting.value = false; return null }
    return result.student.status === 'paused'
      ? `${s.name} foi restaurado e continua pausado.`
      : `${s.name} foi restaurado. Aulas a partir de ${formatKeyBr(result.effectiveFrom)}.${result.restored?.length ? ` ${result.restored.length} ${result.restored.length === 1 ? 'aula voltou' : 'aulas voltaram'} à agenda.` : ''}`
  }

  return { today, student, available, wasPaused, withdraw, date, error, archive, restore, conflicts, conflictTotal, canConfirm, submitting, confirm }
}
