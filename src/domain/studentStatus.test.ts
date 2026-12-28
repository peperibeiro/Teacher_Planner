import { describe, expect, it } from 'vitest'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'
import { dayKey } from './calendar'
import { applyStudentPlan, planPause, planResume, planSaveStudent, type PlanContext } from './studentPlan'
import { describeStatusImpact, pauseTiming, preserveReason, statusMessage, validateEffectiveDate } from './studentStatus'
import { spDate } from './time'
import type { Lesson, Student } from './types'

const TODAY = '2026-12-21'
const run = (ctx: PlanContext, plan: ReturnType<typeof planSaveStudent>) => { const n = applyStudentPlan(ctx.students, ctx.lessons, plan); return ctxOf(n.students, n.lessons) }

/** student-1: segundas às 14:00 (30 min), 13 aulas futuras; mais uma cancelada, uma reposição e uma com relatório. */
function setup() {
  const first = run(ctxOf([], []), planSaveStudent(ctxOf([], []), draft()))
  const idOn = (key: string) => first.lessons.find((l) => dayKey(l.start) === key)!.id
  const lessons: Lesson[] = first.lessons.map((l) => (l.id === idOn('2027-01-11') ? { ...l, status: 'cancelled' as const } : l.id === idOn('2027-01-18') ? { ...l, hasReport: true, status: 'cancelled' as const } : l))
  lessons.push(lessonAt('mk', 'student-1', spDate(2027, 0, 12, 9, 0), { kind: 'makeup', makeupForId: idOn('2027-01-11'), status: 'cancelled' }))
  return ctxOf(first.students, lessons)
}

describe('data efetiva', () => {
  it('rejeita vazio, inválida e passada; aceita hoje e futuro', () => {
    expect(validateEffectiveDate('', TODAY)).toBe('Informe uma data válida.')
    expect(validateEffectiveDate('2026-02-30', TODAY)).toBe('Informe uma data válida.')
    expect(validateEffectiveDate('abc', TODAY)).toBe('Informe uma data válida.')
    expect(validateEffectiveDate('2026-12-20', TODAY)).toBe('A data não pode ser anterior a hoje.')
    expect(validateEffectiveDate('2026-12-21', TODAY)).toBeNull()
    expect(validateEffectiveDate('2027-06-01', TODAY)).toBeNull()
  })
})

describe('ações que não se aplicam', () => {
  it('pausar um aluno já pausado é bloqueado e não acrescenta outro intervalo', () => {
    const ctx = setup()
    const paused = run(ctx, planPause(ctx, 'student-1', '2027-01-04', { withdrawRegular: true }))
    const again = planPause(paused, 'student-1', '2027-01-04', { withdrawRegular: true })
    expect(again).toMatchObject({ ok: false, blocked: 'already_paused', toCreate: [], toRemove: [], conflicts: [] })
    expect(again.student.pauses).toEqual([{ from: '2027-01-04' }])
  })
  it('reativar um aluno já ativo é bloqueado', () => {
    const ctx = setup()
    expect(planResume(ctx, 'student-1', '2027-01-04')).toMatchObject({ ok: false, blocked: 'already_active', toCreate: [], toRemove: [] })
  })
  it('aluno inexistente é erro explícito', () => {
    expect(() => planPause(setup(), 'nao-existe', TODAY, { withdrawRegular: true })).toThrow('Aluno não encontrado')
  })
})

describe('impacto da pausa', () => {
  it('pausa futura: remove só as elegíveis, preserva as protegidas e mantém as anteriores à data', () => {
    const ctx = setup()
    const plan = planPause(ctx, 'student-1', '2027-01-04', { withdrawRegular: true })
    const impact = describeStatusImpact(plan, 'pause', ctx.students[0]!, ctx.lessons, NOW)
    expect(impact).toMatchObject({ action: 'pause', effective: '2027-01-04', future: true, cancelsScheduledPause: false, beyondWindow: false })
    expect(impact.untilEffective).toBe(2) // segundas 21/12 14:00 e 28/12
    expect(impact.removed.every((l) => dayKey(l.start) >= '2027-01-04' && l.status === 'scheduled' && !l.hasReport)).toBe(true)
    expect(impact.removed.map((l) => dayKey(l.start))).toContain('2027-01-04')
    expect(impact.preserved.map((p) => [dayKey(p.lesson.start), p.reason]).sort()).toEqual([
      ['2027-01-11', 'cancelled'], ['2027-01-12', 'cancelled'], ['2027-01-18', 'cancelled'],
    ])
  })
  it('pausa a partir de hoje não é futura', () => {
    const ctx = setup()
    const impact = describeStatusImpact(planPause(ctx, 'student-1', TODAY, { withdrawRegular: true }), 'pause', ctx.students[0]!, ctx.lessons, NOW)
    expect(impact.future).toBe(false)
    expect(impact.untilEffective).toBe(0)
  })
  it.each([['reposição', { kind: 'makeup' as const, makeupForId: 'x' }], ['com relatório', { hasReport: true }]])('aula %s agendada no período impede a pausa, mesmo pedindo para retirar as regulares', (_, over) => {
    const ctx = setup()
    const withOne = ctxOf(ctx.students, [...ctx.lessons, lessonAt('ind', 'student-1', spDate(2027, 0, 26, 9, 0), over)])
    const plan = planPause(withOne, 'student-1', TODAY, { withdrawRegular: true })
    expect(plan).toMatchObject({ ok: false, blocked: 'lessons_in_pause', toRemove: [] })
    expect(plan.pauseLessons!.map((l) => l.id)).toEqual(['ind'])
  })
})

describe('impacto da reativação', () => {
  const pausedCtx = () => { const ctx = setup(); return run(ctx, planPause(ctx, 'student-1', '2027-01-04', { withdrawRegular: true })) }

  it('retorno futuro: gera só a partir da data, sem aulas do período pausado', () => {
    const ctx = pausedCtx()
    const plan = planResume(ctx, 'student-1', '2027-02-01')
    const impact = describeStatusImpact(plan, 'resume', ctx.students[0]!, ctx.lessons, NOW)
    expect(impact).toMatchObject({ action: 'resume', effective: '2027-02-01', future: true, cancelsScheduledPause: false })
    expect(impact.created.length).toBeGreaterThan(0)
    expect(impact.created.every((l) => dayKey(l.start) >= '2027-02-01')).toBe(true)
    expect(plan.student.status).toBe('active')
  })
  it('reativar antes de a pausa começar apenas cancela a pausa programada', () => {
    const ctx = setup()
    const scheduled = run(ctx, planPause(ctx, 'student-1', '2027-01-04', { withdrawRegular: true }))
    expect(pauseTiming(scheduled.students[0]!, TODAY)).toBe('scheduled')
    const plan = planResume(scheduled, 'student-1', TODAY)
    const impact = describeStatusImpact(plan, 'resume', scheduled.students[0]!, scheduled.lessons, NOW)
    expect(impact.cancelsScheduledPause).toBe(true)
    expect(plan.student.pauses).toEqual([])
  })
  it('retorno além da janela de 90 dias não gera aulas agora e avisa', () => {
    const ctx = pausedCtx()
    const plan = planResume(ctx, 'student-1', '2027-06-01')
    const impact = describeStatusImpact(plan, 'resume', ctx.students[0]!, ctx.lessons, NOW)
    expect(impact.created).toEqual([])
    expect(impact.beyondWindow).toBe(true)
  })
  it('conflito na data de retorno aparece no plano e bloqueia', () => {
    const ctx = pausedCtx()
    const blocked = ctxOf(ctx.students, [...ctx.lessons, lessonAt('x', 'outro', spDate(2027, 1, 1, 14, 0), { durationMinutes: 60 })])
    const plan = planResume(blocked, 'student-1', '2027-02-01')
    expect(plan.ok).toBe(false)
    expect(plan.conflicts[0]!.other.id).toBe('x')
  })
  it('pauseTiming distingue pausa programada, em vigor e nenhuma', () => {
    const base = setup().students[0]!
    const mk = (over: Partial<Student>) => ({ ...base, ...over })
    expect(pauseTiming(base, TODAY)).toBe('none')
    expect(pauseTiming(mk({ status: 'paused', pauses: [{ from: '2027-01-04' }] }), TODAY)).toBe('scheduled')
    expect(pauseTiming(mk({ status: 'paused', pauses: [{ from: '2026-12-01' }] }), TODAY)).toBe('in_effect')
  })
})

describe('motivos e mensagens', () => {
  it('classifica o motivo da preservação', () => {
    const base = lessonAt('a', 's', NOW)
    expect(preserveReason({ ...base, status: 'cancelled' }, new Set())).toBe('cancelled')
    expect(preserveReason({ ...base, kind: 'makeup' }, new Set())).toBe('makeup')
    expect(preserveReason({ ...base, hasReport: true }, new Set())).toBe('report')
    expect(preserveReason(base, new Set(['a']))).toBe('has_makeup')
    expect(preserveReason(base, new Set())).toBe('other')
  })
  it('mensagens distinguem pausa e retorno programados dos imediatos', () => {
    const ctx = setup()
    const s = ctx.students[0]!
    const impactOf = (key: string) => describeStatusImpact(planPause(ctx, 'student-1', key, { withdrawRegular: true }), 'pause', s, ctx.lessons, NOW)
    expect(statusMessage(impactOf('2027-01-04'), 'Ana')).toMatch(/^Pausa de Ana programada para 04\/01\/2027\. As aulas continuam até lá\./)
    expect(statusMessage(impactOf(TODAY), 'Ana')).toMatch(/^Pausa de Ana registrada a partir de 21\/12\/2026\./)
    const paused = run(ctx, planPause(ctx, 'student-1', TODAY, { withdrawRegular: true }))
    const resume = (key: string) => describeStatusImpact(planResume(paused, 'student-1', key), 'resume', paused.students[0]!, paused.lessons, NOW)
    expect(statusMessage(resume('2027-02-01'), 'Ana')).toMatch(/^Retorno de Ana programado para 01\/02\/2027\./)
    expect(statusMessage(resume(TODAY), 'Ana')).toMatch(/^Reativação de Ana registrada\./)
  })
})
