import { describe, expect, it } from 'vitest'
import { attendance, distribution, invalidRange, monthlyDistribution, periodEvaluations, periodRange } from './analysis'
import { evaluationHistory } from './evaluation'
import { spDate } from './time'
import type { LessonEvaluation } from './types'
import { lessonAt, NOW } from '@/test/helpers'

const at = (month: number, day: number, hour = 9) => spDate(2026, month, day, hour, 0)
const evaluation = (lessonId: string, over: Partial<LessonEvaluation> = {}): LessonEvaluation => ({
  id: `evaluation:${lessonId}`, lessonId, studentId: 'a', participation: 'good', comprehension: 'good', reading: 'average',
  writing: 'average', pronunciation: 'insufficient', engagement: 'good', content: 'complete', evolved: true, createdAt: NOW, updatedAt: NOW, ...over,
})

describe('período', () => {
  it('inclui os extremos, no calendário de São Paulo', () => {
    expect(periodRange('30d', '2026-12-21')).toEqual({ from: '2026-11-22', to: '2026-12-21' })
    expect(periodRange('all', '2026-12-21')).toEqual({})
    expect(periodRange('custom', '2026-12-21', { from: '2026-12-01', to: '' })).toEqual({ from: '2026-12-01', to: undefined })
    expect(invalidRange({ from: '2026-12-02', to: '2026-12-01' })).toBe(true)
    const late = [lessonAt('n', 'a', at(10, 30, 23), { status: 'completed' })]
    expect(attendance(late, { from: '2026-11-30', to: '2026-11-30' }).delivered).toBe(1)
    expect(attendance(late, { from: '2026-12-01' }).delivered).toBe(0)
  })
})

describe('frequência', () => {
  const lessons = [
    lessonAt('1', 'a', at(11, 1), { status: 'completed' }),
    lessonAt('2', 'a', at(11, 2), { status: 'completed' }),
    lessonAt('3', 'a', at(11, 3), { status: 'student_absence' }),
    lessonAt('4', 'a', at(11, 4), { status: 'teacher_absence' }),
    lessonAt('5', 'a', at(11, 5), { status: 'cancelled' }),
    lessonAt('6', 'a', at(11, 7), { status: 'completed', kind: 'makeup', makeupForId: '5', priceCents: 0 }),
    lessonAt('7', 'a', at(11, 28), { kind: 'makeup' }),
  ]

  it('reposição concluída conta uma vez; cancelamento e ausência da professora ficam fora do denominador', () => {
    expect(attendance(lessons)).toEqual({
      delivered: 3, studentAbsences: 1, teacherAbsences: 1, cancellations: 1, makeupsDone: 1, makeupsScheduled: 1,
      expected: 4, attendancePct: 75, absencePct: 25,
    })
  })

  it('sem denominador não há percentual; aula removida da agenda não conta', () => {
    expect(attendance([lessons[3]!, lessons[4]!]).attendancePct).toBeNull()
    expect(attendance([{ ...lessons[0]!, agendaRemoval: { removedAt: NOW, previousStatus: 'scheduled', taskIds: [] } }]).delivered).toBe(0)
  })
})

describe('métricas pedagógicas', () => {
  const lessons = [
    lessonAt('out', 'a', at(9, 5), { status: 'completed' }),
    lessonAt('nov', 'a', at(10, 5), { status: 'completed' }),
    lessonAt('dez', 'a', at(11, 5), { status: 'completed' }),
    lessonAt('sem', 'a', at(11, 6), { status: 'completed' }),
    lessonAt('corrigida', 'a', at(11, 7), { status: 'student_absence' }),
  ]
  const evaluations = [evaluation('dez', { participation: 'average' }), evaluation('out', { participation: 'insufficient' }), evaluation('nov'), evaluation('corrigida')]
  const history = evaluationHistory(lessons, evaluations, 'a')

  it('conta só avaliações de aulas ministradas e não trata ausência de avaliação como nota', () => {
    const p = periodEvaluations(history, lessons)
    expect(p.considered.map((r) => r.lesson.id)).toEqual(['out', 'nov', 'dez'])
    expect(p.setAside.map((r) => r.lesson.id)).toEqual(['corrigida'])
    expect(p.unevaluated).toBe(1)
    expect(distribution(p.considered, 'participation')).toEqual({ good: 1, average: 1, insufficient: 1, total: 3 })
    expect(distribution([], 'reading')).toEqual({ good: 0, average: 0, insufficient: 0, total: 0 })
  })

  it('filtra por período e agrupa por mês em ordem', () => {
    const p = periodEvaluations(history, lessons, { from: '2026-11-01', to: '2026-12-05' })
    expect(p.considered.map((r) => r.lesson.id)).toEqual(['nov', 'dez'])
    expect(p.unevaluated).toBe(0)
    expect(monthlyDistribution(p.considered, 'participation').map((m) => [m.month, m.good, m.average, m.total]))
      .toEqual([['2026-11', 1, 0, 1], ['2026-12', 0, 1, 1]])
  })
})
