import { addDaysKey } from './dateKey'
import { dayKey } from './time'
import type { Task, TaskType } from './types'

export const SOON_DAYS = 7
export type TaskTiming = 'overdue' | 'soon'

const automaticCategory: Record<Exclude<TaskType, 'manual'>, string> = {
  prepare_plan: 'Preparação de aulas', review_lesson: 'Avaliação de aulas',
  resolve_cancellation: 'Cancelamentos', absence_alert: 'Faltas',
}

export const categoryOf = (t: Task): string => (t.type === 'manual' ? t.category ?? 'Geral' : automaticCategory[t.type])

/** Atrasada ou próxima (vence em até 7 dias). Condição calculada, só de tarefa pendente. */
export function taskTiming(t: Task, now: Date): TaskTiming | null {
  if (t.status !== 'pending') return null
  if (t.dueAt.getTime() < now.getTime()) return 'overdue'
  return dayKey(t.dueAt) <= addDaysKey(dayKey(now), SOON_DAYS) ? 'soon' : null
}

export type TaskOrder = 'priority' | 'date' | 'deadline'
export interface TaskFilter { category: string; studentId: string; order: TaskOrder }

const dateOf = (t: Task) => t.date ?? dayKey(t.dueAt)
/** Tarefa manual sem prazo vai para o fim da ordenação por prazo. */
const deadlineOf = (t: Task) => (t.type === 'manual' && !t.deadline ? Infinity : t.dueAt.getTime())

/** Filtra e, fora da ordem por prioridade, ordena. Não altera a lista recebida. */
export function filterTasks(tasks: readonly Task[], { category, studentId, order }: TaskFilter): Task[] {
  const list = tasks.filter((t) => (!category || categoryOf(t) === category) && (!studentId || t.studentId === studentId))
  if (order === 'date') list.sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || a.dueAt.getTime() - b.dueAt.getTime())
  if (order === 'deadline') list.sort((a, b) => (deadlineOf(a) === deadlineOf(b) ? 0 : deadlineOf(a) < deadlineOf(b) ? -1 : 1))
  return list
}
