import { isSameDay } from './calendar'
import { toSP } from './time'
import { isUrgent } from './tasks'
import type { Lesson, Student, Task } from './types'

export interface HomeSummary {
  lessonsToday: number
  pendingTasks: number
  urgentTasks: number
  /** Previsto do mês, simulado: aulas normais do mês × valor por aula. Reposição não conta. */
  forecast: number
  forecastLessons: number
}

export function summarize(input: { lessons: Lesson[]; tasks: Task[]; students: Student[]; now: Date }): HomeSummary {
  const { lessons, tasks, students, now } = input
  const price = new Map(students.map((s) => [s.id, s.priceCents]))
  const nowSp = toSP(now)
  const inMonth = lessons.filter((l) => {
    const d = toSP(l.start)
    return l.kind === 'normal' && d.getFullYear() === nowSp.getFullYear() && d.getMonth() === nowSp.getMonth()
  })
  const pending = tasks.filter((t) => t.status === 'pending')
  return {
    lessonsToday: lessons.filter((l) => isSameDay(l.start, now) && l.status !== 'cancelled').length,
    pendingTasks: pending.length,
    urgentTasks: pending.filter((t) => isUrgent(t, now)).length,
    forecast: inMonth.reduce((sum, l) => sum + (price.get(l.studentId) ?? 0), 0) / 100,
    forecastLessons: inMonth.length,
  }
}
