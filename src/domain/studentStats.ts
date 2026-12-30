import { dayKey } from './calendar'
import { pendingPrice, isHourly, periodOn } from './price'
import type { Lesson, Student } from './types'

/** Contagens do histórico de aulas do aluno (dados existentes, sem avaliação pedagógica). */
export function lessonStats(lessons: readonly Lesson[]) {
  const c = { completed: 0, cancelled: 0, studentAbsences: 0, teacherAbsences: 0, makeups: 0, scheduled: 0 }
  for (const l of lessons) {
    if (l.status === 'completed') c.completed++
    else if (l.status === 'cancelled') c.cancelled++
    else if (l.status === 'student_absence') c.studentAbsences++
    else if (l.status === 'teacher_absence') c.teacherAbsences++
    else if (l.status === 'scheduled') c.scheduled++
    if (l.kind === 'makeup') c.makeups++
  }
  return c
}

/** Valor por aula vigente e a próxima mudança. Totais e previsão vêm de `domain/finance.ts`. */
export function studentPrice(student: Student, now: Date) {
  const today = dayKey(now)
  const period = periodOn(student, today)
  return { priceCents: period.priceCents, hourly: isHourly(period.model) || undefined, nextPrice: pendingPrice(student, today) }
}
