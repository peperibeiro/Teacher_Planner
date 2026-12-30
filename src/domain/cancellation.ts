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
  | { ok: true; lessons: Lesson[]; tasks: Task[]; createdTasks: Task[]; reopenedTaskIds: string[] }

export const isCancellationCorrection = (lesson: Pick<Lesson, 'status'>): boolean => lesson.status !== 'scheduled' && lesson.status !== 'cancelled'

/** Aulas originais de uma reposição; registros antigos só têm `makeupForId`. */
export const originIds = (l: Pick<Lesson, 'makeupForId' | 'makeupForIds'>): string[] =>
  l.makeupForIds?.length ? l.makeupForIds : l.makeupForId ? [l.makeupForId] : []

/** Aulas originais de um id, atravessando reposições usadas como origem, sem repetição. Id desconhecido fica como está. */
export function rootIds(id: string, byId: ReadonlyMap<string, Lesson>, seen = new Set<string>()): string[] {
  if (seen.has(id)) return []
  seen.add(id)
  const lesson = byId.get(id)
  const parents = lesson?.kind === 'makeup' ? originIds(lesson) : []
  return parents.length ? parents.flatMap((p) => rootIds(p, byId, seen)) : [id]
}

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
export const activeMakeup = (lessons: readonly Lesson[], originalId: string): Lesson | undefined => {
  const byId = new Map(lessons.map((l) => [l.id, l]))
  return lessons.find((l) => l.status !== 'cancelled' && !l.agendaRemoval && originIds(l).some((id) => rootIds(id, byId).includes(originalId)))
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

  // Reposição: a resolução pertence a cada aula original, não à reposição.
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const linked = [...new Set(originIds(target).flatMap((o) => rootIds(o, byId)))]
  const originals = linked.length ? linked : [target.id]
  const cancelled: Lesson = { ...target, status: 'cancelled', cancellation: { reason, by: input.by, cancelledAt: now, previousStatus: target.status } }
  if (!originals.some((o) => o !== target.id && lessons.some((l) => l.id === o && l.status === 'cancelled'))) cancelled.resolution = 'pending'
  let nextLessons = lessons.map((l) => (l === target ? cancelled : l))
  // Plano, avaliação e alerta de falta pendentes perdem a finalidade. Concluídas ficam como histórico.
  const obsolete = new Set<Task['type']>(['prepare_plan', 'review_lesson', 'absence_alert'])
  let nextTasks = tasks.map((t): Task => (t.lessonId === id && t.status === 'pending' && obsolete.has(t.type) ? { ...t, status: 'cancelled' } : t))

  const createdTasks: Task[] = []
  const reopenedTaskIds: string[] = []
  for (const originalId of originals) {
    const root = originalId === target.id ? undefined : lessons.find((l) => l.id === originalId && l.status === 'cancelled')
    const reopens = root !== undefined && !activeMakeup(nextLessons, originalId)
    if (reopens) nextLessons = nextLessons.map((l): Lesson => (l === root ? { ...root, resolution: 'pending' } : l))
    // Uma tarefa de resolução por cancelamento original: nunca se cria outra. Se a reposição caiu, a mesma é reaberta.
    const existing = nextTasks.find((t) => t.type === 'resolve_cancellation' && t.lessonId === originalId)
    if (existing && reopens && existing.status !== 'pending') {
      reopenedTaskIds.push(existing.id)
      // Prazo: o momento em que voltou a precisar de resolução.
      const reopened: Task = { ...existing, status: 'pending', dueAt: now }
      delete reopened.completedAt
      nextTasks = nextTasks.map((t) => (t === existing ? reopened : t))
    } else if (!existing) {
      const original = lessons.find((l) => l.id === originalId) ?? target
      const name = students.find((s) => s.id === original.studentId)?.name ?? 'aluno'
      const when = format(toSP(original.start), "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })
      const task: Task = {
        id: `resolve_cancellation:${originalId}`, type: 'resolve_cancellation', studentId: original.studentId, lessonId: originalId,
        title: taskTitles.resolve_cancellation, description: `A aula de ${name} de ${when} foi cancelada. Remarcar ou marcar como perdida.`,
        // Prazo da especificação (3.5): no momento do cancelamento.
        createdAt: now, dueAt: now, status: 'pending',
      }
      createdTasks.push(task)
      nextTasks = [...nextTasks, task]
    }
  }
  return { ok: true, lessons: nextLessons, tasks: nextTasks, createdTasks, reopenedTaskIds }
}
