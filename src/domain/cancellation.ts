// Cancelamento de aula: muda a situação, guarda motivo, responsável e situação anterior e ajusta as tarefas.
// Regras puras: devolve listas novas; recusado, nada muda. Reposição e "aula perdida" são da Etapa 4B.
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { taskTitles } from './tasks'
import { toSP } from './time'
import type { CancellationAuthor, Lesson, Student, Task } from './types'

export interface CancellationInput {
  reason: string
  by: CancellationAuthor | ''
  /** Exigido para substituir um resultado já registrado (concluída ou falta). */
  confirmCorrection?: boolean
}

export type CancellationError = 'not_found' | 'already_cancelled' | 'reason_required' | 'responsible_required' | 'confirmation_required'

export type CancellationResult =
  | { ok: false; error: CancellationError }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; createdTask?: Task }

export const isCancellationCorrection = (lesson: Pick<Lesson, 'status'>): boolean => lesson.status !== 'scheduled' && lesson.status !== 'cancelled'

/** Primeira aula de uma cadeia de reposições; para uma aula normal, ela mesma. */
export function originalLessonId(lessons: readonly Lesson[], lesson: Lesson): string {
  const seen = new Set([lesson.id])
  let id = lesson.id
  for (let next = lesson.makeupForId; next && !seen.has(next); next = lessons.find((l) => l.id === next)?.makeupForId) {
    seen.add(next)
    id = next
  }
  return id
}

export function planCancellation(
  state: { lessons: Lesson[]; tasks: Task[]; students: readonly Student[] },
  id: string,
  input: CancellationInput,
  now: Date,
): CancellationResult {
  const { lessons, tasks, students } = state
  const target = lessons.find((l) => l.id === id)
  if (!target || target.agendaRemoval) return { ok: false, error: 'not_found' }
  if (target.status === 'cancelled') return { ok: false, error: 'already_cancelled' }
  const reason = input.reason.trim()
  if (!reason) return { ok: false, error: 'reason_required' }
  if (input.by !== 'student' && input.by !== 'teacher') return { ok: false, error: 'responsible_required' }
  if (isCancellationCorrection(target) && !input.confirmCorrection) return { ok: false, error: 'confirmation_required' }

  const cancelled: Lesson = { ...target, status: 'cancelled', resolution: 'pending', cancellation: { reason, by: input.by, cancelledAt: now, previousStatus: target.status } }
  // Plano e avaliação pendentes perdem a finalidade; o alerta de falta também, se a falta está sendo corrigida.
  // Concluídas ficam como histórico.
  const obsolete = new Set<Task['type']>(['prepare_plan', 'review_lesson'])
  if (target.status === 'student_absence') obsolete.add('absence_alert')
  let nextTasks = tasks.map((t): Task => (t.lessonId === id && t.status === 'pending' && obsolete.has(t.type) ? { ...t, status: 'cancelled' } : t))

  // Uma tarefa de resolução por cancelamento original, em qualquer estado: não recria nem reabre.
  const originalId = originalLessonId(lessons, target)
  let createdTask: Task | undefined
  if (!nextTasks.some((t) => t.type === 'resolve_cancellation' && t.lessonId === originalId)) {
    const original = lessons.find((l) => l.id === originalId) ?? target
    const name = students.find((s) => s.id === original.studentId)?.name ?? 'aluno'
    const when = format(toSP(original.start), "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })
    createdTask = {
      id: `resolve_cancellation:${originalId}`, type: 'resolve_cancellation', studentId: original.studentId, lessonId: originalId,
      title: taskTitles.resolve_cancellation, description: `A aula de ${name} de ${when} foi cancelada. Remarcar ou marcar como perdida.`,
      // Prazo da especificação (3.5): no momento do cancelamento.
      createdAt: now, dueAt: now, status: 'pending',
    }
    nextTasks = [...nextTasks, createdTask]
  }
  return { ok: true, lessons: lessons.map((l) => (l === target ? cancelled : l)), tasks: nextTasks, createdTask }
}
