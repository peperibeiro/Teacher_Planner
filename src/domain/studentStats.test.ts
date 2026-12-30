import { describe, expect, it } from 'vitest'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { lessonStats, studentPrice } from './studentStats'
import { spDate } from './time'
import type { Lesson, LessonStatus, Student } from './types'

const STATUSES: LessonStatus[] = ['completed', 'cancelled', 'student_absence', 'teacher_absence', 'scheduled']
const EMPTY = { completed: 0, cancelled: 0, studentAbsences: 0, teacherAbsences: 0, makeups: 0, scheduled: 0 }

const student = (over: Partial<Student> = {}): Student => ({
  ...draft(), id: 'ana', status: 'active', pauses: [], schedule: { startDate: '2026-12-21', slots: [] }, ...over,
})
/** Aula da Ana em um horário de São Paulo (mês de 1 a 12). `NOW` = 21/12/2026 10:00. */
const lesson = (id: string, y: number, m: number, d: number, h = 14, over: Partial<Lesson> = {}) => lessonAt(id, 'ana', spDate(y, m - 1, d, h, 0), over)

describe('lessonStats', () => {
  it('lista vazia zera todas as contagens', () => expect(lessonStats([])).toEqual(EMPTY))

  it.each([
    ['completed', 'completed'], ['cancelled', 'cancelled'], ['student_absence', 'studentAbsences'],
    ['teacher_absence', 'teacherAbsences'], ['scheduled', 'scheduled'],
  ] as const)('conta %s apenas em %s', (status, key) => {
    expect(lessonStats([lesson('1', 2026, 12, 14, 14, { status })])).toEqual({ ...EMPTY, [key]: 1 })
  })

  it('conta a reposição em qualquer estado, além da contagem do próprio estado', () => {
    const list = STATUSES.map((status, i) => lesson(String(i), 2026, 12, 14, 8 + i, { kind: 'makeup', status }))
    expect(lessonStats(list)).toEqual({ completed: 1, cancelled: 1, studentAbsences: 1, teacherAbsences: 1, scheduled: 1, makeups: 5 })
  })

  it('soma combinações de tipos e estados de qualquer data, sem alterar a lista', () => {
    const list = [
      lesson('a', 2025, 1, 6, 14, { status: 'completed' }),
      lesson('b', 2026, 12, 14, 14, { status: 'completed' }),
      lesson('c', 2026, 12, 15, 14, { status: 'cancelled' }),
      lesson('d', 2026, 12, 16, 14, { status: 'completed', kind: 'makeup' }),
      lesson('e', 2027, 1, 4),
    ]
    const before = [...list]
    expect(lessonStats(list)).toEqual({ ...EMPTY, completed: 3, cancelled: 1, scheduled: 1, makeups: 1 })
    expect(list).toEqual(before)
  })
})

describe('studentPrice', () => {
  it('devolve o valor vigente e nenhuma mudança pendente', () => {
    expect(studentPrice(student({}), NOW)).toEqual({ priceCents: 8000, nextPrice: undefined })
  })
})
