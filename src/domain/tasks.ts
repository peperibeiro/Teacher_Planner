import type { Task, TaskType } from './types'

export const taskTitles: Record<TaskType, string> = {
  prepare_plan: 'Preparar plano de aula',
  review_lesson: 'Avaliar aula',
  resolve_cancellation: 'Resolver cancelamento',
  absence_alert: 'Verificar faltas',
}

/** "Resolver cancelamento" só se conclui registrando reposição ou aula perdida (Etapa 4B). */
export const canCompleteManually = (task: Pick<Task, 'type'>): boolean => task.type !== 'resolve_cancellation'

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
