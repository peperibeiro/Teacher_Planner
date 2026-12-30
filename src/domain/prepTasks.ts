// Preparação automática de aulas (5D). A pendência é a própria tarefa "Preparar plano" (id `prepare_plan:<aula>`):
// uma por ocorrência, nunca duplicada. Regras puras; a geração é determinística e idempotente.
import { addDaysKey, type DateKey } from './dateKey'
import { isPlanComplete, planOf } from './lessonPlan'
import { lessonTaskDescription, taskTitles } from './tasks'
import { dayKey } from './time'
import type { Lesson, LessonPlan, Task } from './types'

export const PREP_LEAD_DEFAULT = 3
export const PREP_LEAD_MAX = 60

export const isValidLeadDays = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= PREP_LEAD_MAX

/** Primeiro dia (São Paulo) em que a preparação aparece: N dias corridos antes do dia da aula. */
export const prepAvailableFrom = (start: Date, leadDays: number): DateKey => addDaysKey(dayKey(start), -leadDays)

export const isPrepAvailable = (start: Date, leadDays: number, now: Date): boolean => dayKey(now) >= prepAvailableFrom(start, leadDays)

export interface PrepState {
  tasks: readonly Task[]
  /** Somente aulas operacionais (sem as removidas da agenda). */
  lessons: readonly Lesson[]
  plans: readonly LessonPlan[]
  studentName: (id: string) => string
  leadDays: number
  now: Date
}

/** Cria o que falta e alinha o que mudou. Sem novidade, devolve a própria lista. */
export function syncPrepTasks({ tasks, lessons, plans, studentName, leadDays, now }: PrepState): { tasks: Task[]; openedIds: string[] } {
  const next = [...tasks]
  const indexByLesson = new Map<string, number>()
  next.forEach((t, i) => { if (t.type === 'prepare_plan' && t.lessonId) indexByLesson.set(t.lessonId, i) })
  const openedIds: string[] = []
  let changed = false

  for (const lesson of lessons) {
    if (lesson.status !== 'scheduled' || lesson.agendaRemoval) continue
    const index = indexByLesson.get(lesson.id)
    const upcoming = lesson.start.getTime() > now.getTime()
    if (index === undefined && !(upcoming && isPrepAvailable(lesson.start, leadDays, now))) continue
    const plan = planOf(plans, lesson.id)
    const planned = isPlanComplete(plan)
    const description = lessonTaskDescription('prepare_plan', studentName(lesson.studentId), lesson.start)

    if (index === undefined) {
      const task: Task = {
        id: `prepare_plan:${lesson.id}`, type: 'prepare_plan', studentId: lesson.studentId, lessonId: lesson.id,
        title: taskTitles.prepare_plan, description, createdAt: now, dueAt: lesson.start,
        ...(planned ? { status: 'done' as const, completedAt: plan!.updatedAt } : { status: 'pending' as const }),
      }
      indexByLesson.set(lesson.id, next.push(task) - 1)
      if (!planned) openedIds.push(task.id)
      changed = true
      continue
    }

    const old = next[index]!
    // Cancelada que volta a valer (aula restaurada) e pendente que já tem link.
    const revived = old.status === 'cancelled' && upcoming
    const completes = planned && (old.status === 'pending' || revived)
    const status = completes ? 'done' : revived ? 'pending' : old.status
    if (status === old.status && old.description === description && old.dueAt.getTime() === lesson.start.getTime()) continue
    next[index] = { ...old, status, description, dueAt: lesson.start, ...(completes ? { completedAt: plan!.updatedAt } : {}) }
    if (revived && status === 'pending') openedIds.push(old.id)
    changed = true
  }
  return { tasks: changed ? next : (tasks as Task[]), openedIds }
}
