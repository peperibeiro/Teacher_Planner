import { dayKey } from './calendar'
import { pendingPrice, priceOn } from './price'
import { toSP } from './time'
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

/** Resumo financeiro individual: tudo aqui é ESTIMATIVA (nada foi recebido ou cobrado). */
export function studentFinance(student: Student, lessons: readonly Lesson[], now: Date) {
  const nowSp = toSP(now)
  const future = lessons.filter((l) => l.studentId === student.id && l.kind === 'normal' && l.status === 'scheduled' && l.start.getTime() > now.getTime())
  const month = future.filter((l) => { const d = toSP(l.start); return d.getFullYear() === nowSp.getFullYear() && d.getMonth() === nowSp.getMonth() })
  // A lista pode chegar em qualquer ordem.
  const first = future.reduce<Lesson | undefined>((min, l) => (!min || l.start.getTime() < min.start.getTime() ? l : min), undefined)
  const today = dayKey(now)
  const total = (list: readonly Lesson[]) => list.reduce((sum, l) => sum + l.priceCents, 0)
  return {
    priceCents: priceOn(student, today),
    nextPrice: pendingPrice(student, today),
    futureLessons: future.length,
    futureEstimateCents: total(future),
    monthLessons: month.length,
    monthEstimateCents: total(month),
    firstFuture: first ? dayKey(first.start) : undefined,
  }
}
