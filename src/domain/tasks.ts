import { addMinutes, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { lessonEnd } from './calendar'
import { toSP } from './time'
import type { Lesson, Task, TaskType } from './types'

export const taskTitles: Record<TaskType, string> = {
  prepare_plan: 'Preparar plano de aula',
  review_lesson: 'Avaliar aula',
  resolve_cancellation: 'Resolver cancelamento',
  absence_alert: 'Verificar faltas',
  manual: 'Tarefa',
}

/**
 * "Resolver cancelamento" só se conclui registrando reposição ou aula perdida (`domain/makeup.ts`); "Avaliar aula",
 * salvando a avaliação (`domain/evaluation.ts`).
 */
export const canCompleteManually = (task: Pick<Task, 'type'>): boolean => task.type !== 'resolve_cancellation' && task.type !== 'review_lesson'

/** Uma tarefa pendente é urgente quando o prazo está vencido ou vence nesta janela (proposta [P]). */
export const URGENCY_WINDOW_HOURS = 24

export type TaskTag = 'normal' | 'urgent' | 'done' | 'cancelled'

export function isUrgent(task: Task, now: Date): boolean {
  return task.status === 'pending' && task.dueAt.getTime() - now.getTime() <= URGENCY_WINDOW_HOURS * 3_600_000
}

/** Etiqueta visual: uma tarefa pendente pode ser "normal" ou "urgente". */
export function taskTag(task: Task, now: Date): TaskTag {
  if (task.status === 'done') return 'done'
  if (task.status === 'cancelled') return 'cancelled'
  return isUrgent(task, now) ? 'urgent' : 'normal'
}

/** Urgentes primeiro; dentro de cada grupo, prazo mais próximo primeiro. */
export function sortPending(tasks: Task[], now: Date): Task[] {
  return tasks
    .filter((t) => t.status === 'pending')
    .sort((a, b) => Number(isUrgent(b, now)) - Number(isUrgent(a, now)) || a.dueAt.getTime() - b.dueAt.getTime())
}

/** Conclui sem alterar a lista original e sem duplicar tarefas. Só afeta tarefas pendentes. */
export function completeTask(tasks: Task[], id: string, at: Date): Task[] {
  return tasks.map((t) => (t.id === id && t.status === 'pending' && canCompleteManually(t) ? { ...t, status: 'done', completedAt: at } : t))
}

type DatedTaskType = Exclude<TaskType, 'resolve_cancellation' | 'manual'>

/** Texto das tarefas que citam a data da aula. */
export function lessonTaskDescription(type: DatedTaskType, studentName: string, start: Date): string {
  const when = format(toSP(start), "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })
  if (type === 'prepare_plan') return `Planejar a aula de ${studentName} de ${when}.`
  if (type === 'review_lesson') return `Registrar a avaliação da aula de ${studentName} de ${when}.`
  return `${studentName} faltou em ${when}. Verifique se a falta precisa ser comunicada à plataforma externa.`
}

/** Prazos que dependem da data da aula (especificação 3.5): plano = horário da aula; avaliação = fim + 30 min. */
export function lessonTaskDueAt(type: TaskType, lesson: Pick<Lesson, 'start' | 'durationMinutes'>): Date | undefined {
  if (type === 'prepare_plan') return toSP(lesson.start)
  if (type === 'review_lesson') return addMinutes(lessonEnd(lesson), 30)
  return undefined
}

/**
 * Ajusta as tarefas ao resultado de uma aula (concluída ou falta). Idempotente: usa um id por tipo e aula.
 * "Verificar faltas" só fica pendente enquanto há falta do aluno; "Avaliar aula" só para aula ministrada.
 * "Resolver cancelamento" nunca é tocada aqui.
 */
export function syncOutcomeTasks(tasks: readonly Task[], lesson: Lesson, studentName: string, now: Date): { tasks: Task[]; created: Task[]; reopenedIds: string[] } {
  const reopenedIds: string[] = []
  const given = lesson.status === 'completed'
  const next = tasks.map((t): Task => {
    if (t.lessonId !== lesson.id || (t.type !== 'absence_alert' && t.type !== 'review_lesson')) return t
    const needed = t.type === 'absence_alert' ? lesson.status === 'student_absence' : given
    if (!needed) return t.status === 'pending' ? { ...t, status: 'cancelled' } : t
    if (t.status !== 'cancelled') return t
    reopenedIds.push(t.id)
    return { ...t, status: 'pending' }
  })
  const created: Task[] = []
  if (given && !next.some((t) => t.type === 'review_lesson' && t.lessonId === lesson.id)) {
    created.push({
      id: `review_lesson:${lesson.id}`, type: 'review_lesson', studentId: lesson.studentId, lessonId: lesson.id, title: taskTitles.review_lesson,
      description: lessonTaskDescription('review_lesson', studentName, lesson.start), createdAt: now, dueAt: lessonTaskDueAt('review_lesson', lesson)!, status: 'pending',
    })
  }
  const changed = created.length > 0 || next.some((t, i) => t !== tasks[i])
  return { tasks: changed ? [...next, ...created] : (tasks as Task[]), created, reopenedIds }
}
