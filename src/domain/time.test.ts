import { describe, expect, it } from 'vitest'
import { clock, lessonEnd, lessonsOnDay, monthGrid, placement, startOfDay, weekDays } from './calendar'
import { nowSP, spDate, TIME_ZONE, toSP } from './time'
import type { Lesson } from './types'

const lesson = (iso: string, durationMinutes: number): Lesson => ({
  id: iso, studentId: 's', start: new Date(iso), durationMinutes, kind: 'normal', status: 'scheduled', priceCents: 8000,
})

describe('fuso America/Sao_Paulo', () => {
  it('usa o fuso do produto, não o do navegador', () => {
    expect(TIME_ZONE).toBe('America/Sao_Paulo')
    expect(toSP(new Date('2026-12-21T12:00:00Z')).getHours()).toBe(9) // UTC−3
    expect(nowSP()).toBeInstanceOf(Date)
  })

  it('converte o instante para o relógio de São Paulo ao exibir horários', () => {
    expect(clock(new Date('2026-12-21T12:30:00Z'))).toBe('09:30')
    expect(clock(new Date('2026-12-21T02:30:00Z'))).toBe('23:30') // ainda é 20/12 em São Paulo
  })

  it('o limite entre dias é a meia-noite de São Paulo', () => {
    const late = lesson('2026-12-21T02:30:00Z', 30) // 20/12, 23:30 em São Paulo
    expect(lessonsOnDay([late], spDate(2026, 11, 20))).toHaveLength(1)
    expect(lessonsOnDay([late], spDate(2026, 11, 21))).toHaveLength(0)
    expect(startOfDay(late.start).getDate()).toBe(20)
    expect(placement(late).startSlot).toBe(47)
  })

  it('calcula o término pela duração, atravessando a meia-noite', () => {
    const end = lessonEnd({ start: new Date('2026-12-21T02:30:00Z'), durationMinutes: 60 })
    expect(clock(end)).toBe('00:30')
    expect(end.getDate()).toBe(21)
  })

  it('calendário e planner concordam sobre o dia e o horário da aula', () => {
    const l = lesson('2026-12-17T12:00:00Z', 60) // quinta, 09:00
    const week = weekDays(spDate(2026, 11, 14))
    const day = week.find((d) => lessonsOnDay([l], d).length > 0)!
    expect(day.getDate()).toBe(17)
    expect(monthGrid(spDate(2026, 11, 1)).flat().some((d) => d.getDate() === 17 && lessonsOnDay([l], d).length === 1)).toBe(true)
    expect(placement(l)).toEqual({ startSlot: 18, spanSlots: 2 })
  })
})

describe('meses, semanas e virada de ano', () => {
  const days = (y: number, m: number) => monthGrid(spDate(y, m, 1)).flat().filter((d) => d.getMonth() === m).length
  it('conta 28, 29, 30 e 31 dias', () => {
    expect(days(2026, 1)).toBe(28)
    expect(days(2028, 1)).toBe(29)
    expect(days(2026, 3)).toBe(30)
    expect(days(2026, 11)).toBe(31)
  })

  it('o mês vem em semanas completas de segunda a domingo', () => {
    for (const [y, m] of [[2026, 1], [2028, 1], [2026, 11], [2027, 0]] as const) {
      const weeks = monthGrid(spDate(y, m, 1))
      expect(weeks.every((w) => w.length === 7 && w[0]!.getDay() === 1 && w[6]!.getDay() === 0)).toBe(true)
    }
  })

  it('a semana que atravessa dezembro e janeiro mantém sete dias consecutivos', () => {
    const w = weekDays(spDate(2026, 11, 31)) // quinta, 31/12/2026
    expect(w.map((d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`)).toEqual([
      '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-1-1', '2027-1-2', '2027-1-3',
    ])
  })

  it('o mês de janeiro de 2027 começa com dias de dezembro de 2026', () => {
    const first = monthGrid(spDate(2027, 0, 1))[0]!
    expect(first[0]!.getMonth()).toBe(11)
    expect(first[4]!.getDate()).toBe(1) // 1º de janeiro de 2027 é sexta-feira
  })
})
