import { describe, expect, it } from 'vitest'
import { spDate } from './time'
import { clock, lessonEnd, lessonsOnDay, monthGrid, placement, slotLabel, weekDays } from './calendar'
import type { Lesson } from './types'

const lesson = (id: string, start: Date, durationMinutes: number): Lesson => ({
  id, studentId: 's1', start, durationMinutes, kind: 'normal', status: 'scheduled', priceCents: 8000,
})

describe('calendário', () => {
  it('a semana começa na segunda e tem sete dias', () => {
    const days = weekDays(spDate(2026, 11, 17)) // quinta-feira
    expect(days).toHaveLength(7)
    expect(days[0]!.getDate()).toBe(14)
    expect(days[0]!.getDay()).toBe(1)
    expect(days[6]!.getDate()).toBe(20)
  })

  it('monta o mês em semanas completas de segunda a domingo', () => {
    const weeks = monthGrid(spDate(2026, 11, 1)) // dezembro de 2026
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[0]![0]!.getDay()).toBe(1)
    expect(weeks.flat().some((d) => d.getMonth() === 11 && d.getDate() === 31)).toBe(true)
    expect(weeks[0]![1]!.getDate()).toBe(1) // 1º de dezembro de 2026 é terça-feira
  })

  it('calcula o horário final pela duração cadastrada', () => {
    const start = spDate(2026, 11, 17, 9, 0)
    expect(clock(lessonEnd({ start, durationMinutes: 30 }))).toBe('09:30')
    expect(clock(lessonEnd({ start, durationMinutes: 60 }))).toBe('10:00')
    expect(clock(lessonEnd({ start, durationMinutes: 90 }))).toBe('10:30')
    expect(clock(lessonEnd({ start, durationMinutes: 45 }))).toBe('09:45')
  })

  it('traduz a duração em intervalos de 30 minutos', () => {
    const at = (h: number, m: number) => spDate(2026, 11, 17, h, m)
    expect(placement({ start: at(7, 0), durationMinutes: 30 })).toEqual({ startSlot: 14, spanSlots: 1 })
    expect(placement({ start: at(9, 0), durationMinutes: 60 })).toEqual({ startSlot: 18, spanSlots: 2 })
    expect(placement({ start: at(14, 30), durationMinutes: 90 })).toEqual({ startSlot: 29, spanSlots: 3 })
    expect(placement({ start: at(9, 0), durationMinutes: 45 }).spanSlots).toBe(1.5)
  })

  it('limita o bloco ao fim do dia', () => {
    expect(placement({ start: spDate(2026, 11, 17, 23, 30), durationMinutes: 60 })).toEqual({ startSlot: 47, spanSlots: 1 })
  })

  it('rotula os 48 intervalos de 00:00 a 23:30', () => {
    expect(slotLabel(0)).toBe('00:00')
    expect(slotLabel(1)).toBe('00:30')
    expect(slotLabel(14)).toBe('07:00')
    expect(slotLabel(47)).toBe('23:30')
  })

  it('filtra as aulas do dia em ordem de horário', () => {
    const lessons = [
      lesson('b', spDate(2026, 11, 17, 14, 30), 30),
      lesson('a', spDate(2026, 11, 17, 9, 0), 60),
      lesson('c', spDate(2026, 11, 18, 9, 0), 60),
    ]
    expect(lessonsOnDay(lessons, spDate(2026, 11, 17)).map((l) => l.id)).toEqual(['a', 'b'])
  })
})
