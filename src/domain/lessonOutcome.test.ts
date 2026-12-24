import { describe, expect, it } from 'vitest'
import { lessonAt } from '@/test/helpers'
import { applyOutcome, availableOutcomes, hasEnded, isCorrection, LESSON_OUTCOMES } from './lessonOutcome'
import { spDate } from './time'

// Aula das 09:00 às 10:00 de 21/12/2026 em São Paulo.
const lesson = lessonAt('a', 'maria', spDate(2026, 11, 21, 9, 0), { durationMinutes: 60, priceCents: 7500, ruleId: 'slot-1' })
const END = spDate(2026, 11, 21, 10, 0)

describe('disponibilidade', () => {
  it('só a partir do término', () => {
    expect(hasEnded(lesson, spDate(2026, 11, 21, 9, 59))).toBe(false)
    expect(availableOutcomes(lesson, spDate(2026, 11, 21, 8, 0))).toEqual([])
    expect(availableOutcomes(lesson, spDate(2026, 11, 21, 9, 59))).toEqual([])
    expect(availableOutcomes(lesson, END)).toEqual([...LESSON_OUTCOMES])
  })

  it('aula que cruza a meia-noite só termina no dia seguinte', () => {
    const late = lessonAt('n', 'maria', spDate(2026, 11, 20, 23, 30), { durationMinutes: 60 })
    expect(hasEnded(late, spDate(2026, 11, 21, 0, 0))).toBe(false)
    expect(hasEnded(late, spDate(2026, 11, 21, 0, 30))).toBe(true)
  })

  it('cancelada não pode ser alterada', () => {
    expect(availableOutcomes({ ...lesson, status: 'cancelled' }, END)).toEqual([])
  })
})

describe('applyOutcome', () => {
  it('troca só o estado da ocorrência, sem mutar a lista', () => {
    const other = { ...lesson, id: 'b', start: spDate(2026, 11, 14, 9, 0) }
    const list = [other, lesson]
    for (const outcome of LESSON_OUTCOMES) {
      const next = applyOutcome(list, 'a', outcome, END)
      expect(next).not.toBe(list)
      expect(next[0]).toBe(other)
      expect(next[1]).toEqual({ ...lesson, status: outcome })
    }
    expect(lesson.status).toBe('scheduled')
  })

  it('corrige entre os três resultados', () => {
    for (const from of LESSON_OUTCOMES) {
      const current = { ...lesson, status: from }
      expect(isCorrection(current)).toBe(true)
      for (const to of availableOutcomes(current, END)) expect(applyOutcome([current], 'a', to, END)[0]!.status).toBe(to)
    }
    expect(isCorrection(lesson)).toBe(false)
  })

  it('operação não permitida devolve a mesma lista', () => {
    const list = [lesson]
    expect(applyOutcome(list, 'a', 'completed', spDate(2026, 11, 21, 9, 30))).toBe(list)
    expect(applyOutcome(list, 'x', 'completed', END)).toBe(list)
    const done = [{ ...lesson, status: 'completed' as const }]
    expect(applyOutcome(done, 'a', 'completed', END)).toBe(done)
  })
})
