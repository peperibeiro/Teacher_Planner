import { isSameDay } from './calendar'
import { isUrgent } from './tasks'
import type { Lesson, Task } from './types'

export interface HomeSummary {
  lessonsToday: number
  pendingTasks: number
  urgentTasks: number
}

export function summarize(input: { lessons: Lesson[]; tasks: Task[]; now: Date }): HomeSummary {
  const { lessons, tasks, now } = input
  const pending = tasks.filter((t) => t.status === 'pending')
  return {
    lessonsToday: lessons.filter((l) => isSameDay(l.start, now) && l.status !== 'cancelled').length,
    pendingTasks: pending.length,
    urgentTasks: pending.filter((t) => isUrgent(t, now)).length,
  }
}
