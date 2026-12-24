import { activeIndexOf, type PlanContext } from '@/domain/studentPlan'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'

/** Relógio fixo dos testes: segunda-feira, 21/12/2026, 10:00 em São Paulo. */
export const NOW = spDate(2026, 11, 21, 10, 0)

export const draft = (over: Partial<StudentDraft> = {}): StudentDraft => ({
  name: 'Aluno Teste', level: 'Intermediate', objective: '', notes: '', colorKey: 'violet', priceCents: 8000, absencePolicy: 'unset',
  startDate: '2026-12-21', slots: [{ weekday: 1, startTime: '14:00', durationMinutes: 30 }], ...over,
})

export const ctxOf = (students: readonly Student[], lessons: readonly Lesson[], now: Date = NOW): PlanContext => ({ students, lessons, activeIndex: activeIndexOf(lessons), now })

export const lessonAt = (id: string, studentId: string, start: Date, over: Partial<Lesson> = {}): Lesson =>
  ({ id, studentId, start, durationMinutes: 30, kind: 'normal', status: 'scheduled', priceCents: 8000, ...over })
