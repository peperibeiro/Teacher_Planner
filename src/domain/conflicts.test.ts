import { describe, expect, it } from 'vitest'
import { lessonAt } from '@/test/helpers'
import { indexLessonsByDay } from './calendar'
import { describeConflict, detectConflicts, overlaps } from './conflicts'
import { spDate } from './time'

const at = (h: number, m = 0, d = 21) => spDate(2026, 11, d, h, m)
const idx = (ls: ReturnType<typeof lessonAt>[]) => indexLessonsByDay(ls.filter((l) => l.status !== 'cancelled'))

describe('conflitos de horário', () => {
  const a = lessonAt('a', 'A', at(14, 0), { durationMinutes: 30 })

  it('mesmo horário entre alunos diferentes', () => {
    const c = detectConflicts([lessonAt('n', 'B', at(14, 0), { durationMinutes: 30 })], idx([a]))
    expect(c).toHaveLength(1)
    expect(c[0]).toMatchObject({ sameStudent: false })
  })

  it('sobreposição parcial (14:00–14:30 × 14:00–15:00 e 14:15–14:45)', () => {
    expect(detectConflicts([lessonAt('n', 'B', at(14, 0), { durationMinutes: 60 })], idx([a]))).toHaveLength(1)
    expect(detectConflicts([lessonAt('n', 'B', at(14, 15), { durationMinutes: 30 })], idx([a]))).toHaveLength(1)
    expect(detectConflicts([lessonAt('n', 'B', at(13, 30), { durationMinutes: 60 })], idx([a]))).toHaveLength(1)
  })

  it('compara intervalos reais, não só o início', () => {
    const long = lessonAt('long', 'A', at(10, 0), { durationMinutes: 120 })
    expect(detectConflicts([lessonAt('n', 'B', at(11, 30), { durationMinutes: 30 })], idx([long]))).toHaveLength(1)
  })

  it('dois horários conflitantes do mesmo aluno', () => {
    const c = detectConflicts([lessonAt('x', 'A', at(9, 0), { durationMinutes: 60 }), lessonAt('y', 'A', at(9, 30), { durationMinutes: 30 })], idx([]))
    expect(c).toHaveLength(1)
    expect(c[0]!.sameStudent).toBe(true)
  })

  it('aulas encostadas ou em horários livres não conflitam', () => {
    expect(detectConflicts([lessonAt('n', 'B', at(14, 30), { durationMinutes: 30 })], idx([a]))).toEqual([])
    expect(detectConflicts([lessonAt('n', 'B', at(13, 30), { durationMinutes: 30 })], idx([a]))).toEqual([])
    expect(detectConflicts([lessonAt('n', 'B', at(14, 0, 22), { durationMinutes: 30 })], idx([a]))).toEqual([])
    expect(overlaps(a, lessonAt('n', 'B', at(14, 30)))).toBe(false)
  })

  it('aula cancelada não bloqueia o horário', () => {
    const cancelled = lessonAt('c', 'A', at(14, 0), { status: 'cancelled' })
    expect(detectConflicts([lessonAt('n', 'B', at(14, 0))], idx([cancelled]))).toEqual([])
    // mesmo que o índice inclua a cancelada, ela é ignorada
    expect(detectConflicts([lessonAt('n', 'B', at(14, 0))], indexLessonsByDay([cancelled]))).toEqual([])
  })

  it('aulas que serão removidas pela mesma operação não bloqueiam', () => {
    expect(detectConflicts([lessonAt('n', 'A', at(14, 0), { durationMinutes: 60 })], idx([a]), new Set(['a']))).toEqual([])
  })

  it('detecta conflito com aula que atravessa a meia-noite', () => {
    const late = lessonAt('late', 'A', at(23, 30), { durationMinutes: 60 })
    expect(detectConflicts([lessonAt('n', 'B', at(0, 15, 22), { durationMinutes: 30 })], idx([late]))).toHaveLength(1)
  })

  it('descreve aluno, data, horário e duração dos dois lados', () => {
    const [c] = detectConflicts([lessonAt('n', 'B', at(14, 0), { durationMinutes: 60 })], idx([a]))
    const t = describeConflict(c!, (id) => (id === 'A' ? 'Maria' : 'Pedro'))
    expect(t).toMatchObject({ candidate: { name: 'Pedro', range: '14:00–15:00', minutes: 60 }, other: { name: 'Maria', range: '14:00–14:30', minutes: 30 }, sameStudent: false })
    expect(t.date).toContain('21')
  })
})
