import { describe, expect, it } from 'vitest'
import { NOW } from '@/test/helpers'
import { dayKey } from './calendar'
import { addDaysKey, weekdayOfKey } from './dateKey'
import { HORIZON_DAYS } from './reconcile'
import { applyScheduleChange, generateOccurrences, summarizeSlots } from './schedule'
import type { Schedule } from './types'

const slot = (id: string, weekday: number, startTime: string, durationMinutes: number) => ({ id, weekday, startTime, durationMinutes })
const win = (from: string, days = HORIZON_DAYS) => ({ from, to: addDaysKey(from, days) })
/** Contagem independente da implementação: percorre os dias com aritmética UTC. */
const expectedCount = (from: string, to: string, weekdays: number[]) => {
  let n = 0
  for (let k = from; k <= to; k = addDaysKey(k, 1)) if (weekdays.includes(weekdayOfKey(k))) n++
  return n
}

describe('geração de ocorrências', () => {
  it('quatro aulas semanais de 30 minutos', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [1, 2, 3, 4].map((d) => slot(`slot-${d}`, d, '14:00', 30)) }
    const out = generateOccurrences('a', sch, win('2026-12-21'))
    expect(out).toHaveLength(expectedCount('2026-12-21', '2027-03-21', [1, 2, 3, 4]))
    expect(out.slice(0, 4).map((l) => dayKey(l.start))).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'])
    expect(out.every((l) => l.durationMinutes === 30 && l.kind === 'normal' && l.status === 'scheduled')).toBe(true)
  })

  it('duas aulas semanais de 60 minutos', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [slot('slot-1', 2, '16:00', 60), slot('slot-2', 4, '16:00', 60)] }
    const out = generateOccurrences('b', sch, win('2026-12-21'))
    expect(out).toHaveLength(expectedCount('2026-12-21', '2027-03-21', [2, 4]))
    expect(out.every((l) => l.durationMinutes === 60)).toBe(true)
  })

  it('aceita vários horários no mesmo dia', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [slot('slot-1', 1, '09:00', 30), slot('slot-2', 1, '16:00', 60)] }
    const day = generateOccurrences('a', sch, { from: '2026-12-21', to: '2026-12-21' })
    expect(day.map((l) => l.durationMinutes)).toEqual([30, 60])
    expect(new Set(day.map((l) => l.id)).size).toBe(2)
  })

  it('respeita data inicial e data final (inclusive)', () => {
    const sch: Schedule = { startDate: '2026-12-30', endDate: '2027-01-13', slots: [slot('slot-1', 3, '10:00', 60)] }
    const out = generateOccurrences('a', sch, win('2026-12-21'))
    expect(out.map((l) => dayKey(l.start))).toEqual(['2026-12-30', '2027-01-06', '2027-01-13'])
  })

  it('sem data final, nunca passa da janela de 90 dias', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [slot('slot-1', 1, '10:00', 30)] }
    const out = generateOccurrences('a', sch, win('2026-12-21'))
    expect(dayKey(out.at(-1)!.start) <= addDaysKey('2026-12-21', 90)).toBe(true)
    expect(out.length).toBe(13)
  })

  it('atravessa mudança de mês e de ano', () => {
    const sch: Schedule = { startDate: '2026-12-01', slots: [slot('slot-1', 4, '09:00', 60)] }
    const keys = generateOccurrences('a', sch, { from: '2026-12-24', to: '2027-01-08' }).map((l) => dayKey(l.start))
    expect(keys).toEqual(['2026-12-24', '2026-12-31', '2027-01-07'])
  })

  it('trata fevereiro com 28 e 29 dias', () => {
    const tue: Schedule = { startDate: '2026-01-01', slots: [slot('slot-1', 2, '10:00', 30)] }
    expect(generateOccurrences('a', tue, { from: '2026-02-01', to: '2026-02-28' })).toHaveLength(4)
    expect(generateOccurrences('a', { ...tue, startDate: '2028-01-01' }, { from: '2028-02-01', to: '2028-02-29' })).toHaveLength(5)
  })

  it('usa o fuso America/Sao_Paulo: 23:30 de 31/12 é 02:30 UTC de 01/01 e termina após a meia-noite', () => {
    const sch: Schedule = { startDate: '2026-12-31', slots: [slot('slot-1', 4, '23:30', 60)] }
    const [l] = generateOccurrences('a', sch, { from: '2026-12-31', to: '2026-12-31' })
    expect(new Date(l!.start.getTime()).toISOString()).toBe('2027-01-01T02:30:00.000Z')
    expect(dayKey(l!.start)).toBe('2026-12-31')
    expect(dayKey(new Date(l!.start.getTime() + 60 * 60_000))).toBe('2027-01-01')
  })

  it('é determinística e não depende do relógio nem do fuso do navegador', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [slot('slot-1', 1, '14:00', 30), slot('slot-2', 5, '08:30', 60)] }
    const a = generateOccurrences('a', sch, win('2026-12-21'))
    const b = generateOccurrences('a', sch, win('2026-12-21'))
    expect(b).toEqual(a)
    expect(new Date(a[0]!.start.getTime()).toISOString()).toBe('2026-12-21T17:00:00.000Z') // 14:00 em São Paulo
    expect(NOW.getHours()).toBe(10)
  })

  it('o id da ocorrência é estável: aluno, horário recorrente, data e hora', () => {
    const sch: Schedule = { startDate: '2026-12-21', slots: [slot('slot-7', 1, '14:00', 30)] }
    expect(generateOccurrences('ana', sch, { from: '2026-12-21', to: '2026-12-21' })[0]!.id).toBe('ana:slot-7:2026-12-21:1400')
  })

  it('não gera dentro de uma pausa', () => {
    const sch: Schedule = { startDate: '2026-12-01', slots: [slot('slot-1', 1, '10:00', 30)] }
    const out = generateOccurrences('a', sch, { from: '2026-12-21', to: '2027-01-18' }, [{ from: '2026-12-28', to: '2027-01-04' }])
    expect(out.map((l) => dayKey(l.start))).toEqual(['2026-12-21', '2027-01-11', '2027-01-18'])
  })
})

describe('mudança de horários com vigência', () => {
  const base: Schedule = { startDate: '2026-12-01', slots: [slot('slot-1', 1, '14:00', 30), slot('slot-2', 3, '14:00', 30)] }

  it('mantém horários idênticos, encerra os alterados na véspera e cria novos com outro id', () => {
    const next = applyScheduleChange(base, [{ weekday: 1, startTime: '14:00', durationMinutes: 30 }, { weekday: 3, startTime: '15:00', durationMinutes: 60 }], '2027-01-04')
    expect(next.find((s) => s.id === 'slot-1')).toEqual(base.slots[0])
    expect(next.find((s) => s.id === 'slot-2')!.validUntil).toBe('2027-01-03')
    expect(next.find((s) => s.id === 'slot-3')).toMatchObject({ weekday: 3, startTime: '15:00', durationMinutes: 60, validFrom: '2027-01-04' })
  })

  it('as ocorrências respeitam a vigência de cada horário', () => {
    const slots = applyScheduleChange(base, [{ weekday: 1, startTime: '14:00', durationMinutes: 30 }], '2027-01-04')
    const out = generateOccurrences('a', { ...base, slots }, { from: '2026-12-28', to: '2027-01-13' })
    expect(out.map((l) => `${dayKey(l.start)} ${l.ruleId}`)).toEqual(['2026-12-28 slot-1', '2026-12-30 slot-2', '2027-01-04 slot-1', '2027-01-11 slot-1'])
  })

  it('resume horários em texto', () => {
    expect(summarizeSlots([{ weekday: 1, startTime: '14:00', durationMinutes: 30 }, { weekday: 3, startTime: '14:00', durationMinutes: 30 }, { weekday: 2, startTime: '16:00', durationMinutes: 60 }])).toBe('Seg, Qua · 14:00 · 30 min | Ter · 16:00 · 60 min')
    expect(summarizeSlots([])).toBe('Sem horários cadastrados')
  })
})
