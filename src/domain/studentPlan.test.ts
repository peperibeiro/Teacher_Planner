import { describe, expect, it } from 'vitest'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'
import { dayKey } from './calendar'
import { applyStudentPlan, nextStudentId, planPause, planResume, planSaveStudent, type PlanContext } from './studentPlan'
import { spDate } from './time'
import type { Student } from './types'

/** Aplica um plano e devolve novo contexto (simula salvar). */
function run(ctx: PlanContext, plan: ReturnType<typeof planSaveStudent>): PlanContext {
  const next = applyStudentPlan(ctx.students, ctx.lessons, plan)
  return ctxOf(next.students, next.lessons, ctx.now)
}
const empty = () => ctxOf([], [])
const mine = (ctx: PlanContext, id: string) => ctx.lessons.filter((l) => l.studentId === id)

describe('cadastro e geração', () => {
  it('cria o aluno com id estável, status ativo e as aulas dos próximos 90 dias', () => {
    const plan = planSaveStudent(empty(), draft())
    expect(plan.ok).toBe(true)
    expect(plan.isNew).toBe(true)
    expect(plan.student).toMatchObject({ id: 'student-1', status: 'active', priceCents: 8000 })
    expect(plan.toCreate.length).toBe(13)
    expect(plan.toCreate.every((l) => l.start.getTime() > NOW.getTime())).toBe(true)
  })

  it('não gera aulas anteriores ao dia de hoje mesmo que a data inicial seja antiga', () => {
    const plan = planSaveStudent(empty(), draft({ startDate: '2026-10-05' }))
    expect(plan.toCreate.every((l) => dayKey(l.start) >= '2026-12-21')).toBe(true)
  })

  it('ids de aluno nunca se repetem', () => {
    const c1 = run(empty(), planSaveStudent(empty(), draft()))
    expect(nextStudentId(c1.students)).toBe('student-2')
  })
})

describe('idempotência', () => {
  it('salvar duas vezes o mesmo cadastro não duplica aulas', () => {
    let ctx = run(empty(), planSaveStudent(empty(), draft()))
    const ids = mine(ctx, 'student-1').map((l) => l.id)
    for (let i = 0; i < 3; i++) {
      const again = planSaveStudent(ctx, draft(), { id: 'student-1' })
      expect(again.toCreate).toEqual([])
      expect(again.toRemove).toEqual([])
      ctx = run(ctx, again)
    }
    expect(mine(ctx, 'student-1').map((l) => l.id)).toEqual(ids)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('abrir e fechar o formulário (prévia) não altera as listas', () => {
    const ctx = run(empty(), planSaveStudent(empty(), draft()))
    const before = { students: ctx.students, lessons: ctx.lessons }
    planSaveStudent(ctx, draft({ slots: [{ weekday: 2, startTime: '10:00', durationMinutes: 60 }] }), { id: 'student-1' })
    expect(ctx.students).toBe(before.students)
    expect(ctx.lessons).toBe(before.lessons)
  })

  it('atualizar a agenda várias vezes não repete ocorrências anteriores', () => {
    let ctx = run(empty(), planSaveStudent(empty(), draft()))
    for (const t of ['15:00', '16:00', '14:00']) {
      ctx = run(ctx, planSaveStudent(ctx, draft({ slots: [{ weekday: 1, startTime: t, durationMinutes: 30 }] }), { id: 'student-1' }))
    }
    const keys = mine(ctx, 'student-1').map((l) => `${dayKey(l.start)} ${l.start.getHours()}`)
    expect(new Set(keys).size).toBe(keys.length)
    expect(mine(ctx, 'student-1')).toHaveLength(13)
  })
})

describe('edição preserva o histórico', () => {
  const idOn = (ctx: PlanContext, key: string) => ctx.lessons.find((l) => l.studentId === 'student-1' && dayKey(l.start) === key)!.id
  /** Aulas geradas pela recorrência recebem estados de histórico, mantendo o id gerado (como no uso real). */
  const base = () => {
    const first = run(empty(), planSaveStudent(empty(), draft()))
    const ids = { report: idOn(first, '2026-12-28'), orig: idOn(first, '2027-01-04'), cancelled: idOn(first, '2027-01-11') }
    const lessons = first.lessons.map((l) => (l.id === ids.report ? { ...l, hasReport: true } : l.id === ids.cancelled ? { ...l, status: 'cancelled' as const } : l))
    lessons.push(lessonAt('mk', 'student-1', spDate(2027, 0, 5, 9, 0), { kind: 'makeup', makeupForId: ids.orig }),
      lessonAt('done', 'student-1', spDate(2026, 11, 14, 14, 0), { status: 'completed', ruleId: 'slot-1' }),
      lessonAt('absence', 'student-1', spDate(2026, 11, 15, 14, 0), { status: 'student_absence', ruleId: 'slot-1' }))
    return { ctx: ctxOf(first.students, lessons), ids }
  }

  it('trocar o horário altera só aulas futuras elegíveis; concluídas, canceladas, com relatório e com reposição ficam', () => {
    const { ctx, ids } = base()
    const plan = planSaveStudent(ctx, draft({ slots: [{ weekday: 2, startTime: '10:00', durationMinutes: 60 }] }), { id: 'student-1' })
    expect(plan.ok).toBe(true)
    const next = run(ctx, plan)
    const present = new Set(next.lessons.map((l) => l.id))
    for (const keep of ['done', 'absence', 'mk', ids.report, ids.orig, ids.cancelled]) expect(present.has(keep)).toBe(true)
    expect(plan.toRemove.map((l) => l.id)).not.toContain(ids.report)
    expect(plan.toRemove.map((l) => l.id)).not.toContain(ids.orig)
    expect(plan.preserved.map((l) => l.id).sort()).toEqual([ids.cancelled, ids.orig, 'mk', ids.report].sort())
    const oldRule = next.lessons.filter((l) => l.ruleId === 'slot-1' && l.status === 'scheduled' && !l.hasReport && l.id !== ids.orig)
    expect(oldRule).toEqual([])
    expect(next.lessons.filter((l) => l.ruleId === 'slot-2').every((l) => l.start.getHours() === 10 && l.start.getDay() === 2)).toBe(true)
  })

  it('"a partir de uma data": aulas antes da data mantêm o horário antigo', () => {
    const { ctx } = base()
    const plan = planSaveStudent(ctx, draft({ slots: [{ weekday: 2, startTime: '10:00', durationMinutes: 60 }] }), { id: 'student-1', apply: { mode: 'from_date', date: '2027-01-18' } })
    const next = run(ctx, plan)
    const sched = next.lessons.filter((l) => l.studentId === 'student-1' && l.kind === 'normal' && l.status === 'scheduled')
    const before = sched.filter((l) => dayKey(l.start) < '2027-01-18')
    expect(before.length).toBeGreaterThan(0)
    expect(before.every((l) => l.ruleId === 'slot-1')).toBe(true)
    expect(sched.filter((l) => dayKey(l.start) >= '2027-01-18').every((l) => l.ruleId === 'slot-2')).toBe(true)
  })

  it('trocar o horário duas vezes continua sem duplicar nem perder histórico', () => {
    const { ctx: c0, ids } = base()
    let ctx = run(c0, planSaveStudent(c0, draft({ slots: [{ weekday: 2, startTime: '10:00', durationMinutes: 60 }] }), { id: 'student-1' }))
    ctx = run(ctx, planSaveStudent(ctx, draft({ slots: [{ weekday: 1, startTime: '14:00', durationMinutes: 30 }] }), { id: 'student-1' }))
    const all = ctx.lessons.filter((l) => l.studentId === 'student-1').map((l) => l.id)
    expect(new Set(all).size).toBe(all.length)
    for (const keep of ['done', 'absence', 'mk', ids.report, ids.orig, ids.cancelled]) expect(all).toContain(keep)
    // sem duas aulas no mesmo instante
    const starts = ctx.lessons.filter((l) => l.studentId === 'student-1' && l.status !== 'cancelled').map((l) => l.start.getTime())
    expect(new Set(starts).size).toBe(starts.length)
  })

  it('editar nome, cor e valor não mexe nas aulas', () => {
    const { ctx } = base()
    const plan = planSaveStudent(ctx, draft({ name: 'Novo Nome', colorKey: 'rose', priceCents: 9050 }), { id: 'student-1' })
    expect(plan.toCreate).toEqual([])
    expect(plan.toRemove).toEqual([])
    expect(plan.student).toMatchObject({ name: 'Novo Nome', colorKey: 'rose', priceCents: 9050 })
  })

  it('encurtar a data final remove só aulas futuras elegíveis depois dela', () => {
    const { ctx } = base()
    const plan = planSaveStudent(ctx, draft({ endDate: '2027-01-10' }), { id: 'student-1' })
    expect(plan.toRemove.every((l) => dayKey(l.start) > '2027-01-10' && !l.hasReport)).toBe(true)
    expect(plan.toRemove.length).toBeGreaterThan(5)
  })
})

describe('regressão: ocorrência nova não duplica um instante já ocupado por aula protegida', () => {
  const idOn = (ctx: PlanContext, key: string) => ctx.lessons.find((l) => l.studentId === 'student-1' && dayKey(l.start) === key)!.id
  const at = (ctx: PlanContext, key: string) => ctx.lessons.filter((l) => l.studentId === 'student-1' && l.status !== 'cancelled' && dayKey(l.start) === key)

  it('alterar a duração de um horário com aula com relatório mantém uma única aula no instante', () => {
    const first = run(empty(), planSaveStudent(empty(), draft()))
    const protectedId = idOn(first, '2026-12-28')
    const ctx = ctxOf(first.students, first.lessons.map((l) => (l.id === protectedId ? { ...l, hasReport: true } : l)))
    const plan = planSaveStudent(ctx, draft({ slots: [{ weekday: 1, startTime: '14:00', durationMinutes: 60 }] }), { id: 'student-1' })
    expect(plan.toCreate.some((l) => dayKey(l.start) === '2026-12-28')).toBe(false)
    const next = run(ctx, plan)
    expect(at(next, '2026-12-28')).toHaveLength(1)
    expect(at(next, '2026-12-28')[0]!.id).toBe(protectedId) // a aula protegida continua como estava (30 min)
    expect(at(next, '2027-01-04')[0]!.durationMinutes).toBe(60) // as demais passam a 60 min
  })

  it('trocar de horário e voltar nunca deixa duas aulas no mesmo instante', () => {
    const first = run(empty(), planSaveStudent(empty(), draft()))
    const withMakeup = [...first.lessons.map((l) => (dayKey(l.start) === '2027-01-04' ? { ...l, hasReport: true } : l)), lessonAt('mk', 'student-1', spDate(2027, 0, 5, 9, 0), { kind: 'makeup', makeupForId: idOn(first, '2027-01-11') })]
    let ctx = ctxOf(first.students, withMakeup)
    for (const slot of [{ weekday: 2, startTime: '10:00', durationMinutes: 60 }, { weekday: 1, startTime: '14:00', durationMinutes: 30 }, { weekday: 1, startTime: '14:00', durationMinutes: 60 }]) {
      ctx = run(ctx, planSaveStudent(ctx, draft({ slots: [slot] }), { id: 'student-1' }))
      const starts = ctx.lessons.filter((l) => l.studentId === 'student-1' && l.status !== 'cancelled').map((l) => l.start.getTime())
      expect(new Set(starts).size).toBe(starts.length)
    }
  })

  it('aula cancelada continua protegendo o instante quando outra regra o ocuparia', () => {
    const first = run(empty(), planSaveStudent(empty(), draft()))
    const cancelledId = idOn(first, '2026-12-28')
    const ctx = ctxOf(first.students, first.lessons.map((l) => (l.id === cancelledId ? { ...l, status: 'cancelled' as const } : l)))
    const plan = planSaveStudent(ctx, draft({ slots: [{ weekday: 1, startTime: '14:00', durationMinutes: 60 }] }), { id: 'student-1' })
    expect(plan.toCreate.some((l) => dayKey(l.start) === '2026-12-28')).toBe(false)
  })
})

describe('conflitos no cadastro', () => {
  const other: Student = { ...planSaveStudent(empty(), draft({ name: 'B' })).student, id: 'b' }
  const lessons = [lessonAt('b1', 'b', spDate(2026, 11, 28, 14, 0), { durationMinutes: 60 })]
  const ctx = ctxOf([other], lessons)

  it('bloqueia o cadastro e informa os dois lados', () => {
    const plan = planSaveStudent(ctx, draft())
    expect(plan.ok).toBe(false)
    expect(plan.conflicts).toHaveLength(1)
    expect(plan.conflicts[0]!.other.id).toBe('b1')
  })

  it('a atualização de recorrência é bloqueada quando cria conflito futuro', () => {
    const c1 = run(ctx, planSaveStudent(ctx, draft({ slots: [{ weekday: 2, startTime: '14:00', durationMinutes: 30 }] })))
    const plan = planSaveStudent(c1, draft({ slots: [{ weekday: 1, startTime: '14:30', durationMinutes: 60 }] }), { id: 'student-1' })
    expect(plan.ok).toBe(false)
  })

  it('aula cancelada de outro aluno não bloqueia', () => {
    // Programação encerrada dentro da janela: sem isso as duas recorrências colidiriam depois dos 90 dias.
    const ctxCancelled = ctxOf([{ ...other, schedule: { ...other.schedule, endDate: '2026-12-31' } }], [lessonAt('b1', 'b', spDate(2026, 11, 28, 14, 0), { durationMinutes: 60, status: 'cancelled' })])
    expect(planSaveStudent(ctxCancelled, draft()).ok).toBe(true)
  })

  it('dois horários do mesmo aluno que se sobrepõem são detectados', () => {
    const plan = planSaveStudent(empty(), draft({ slots: [{ weekday: 1, startTime: '14:00', durationMinutes: 60 }, { weekday: 1, startTime: '14:30', durationMinutes: 30 }] }))
    expect(plan.ok).toBe(false)
    expect(plan.conflicts.every((c) => c.sameStudent)).toBe(true)
  })
})

describe('pausar e reativar', () => {
  const setup = () => {
    const first = run(empty(), planSaveStudent(empty(), draft()))
    const lessons = [...first.lessons, lessonAt('old', 'student-1', spDate(2026, 11, 14, 14, 0), { status: 'completed', ruleId: 'slot-1' }), lessonAt('rep', 'student-1', spDate(2027, 0, 5, 9, 0), { kind: 'makeup', makeupForId: 'x', status: 'cancelled' })]
    return ctxOf(first.students, lessons)
  }

  it('pausar remove só aulas futuras elegíveis e preserva histórico e reposições', () => {
    const ctx = setup()
    const plan = planPause(ctx, 'student-1', '2026-12-28', { withdrawRegular: true })
    expect(plan.student.status).toBe('paused')
    expect(plan.student.pauses).toEqual([{ from: '2026-12-28' }])
    const next = run(ctx, plan)
    expect(next.lessons.some((l) => l.id === 'old')).toBe(true)
    expect(next.lessons.some((l) => l.id === 'rep')).toBe(true)
    expect(next.lessons.filter((l) => l.ruleId && l.status === 'scheduled' && dayKey(l.start) >= '2026-12-28')).toEqual([])
    // a aula de 21/12 14:00 é anterior à data da pausa e continua
    expect(next.lessons.filter((l) => l.ruleId && dayKey(l.start) < '2026-12-28' && l.status === 'scheduled').map((l) => l.id)).toEqual(['student-1:slot-1:2026-12-21:1400'])
  })

  it('manter o aluno pausado não gera aulas novas, mesmo reconciliando de novo', () => {
    const ctx = setup()
    const paused = run(ctx, planPause(ctx, 'student-1', '2026-12-21', { withdrawRegular: true }))
    const again = planSaveStudent(paused, draft(), { id: 'student-1' })
    expect(again.toCreate).toEqual([])
  })

  it('reativar gera só a partir da data de retorno, sem duplicar e sem reviver o passado', () => {
    const ctx = setup()
    const paused = run(ctx, planPause(ctx, 'student-1', '2026-12-28', { withdrawRegular: true }))
    const resume = planResume(paused, 'student-1', '2027-01-11')
    expect(resume.student.status).toBe('active')
    expect(resume.student.pauses).toEqual([{ from: '2026-12-28', to: '2027-01-10' }])
    expect(resume.toCreate.every((l) => dayKey(l.start) >= '2027-01-11')).toBe(true)
    const back = run(paused, resume)
    expect(back.lessons.filter((l) => l.ruleId && dayKey(l.start) >= '2026-12-28' && dayKey(l.start) < '2027-01-11')).toEqual([])
    const second = planResume(back, 'student-1', '2027-01-11')
    expect(second.toCreate).toEqual([])
    const ids = back.lessons.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('reativar com conflito é bloqueado antes da confirmação', () => {
    const ctx = setup()
    const paused = run(ctx, planPause(ctx, 'student-1', '2026-12-28', { withdrawRegular: true }))
    const blocked = ctxOf(paused.students, [...paused.lessons, lessonAt('x', 'z', spDate(2027, 0, 11, 14, 0), { durationMinutes: 60 })])
    expect(planResume(blocked, 'student-1', '2027-01-11').ok).toBe(false)
  })
})
