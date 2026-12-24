import { describe, expect, it } from 'vitest'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { lessonStats, studentFinance } from './studentStats'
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

describe('studentFinance', () => {
  const finance = (lessons: Lesson[], over: Partial<Student> = {}, now: Date = NOW) => studentFinance(student(over), lessons, now)

  it('sem aulas devolve zeros e nenhuma primeira data', () => {
    expect(finance([])).toEqual({ priceCents: 8000, futureLessons: 0, futureEstimateCents: 0, monthLessons: 0, monthEstimateCents: 0, firstFuture: undefined, nextPrice: undefined })
  })

  it('considera só aulas futuras, normais e agendadas do próprio aluno', () => {
    const excluded = [
      lesson('passada', 2026, 12, 14),
      lessonAt('agora', 'ana', NOW),
      ...STATUSES.filter((s) => s !== 'scheduled').map((status, i) => lesson(status, 2026, 12, 22, 8 + i, { status })),
      lesson('reposicao', 2026, 12, 23, 14, { kind: 'makeup' }),
      lessonAt('outro', 'bia', spDate(2026, 11, 22, 16, 0)),
    ]
    expect(finance(excluded)).toMatchObject({ futureLessons: 0, futureEstimateCents: 0, monthLessons: 0, firstFuture: undefined })
    expect(finance([...excluded, lesson('vale', 2026, 12, 28)])).toMatchObject({ futureLessons: 1, monthLessons: 1, firstFuture: '2026-12-28' })
  })

  it('inclui a aula que começa um instante depois de agora', () => {
    expect(finance([lessonAt('x', 'ana', new Date(NOW.getTime() + 1))]).futureLessons).toBe(1)
  })

  it('separa o mês atual do total futuro e calcula em centavos inteiros', () => {
    const list = [lesson('1', 2026, 12, 21), lesson('2', 2026, 12, 28), lesson('3', 2027, 1, 4), lesson('4', 2027, 12, 6)].map((l) => ({ ...l, priceCents: 1999 }))
    expect(finance(list, { priceCents: 1999 })).toEqual({
      priceCents: 1999, futureLessons: 4, futureEstimateCents: 7996, monthLessons: 2, monthEstimateCents: 3998, firstFuture: '2026-12-21',
    })
  })

  it('usa o mês e o ano de São Paulo na virada do ano', () => {
    const now = spDate(2026, 11, 31, 22, 0) // em UTC já é 01/01/2027
    const list = [lesson('dez', 2026, 12, 31, 23), lesson('jan', 2027, 1, 1, 0)]
    expect(finance(list, {}, now)).toMatchObject({ futureLessons: 2, monthLessons: 1, firstFuture: '2026-12-31' })
  })

  it('aceita datas comuns (UTC) e as interpreta em São Paulo', () => {
    const now = new Date('2027-01-01T01:00:00Z') // 31/12 às 22:00 em São Paulo
    const list = [lessonAt('x', 'ana', new Date('2027-01-01T02:00:00Z'))]
    expect(finance(list, {}, now)).toMatchObject({ monthLessons: 1, firstFuture: '2026-12-31' })
  })

  it('firstFuture é a data mais próxima, mesmo com a lista fora de ordem', () => {
    const list = [lesson('depois', 2027, 1, 4), lesson('antes', 2026, 12, 28)]
    expect(finance(list).firstFuture).toBe('2026-12-28')
  })

  it('valor zero mantém a contagem e zera as estimativas', () => {
    expect(finance([{ ...lesson('1', 2026, 12, 28), priceCents: 0 }], { priceCents: 0 })).toMatchObject({
      priceCents: 0, futureLessons: 1, futureEstimateCents: 0, monthLessons: 1, monthEstimateCents: 0, firstFuture: '2026-12-28',
    })
  })
})
