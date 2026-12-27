// Cancelamento de aula: muda a situação, guarda motivo, responsável e situação anterior e ajusta as tarefas.
// Regras puras: devolve listas novas; recusado, nada muda. Cancelar uma reposição devolve a original a `pending` e
// reabre a tarefa dela (Etapa 4B; a resolução em si fica em `makeup.ts`).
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
  | { ok: true; lessons: Lesson[]; tasks: Task[]; createdTask?: Task; reopenedTaskId?: string }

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

/** Reposição que ainda vale para a original: qualquer uma não cancelada (agendada, concluída ou com falta). */
export const activeMakeup = (lessons: readonly Lesson[], originalId: string): Lesson | undefined =>
  lessons.find((l) => l.makeupForId !== undefined && l.status !== 'cancelled' && !l.agendaRemoval && originalLessonId(lessons, l) === originalId)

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

  const originalId = originalLessonId(lessons, target)
  // Reposição de uma cancelada: a resolução pertence à original, não à reposição.
  const root = originalId === target.id ? undefined : lessons.find((l) => l.id === originalId && l.status === 'cancelled')
  const cancelled: Lesson = { ...target, status: 'cancelled', cancellation: { reason, by: input.by, cancelledAt: now, previousStatus: target.status } }
  if (!root) cancelled.resolution = 'pending'
  let nextLessons = lessons.map((l) => (l === target ? cancelled : l))
  const reopens = root !== undefined && !activeMakeup(nextLessons, originalId)
  if (reopens) nextLessons = nextLessons.map((l): Lesson => (l === root ? { ...root, resolution: 'pending' } : l))
  // Plano e avaliação pendentes perdem a finalidade; o alerta de falta também, se a falta está sendo corrigida.
  // Concluídas ficam como histórico.
  const obsolete = new Set<Task['type']>(['prepare_plan', 'review_lesson'])
  if (target.status === 'student_absence') obsolete.add('absence_alert')
  let nextTasks = tasks.map((t): Task => (t.lessonId === id && t.status === 'pending' && obsolete.has(t.type) ? { ...t, status: 'cancelled' } : t))

  // Uma tarefa de resolução por cancelamento original: nunca se cria outra. Se a reposição caiu, a mesma é reaberta.
  const existing = nextTasks.find((t) => t.type === 'resolve_cancellation' && t.lessonId === originalId)
  let createdTask: Task | undefined
  let reopenedTaskId: string | undefined
  if (existing && reopens && existing.status !== 'pending') {
    reopenedTaskId = existing.id
    // Prazo: o momento em que voltou a precisar de resolução.
    const reopened: Task = { ...existing, status: 'pending', dueAt: now }
    delete reopened.completedAt
    nextTasks = nextTasks.map((t) => (t === existing ? reopened : t))
  } else if (!existing) {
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
  return { ok: true, lessons: nextLessons, tasks: nextTasks, createdTask, reopenedTaskId }
}
