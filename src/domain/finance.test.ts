import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'
import type { Lesson } from './types'
import {
  balanceOf, chargeStatus, defaultPolicy, distribute, forecast, isOverdue, monthSummary, needsAttention, reviewItems, syncCharges,
  type BillingState,
} from './finance'
import { planSaveStudent } from './studentPlan'
import { spDate } from './time'

// NOW = segunda, 21/12/2026, 10:00 em São Paulo.
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

const student = () => ({ ...planSaveStudent(ctxOf([], []), draft()).student, id: 'a' })
const past = (id: string, over: Partial<Lesson> = {}) => lessonAt(id, 'a', spDate(2026, 11, 10, 9), { status: 'completed', ...over })
const future = (id: string, day: number, over: Partial<Lesson> = {}) => lessonAt(id, 'a', spDate(2026, 11, day, 9), over)
const empty: BillingState = { charges: [], decided: {} }
const run = (lessons: Lesson[], state = empty, policy = defaultPolicy(), who = student()) => syncCharges(state, lessons, [who], policy, NOW)
const cancelled = (id: string, hoursBefore: number, by: 'student' | 'teacher' = 'student') => {
  const l = past(id, { status: 'cancelled' })
  return { ...l, cancellation: { reason: 'x', by, cancelledAt: new Date(l.start.getTime() - hoursBefore * 3_600_000), previousStatus: 'scheduled' as const } }
}

async function store() {
  const data = useDataStore()
  const fin = useFinanceStore()
  const loading = data.load()
  await vi.advanceTimersByTimeAsync(0)
  await loading
  // Cenário limpo: um aluno e nenhuma aula; cada teste põe as suas.
  data.students = [student()]
  data.allLessons = []
  fin.charges = []
  fin.decided = {}
  return { data, fin }
}
const values = { studentId: 'a', description: 'Material', amountCents: 10_000, date: '2026-12-01', due: '2026-12-10' }

describe('cobranças, pagamentos e saldos', () => {
  it('cria, edita guardando o valor anterior, cancela sem apagar e calcula vencida', async () => {
    const { fin } = await store()
    expect(fin.addCharge({ ...values, amountCents: 0 }).ok).toBe(false)
    expect(fin.addCharge({ ...values, due: '2026-11-30' }).ok).toBe(false)
    const made = fin.addCharge(values)
    if (!made.ok) throw new Error(made.error)
    const id = made.value.id
    expect(isOverdue(fin.charges[0]!, fin.payments, '2026-12-21')).toBe(true)
    expect(isOverdue(fin.charges[0]!, fin.payments, '2026-12-10')).toBe(false)
    expect(fin.updateCharge(id, { ...values, amountCents: 9000 }).ok).toBe(true)
    expect(fin.charges[0]!.revisions.map((r) => r.amountCents)).toEqual([10_000])
    expect(fin.voidCharge(id).ok).toBe(true)
    expect([fin.charges.length, chargeStatus(fin.charges[0]!, []), balanceOf(fin.charges[0]!, [])]).toEqual([1, 'cancelled', 0])
    expect(fin.updateCharge(id, values).ok).toBe(false)
  })

  it('paga parcial e integral, aloca entre cobranças, recusa excesso e estorna sem apagar', async () => {
    const { fin } = await store()
    fin.addCharge(values)
    fin.addCharge({ ...values, amountCents: 5000, due: '2026-12-28' })
    const [a, b] = fin.charges
    const pay = (amountCents: number, allocations = distribute(amountCents, fin.charges, fin.payments)) =>
      fin.addPayment({ studentId: 'a', amountCents, date: '2026-12-21', method: 'pix', allocations })
    expect(pay(16_000).ok).toBe(false) // passa do saldo: a sobra não vira crédito
    expect(pay(100, [{ chargeId: b!.id, cents: 5001 }]).ok).toBe(false)
    expect(pay(200, [{ chargeId: b!.id, cents: 100 }]).ok).toBe(false) // soma diferente
    expect(pay(4000).ok).toBe(true)
    expect([chargeStatus(a!, fin.payments), balanceOf(a!, fin.payments)]).toEqual(['partial', 6000])
    expect(fin.voidCharge(a!.id).ok).toBe(false)
    expect(fin.updateCharge(a!.id, { ...values, amountCents: 3999 }).ok).toBe(false)
    expect(pay(11_000).ok).toBe(true)
    expect(fin.charges.map((c) => chargeStatus(c, fin.payments))).toEqual(['paid', 'paid'])
    const summary = () => monthSummary(fin.charges, fin.payments, '2026-12-21', '2026-12')
    expect(summary()).toEqual({ chargedCents: 15_000, receivedCents: 15_000, pendingCents: 0, overdueCents: 0, paidCount: 2, pendingCount: 0 })
    expect(fin.reversePayment(fin.payments[1]!.id)).toBe(true)
    expect(fin.reversePayment(fin.payments[1]!.id)).toBe(false)
    expect(fin.payments).toHaveLength(2)
    expect(summary()).toEqual({ chargedCents: 15_000, receivedCents: 4000, pendingCents: 11_000, overdueCents: 6000, paidCount: 0, pendingCount: 2 })
    expect(monthSummary(fin.charges, fin.payments, '2026-12-21', '2026-12', 'outro').receivedCents).toBe(0)
  })
})

describe('cobrança automática e políticas', () => {
  it('cobra a aula concluída uma vez, pelo valor congelado nela', () => {
    const lessons = [past('l', { priceCents: 8000 })]
    const state = run(lessons, empty, defaultPolicy(), { ...student(), priceCents: 99_000 })
    expect(state.charges.map((c) => [c.amountCents, c.source, c.date, c.due])).toEqual([[8000, 'auto', '2026-12-10', '2026-12-17']])
    expect(run(lessons, state)).toBe(state)
  })

  it('aplica os padrões: falta e cancelamento em revisão, professora sem cobrança', () => {
    const lessons = [past('f', { status: 'student_absence' }), past('p', { status: 'teacher_absence' }), cancelled('cedo', 48), cancelled('tarde', 2), cancelled('prof', 1, 'teacher'), past('s', { status: 'cancelled' })]
    const state = run(lessons)
    expect(state.charges).toEqual([])
    expect(reviewItems(state, lessons, defaultPolicy()).map((r) => [r.lesson.id, r.situation]).sort()).toEqual([
      ['cedo', 'cancel_early'], ['f', 'student_absence'], ['s', 'unknown'], ['tarde', 'cancel_late']])
  })

  it('respeita a política configurada e a preferência de falta do aluno; mudar depois não cobra o passado', () => {
    const policy = { ...defaultPolicy(), noticeHours: 12, actions: { ...defaultPolicy().actions, cancel_late: 'charge' as const, cancel_early: 'none' as const } }
    const lessons = [cancelled('cedo', 13), cancelled('tarde', 11)]
    expect(run(lessons, empty, policy).charges.map((c) => c.lessonId)).toEqual(['tarde'])
    const absent = [past('f', { status: 'student_absence' })]
    expect(run(absent, empty, defaultPolicy(), { ...student(), absencePolicy: 'charge' }).charges).toHaveLength(1)
    const decided = run(absent)
    const strict = { ...defaultPolicy(), actions: { ...defaultPolicy().actions, student_absence: 'charge' as const } }
    expect(run(absent, decided, strict).charges).toEqual([])
  })

  it('reposição não cobra duas vezes e, sem origem, vai para revisão', () => {
    const policy = { ...defaultPolicy(), actions: { ...defaultPolicy().actions, cancel_late: 'charge' as const, makeup: 'charge' as const } }
    const original = cancelled('o', 1)
    const makeup = past('m', { kind: 'makeup', makeupForId: 'o', priceCents: 0 })
    const both = run([original, makeup], empty, policy)
    expect(both.charges.map((c) => [c.occurrenceKey, c.amountCents])).toEqual([['o', 8000]])
    const orphan = past('x', { kind: 'makeup', makeupForId: 'sumiu', priceCents: 0 })
    const state = run([orphan], empty, policy)
    expect([state.charges.length, reviewItems(state, [orphan], policy).length]).toEqual([0, 1])
  })

  it('acompanha a store: conclui e cobra, corrigir ou mudar o preço não apaga nem altera', async () => {
    const { data, fin } = await store()
    data.allLessons = [lessonAt('l', 'a', spDate(2026, 11, 21, 8), { priceCents: 8000 })]
    expect(fin.charges).toEqual([])
    expect(data.setLessonOutcome('l', 'completed')).toBe(true)
    expect(fin.charges).toHaveLength(1)
    expect(fin.addCharge(values, 'l')).toMatchObject({ ok: false }) // mesma ocorrência
    data.students = [{ ...data.students[0]!, priceCents: 50_000 }]
    data.setLessonOutcome('l', 'teacher_absence')
    expect([fin.charges.length, fin.charges[0]!.amountCents]).toEqual([1, 8000])
    expect(needsAttention(fin.charges[0]!, data.allLessons)).toBe(true)
    data.setLessonOutcome('l', 'completed')
    expect(fin.charges).toHaveLength(1)
  })

  it('a revisão pode lançar a cobrança ou descartar, sem voltar', async () => {
    const { data, fin } = await store()
    data.allLessons = [past('f', { status: 'student_absence' }), past('g', { status: 'student_absence' })]
    expect(fin.reviews).toHaveLength(2)
    const [one, two] = fin.reviews
    expect(fin.resolveReview(one!.event, true)).toBe(true)
    expect(fin.resolveReview(two!.event, false)).toBe(true)
    expect([fin.reviews.length, fin.charges.length]).toEqual([0, 1])
    data.allLessons = [...data.allLessons]
    expect(fin.charges).toHaveLength(1)
  })
})

describe('previsão', () => {
  const lessons = () => [
    future('r', 22, { ruleId: 'x', priceCents: 8000 }), future('avulsa', 23, { priceCents: 9000 }),
    future('rep', 24, { kind: 'makeup', makeupForId: 'o', priceCents: 0 }), cancelled('o', 1),
    future('c', 28, { status: 'cancelled' }), future('rem', 29, { agendaRemoval: { removedAt: NOW, previousStatus: 'scheduled', taskIds: [] } }),
  ]
  const get = (list: Lesson[], policy = defaultPolicy(), charges = empty.charges) => forecast(list, charges, policy, NOW, '2026-12', '', [student()])

  it('soma recorrentes e avulsas; reposição segue a política; canceladas e removidas ficam fora', () => {
    expect(get(lessons())).toEqual({ cents: 17_000, lessons: 2, toReview: 1, reviewCents: 8000 })
    const charge = { ...defaultPolicy(), actions: { ...defaultPolicy().actions, makeup: 'charge' as const } }
    expect(get(lessons(), charge).cents).toBe(25_000)
    const billed = run([cancelled('o', 1)], empty, { ...charge, actions: { ...charge.actions, cancel_late: 'charge' } }).charges
    expect(get(lessons(), charge, billed).cents).toBe(17_000) // a origem já está lançada
  })

  it('reagendar move sem duplicar e não conta o que já tem cobrança', () => {
    const moved = [future('r', 30, { priceCents: 8000 })]
    expect(get(moved)).toMatchObject({ cents: 8000, lessons: 1 })
    expect(forecast(moved, [], defaultPolicy(), NOW, '2027-01').cents).toBe(0)
    const billed = run([past('r')]).charges
    expect(get(moved, defaultPolicy(), billed).cents).toBe(0)
  })
})
