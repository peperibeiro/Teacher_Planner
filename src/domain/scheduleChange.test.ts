import { describe, expect, it } from 'vitest'
import { ctxOf, draft, lessonAt } from '@/test/helpers'
import { dayKey } from './calendar'
import { applyStudentPlan, planSaveStudent, type PlanContext, type ScheduleApply } from './studentPlan'
import { spDate, toSP } from './time'
import type { Lesson } from './types'

// Hoje é segunda, 21/12/2026. A = segunda 14:00 (atual); B = terça 10:00 (programada para 11/01/2027); C = quarta 09:00.
const A = { weekday: 1, startTime: '14:00', durationMinutes: 30 }
const B = { weekday: 2, startTime: '10:00', durationMinutes: 60 }
const C = { weekday: 3, startTime: '09:00', durationMinutes: 30 }
type Slot = typeof A
const ID = 'student-1'
const from = (date: string): ScheduleApply => ({ mode: 'from_date', date })

const plan = (ctx: PlanContext, slots: Slot[], apply?: ScheduleApply, over = {}) => planSaveStudent(ctx, draft({ slots, ...over }), { id: ID, apply })
const run = (ctx: PlanContext, p: ReturnType<typeof planSaveStudent>) => {
  const next = applyStudentPlan(ctx.students, ctx.lessons, p)
  return ctxOf(next.students, next.lessons, ctx.now)
}
const create = () => run(ctxOf([], []), planSaveStudent(ctxOf([], []), draft({ slots: [A] })))
/** Aluno em A com a mudança para B já programada para 11/01. */
const pending = () => { const c = create(); return run(c, plan(c, [B], from('2027-01-11'))) }
/** "AAAA-MM-DD HH:mm" das aulas do aluno até `to`. */
const agenda = (ctx: PlanContext, to = '2027-02-09') =>
  ctx.lessons.filter((l) => l.studentId === ID && dayKey(l.start) <= to).map((l) => {
    const d = toSP(l.start)
    return `${dayKey(l.start)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })
const at = (time: string, ...days: string[]) => days.map((d) => `${d} ${time}`)
const a = (...d: string[]) => at('14:00', ...d)
const b = (...d: string[]) => at('10:00', ...d)
const c = (...d: string[]) => at('09:00', ...d)

describe('salvar sem mudar horários preserva a programação', () => {
  it.each([['sem modo', undefined], ['a partir de hoje', { mode: 'from_now' } as const], ['a partir de data posterior à mudança', from('2027-02-01')]])(
    '%s: mantém a mudança pendente intacta', (_, apply) => {
      const ctx = pending()
      const p = plan(ctx, [B], apply, { name: 'Nome novo' })
      expect(p.scheduleChanged).toBe(false)
      expect(p.student.schedule.slots).toEqual(ctx.students[0]!.schedule.slots)
      expect(p.toCreate).toEqual([])
      expect(p.toRemove).toEqual([])
    })
})

describe('mudança real de horários com mudança pendente', () => {
  it('a partir de hoje substitui tudo, sem buraco', () => {
    const next = run(pending(), plan(pending(), [C], { mode: 'from_now' }))
    expect(agenda(next, '2027-01-13')).toEqual(c('2026-12-23', '2026-12-30', '2027-01-06', '2027-01-13'))
  })

  it('antecipar a própria mudança pendente começa na nova data', () => {
    const ctx = pending()
    const p = plan(ctx, [B], from('2026-12-28'))
    expect(p.scheduleChanged).toBe(true)
    expect(agenda(run(ctx, p), '2027-01-12')).toEqual([...a('2026-12-21'), ...b('2026-12-29', '2027-01-05', '2027-01-12')])
  })

  it('vigência anterior à pendente a substitui', () => {
    const next = run(pending(), plan(pending(), [C], from('2026-12-28')))
    expect(agenda(next, '2027-01-13')).toEqual([...a('2026-12-21'), ...c('2026-12-30', '2027-01-06', '2027-01-13')])
  })

  it('vigência igual à pendente a substitui', () => {
    const next = run(pending(), plan(pending(), [C], from('2027-01-11')))
    expect(agenda(next, '2027-01-13')).toEqual([...a('2026-12-21', '2026-12-28', '2027-01-04'), ...c('2027-01-13')])
  })

  it('vigência posterior preserva a programação intermediária até a véspera', () => {
    const next = run(pending(), plan(pending(), [C], from('2027-02-01')))
    expect(agenda(next)).toEqual([
      ...a('2026-12-21', '2026-12-28', '2027-01-04'),
      ...b('2027-01-12', '2027-01-19', '2027-01-26'),
      ...c('2027-02-03'),
    ])
  })

  it('voltar ao horário atual cancela a mudança e mantém as mesmas aulas', () => {
    const ctx = pending()
    const next = run(ctx, plan(ctx, [A], { mode: 'from_now' }))
    expect(agenda(next, '2027-01-18')).toEqual(a('2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18'))
    expect(next.students[0]!.schedule.slots).toEqual([{ ...A, id: 'slot-1' }])
    const ids = new Set(next.lessons.map((l) => l.id))
    for (const l of ctx.lessons.filter((x) => dayKey(x.start) < '2027-01-11')) expect(ids.has(l.id)).toBe(true)
  })

  it('manter o horário pendente e acrescentar outro antecipa os dois', () => {
    const next = run(pending(), plan(pending(), [B, C], from('2026-12-28')))
    expect(agenda(next, '2026-12-30')).toEqual([...a('2026-12-21'), ...b('2026-12-29'), ...c('2026-12-30')])
  })
})

describe('mudança pendente que só remove um horário', () => {
  const removal = () => {
    const base = run(ctxOf([], []), planSaveStudent(ctxOf([], []), draft({ slots: [A, C] })))
    return run(base, plan(base, [A], from('2027-01-11')))
  }

  it('salvar sem escolher data preserva a remoção programada', () => {
    const ctx = removal()
    const p = plan(ctx, [A])
    expect(p.scheduleChanged).toBe(false)
    expect(p.toRemove).toEqual([])
  })

  it('escolher uma data anterior antecipa a remoção', () => {
    const next = run(removal(), plan(removal(), [A], from('2026-12-28')))
    expect(agenda(next, '2027-01-06')).toEqual([...c('2026-12-23'), ...a('2026-12-21', '2026-12-28', '2027-01-04')].sort())
  })
})

describe('aulas protegidas não são modificadas', () => {
  it.each([['a partir de hoje', { mode: 'from_now' } as const], ['a partir de 28/12', from('2026-12-28')]])('%s', (_, apply) => {
    const base = pending()
    const mark = (day: string, over: Partial<Lesson>) => (l: Lesson) => (dayKey(l.start) === day ? { ...l, ...over } : l)
    const lessons = [
      lessonAt('passada', ID, spDate(2026, 11, 14, 14, 0), { ruleId: 'slot-1', status: 'completed' }),
      ...base.lessons.map(mark('2026-12-28', { status: 'cancelled' })).map(mark('2027-01-04', { hasReport: true })),
      lessonAt('reposicao', ID, spDate(2027, 0, 8, 16, 0), { kind: 'makeup', makeupForId: 'origem' }),
      lessonAt('origem', ID, spDate(2027, 0, 9, 16, 0), { ruleId: 'slot-1' }),
    ]
    const ctx = ctxOf(base.students, lessons)
    const kept = lessons.filter((l) => ['passada', 'reposicao', 'origem'].includes(l.id) || l.status === 'cancelled' || l.hasReport)
    expect(kept).toHaveLength(5)
    const next = run(ctx, plan(ctx, [C], apply))
    for (const l of kept) expect(next.lessons.find((x) => x.id === l.id)).toBe(l)
  })
})

describe('período alterado junto com uma mudança futura de horários', () => {
  it('encurtar a data final remove as aulas fora do período, mesmo antes da vigência', () => {
    const ctx = create()
    const next = run(ctx, plan(ctx, [C], from('2027-02-01'), { endDate: '2027-01-04' }))
    expect(agenda(next, '2027-12-31')).toEqual(a('2026-12-21', '2026-12-28', '2027-01-04'))
  })

  it('adiar a data inicial remove as aulas anteriores a ela', () => {
    const ctx = create()
    const next = run(ctx, plan(ctx, [C], from('2027-02-01'), { startDate: '2027-01-18' }))
    // A aula de 21/12 às 14:00 ainda não começou (agora são 10:00), então também sai.
    expect(agenda(next, '2027-02-09')).toEqual([...a('2027-01-18', '2027-01-25'), ...c('2027-02-03')])
  })
})
