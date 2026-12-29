// Remover da agenda (e desfazer): remoção LÓGICA de uma ocorrência agendada e sem desfecho. Regras puras.
// Não é cancelamento (não cria tarefa de resolução), nem falta, nem exclusão física: a aula segue na fonte de dados
// com a identidade original (`id`, `origin`, `ruleId`) intacta, o que impede a recorrência de recriá-la.
import { originIds } from './cancellation'
import { dayKey, indexLessonsByDay } from './calendar'
import { detectConflicts, type Conflict } from './conflicts'
import { pendingOccurrences } from './lessonChange'
import { blockedPeriods, isArchivedFor, overlapsPause } from './pauses'
import { isEditableFuture, makeupOrigins } from './reconcile'
import { generateOccurrences } from './schedule'
import type { Lesson, Student, Task } from './types'

/** Aula operacional: a que aparece na agenda, ocupa horário e conta nos resumos. */
export const isOperational = (l: Pick<Lesson, 'agendaRemoval'>): boolean => !l.agendaRemoval

export type RemovalBlock = 'not_found' | 'already_removed' | 'not_scheduled' | 'has_report' | 'makeup_of_cancelled'

/**
 * Por que a aula NÃO pode ser removida, ou `null` se pode. Só vale `scheduled` sem relatório (a data pode ser
 * passada: aula que ficou agendada e não aconteceu). Reposição ligada a uma aula cancelada não é removida: cancela-se a reposição.
 */
export function removalBlock(lessons: readonly Lesson[], id: string): RemovalBlock | null {
  const target = lessons.find((l) => l.id === id)
  if (!target) return 'not_found'
  if (target.agendaRemoval) return 'already_removed'
  if (target.status !== 'scheduled') return 'not_scheduled'
  if (target.hasReport) return 'has_report'
  if (originIds(target).some((id) => lessons.find((l) => l.id === id)?.status === 'cancelled')) return 'makeup_of_cancelled'
  return null
}

export type RemovalResult =
  | { ok: false; error: RemovalBlock }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; lesson: Lesson; cancelledTaskIds: string[] }

/**
 * Remove da agenda. Tarefas pendentes da aula são canceladas (ficam como histórico, sem apagar); as concluídas e
 * "Resolver cancelamento" não mudam. Recusado, nada muda.
 */
export function planAgendaRemoval(state: { lessons: readonly Lesson[]; tasks: readonly Task[] }, id: string, now: Date): RemovalResult {
  const error = removalBlock(state.lessons, id)
  if (error) return { ok: false, error }
  const target = state.lessons.find((l) => l.id === id)!
  const cancelledTaskIds = state.tasks.filter((t) => t.lessonId === id && t.status === 'pending' && t.type !== 'resolve_cancellation' && t.type !== 'manual').map((t) => t.id)
  const lesson: Lesson = { ...target, agendaRemoval: { removedAt: now, previousStatus: target.status, taskIds: cancelledTaskIds } }
  const ids = new Set(cancelledTaskIds)
  return {
    ok: true, lesson, cancelledTaskIds,
    lessons: state.lessons.map((l) => (l === target ? lesson : l)),
    tasks: state.tasks.map((t): Task => (ids.has(t.id) ? { ...t, status: 'cancelled' } : t)),
  }
}

export type RestoreError = 'not_found' | 'not_removed' | 'archived' | 'paused' | 'not_in_schedule' | 'conflict'
export type RestoreResult =
  | { ok: false; error: RestoreError; conflicts: Conflict[] }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; lesson: Lesson }

/**
 * Desfaz a remoção: a MESMA ocorrência volta exatamente como estava (só o registro de remoção é apagado) e as tarefas
 * que a remoção cancelou voltam a `pending`, com o mesmo id. Se surgiu um conflito depois da remoção, a aula continua
 * removida. Desfazer de novo é recusado (`not_removed`).
 */
export function planAgendaRestore(state: { lessons: readonly Lesson[]; tasks: readonly Task[]; students: readonly Student[] }, id: string, now: Date): RestoreResult {
  const target = state.lessons.find((l) => l.id === id)
  if (!target) return { ok: false, error: 'not_found', conflicts: [] }
  if (!target.agendaRemoval) return { ok: false, error: 'not_removed', conflicts: [] }
  const restored: Lesson = { ...target }
  delete restored.agendaRemoval
  // Revalida a situação de agora: restaurar o que a pausa proíbe ou o que a reconciliação apagaria seria falso sucesso.
  const student = state.students.find((s) => s.id === restored.studentId)
  if (student?.archive) return { ok: false, error: 'archived', conflicts: [] }
  if (student && restored.status === 'scheduled' && restored.start.getTime() > now.getTime()) {
    if (isArchivedFor(student, restored)) return { ok: false, error: 'archived', conflicts: [] }
    if (overlapsPause(restored, student.pauses)) return { ok: false, error: 'paused', conflicts: [] }
    const key = dayKey(restored.start)
    if (isEditableFuture(restored, now, makeupOrigins(state.lessons))
      && !generateOccurrences(student.id, student.schedule, { from: key, to: key }, blockedPeriods(student)).some((o) => o.id === restored.id)) {
      return { ok: false, error: 'not_in_schedule', conflicts: [] }
    }
  }
  // Removidas e canceladas não bloqueiam. Entram também as ocorrências das programações ainda não geradas em volta
  // da data (inclusive além dos 90 dias), respeitando as exceções individuais.
  const next = state.lessons.map((l) => (l === target ? restored : l))
  const agenda = [...next.filter((l) => isOperational(l) && l.status !== 'cancelled'), ...pendingOccurrences(state.students, next, dayKey(restored.start), now)]
  const conflicts = detectConflicts([restored], indexLessonsByDay(agenda))
  if (conflicts.length) return { ok: false, error: 'conflict', conflicts }
  const ids = new Set(target.agendaRemoval.taskIds)
  return {
    ok: true, lesson: restored,
    lessons: state.lessons.map((l) => (l === target ? restored : l)),
    tasks: state.tasks.map((t): Task => (ids.has(t.id) && t.status === 'cancelled' ? { ...t, status: 'pending' } : t)),
  }
}
