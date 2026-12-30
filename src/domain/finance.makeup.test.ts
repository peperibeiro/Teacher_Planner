import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import StudentPreview from '@/features/students/StudentPreview.vue'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'
import { originIds, planCancellation } from './cancellation'
import { balanceOf, chargeStatus, compositionOf, createCharge, defaultPolicy, reviewItems, suggestComplement, syncCharges, type BillingState } from './finance'
import { planLessonChange } from './lessonChange'
import { planMakeup, type MakeupInput } from './makeup'
import { planReprice } from './reconcile'
import { planSaveStudent } from './studentPlan'
import type { Lesson, Student } from './types'

const DAY = 86_400_000
const at = (days: number) => new Date(NOW.getTime() + days * DAY)
const student = (over: Partial<Student> = {}): Student => ({
  id: 's1', name: 'Ana', level: 'A1', objective: '', notes: '', colorKey: 'rose', priceCents: 8000, priceModel: 'hourly', status: 'active',
  absencePolicy: 'unset', pauses: [], schedule: { startDate: '2026-12-01', slots: [] }, ...over,
})
const cancelled = (id: string, days: number, over: Partial<Lesson> = {}): Lesson => lessonAt(id, 's1', at(days), {
  durationMinutes: 60, status: 'cancelled', resolution: 'pending', priceCents: 8000, hourlyCents: 8000,
  cancellation: { by: 'student', reason: 'x', cancelledAt: at(days), previousStatus: 'scheduled' }, ...over,
})
const input = (min: number, others: string[] = []): MakeupInput => ({ date: '2026-12-23', time: '15:00', durationMinutes: min, otherOriginIds: others })
const lessons0 = () => [cancelled('a', -5), cancelled('b', -4), cancelled('c', -3)]
const state = (lessons: Lesson[], students = [student()]) => ({ lessons, students, tasks: [] })
/** Reposição concluída ligada a `a` e `b`, com cobrança nas origens indicadas. */
function scenario(min: number, billed = ['a', 'b'], students = [student()]) {
  const planned = planMakeup(state(lessons0(), students), 'a', input(min, ['b']), NOW)
  if (!planned.ok) throw new Error(planned.error)
  const lessons = planned.lessons.map((l): Lesson => (l.id === planned.makeup.id ? { ...l, status: 'completed' } : l))
  const origins: BillingState = {
    decided: {},
    charges: billed.map((id) => {
      const r = createCharge([], { studentId: 's1', description: `Aula ${id}`, amountCents: 8000, date: '2026-12-16', due: '2026-12-30' }, lessons.find((l) => l.id === id)!, lessons, `c-${id}`, NOW)
      if (!r.ok) throw new Error(r.error)
      return r.value
    }),
  }
  const synced = syncCharges(origins, lessons, students, defaultPolicy(), NOW)
  return { lessons, synced, makeupId: planned.makeup.id, items: reviewItems(synced, lessons, defaultPolicy()).filter((i) => i.lesson.id === planned.makeup.id) }
}

describe('reposição com várias origens', () => {
  it('vincula duas origens, marca ambas e mantém makeupForId', () => {
    const r = planMakeup(state(lessons0()), 'a', input(120, ['b']), NOW)
    if (!r.ok) throw new Error(r.error)
    expect([r.makeup.makeupForId, originIds(r.makeup)]).toEqual(['a', ['a', 'b']])
    expect(r.lessons.filter((l) => l.resolution === 'makeup_scheduled').map((l) => l.id)).toEqual(['a', 'b'])
    // Origem reservada: não entra em outra reposição.
    expect(planMakeup(state(r.lessons), 'c', { ...input(60, ['b']), time: '18:00' }, NOW)).toMatchObject({ error: 'invalid_origin' })
    expect(planMakeup(state(r.lessons), 'b', { ...input(60), time: '18:00' }, NOW)).toMatchObject({ error: 'has_makeup' })
    // Cancelar a reposição devolve todas as origens.
    const back = planCancellation({ ...state(r.lessons) }, r.makeup.id, { reason: 'y', by: 'student' }, NOW)
    if (!back.ok) throw new Error(back.error)
    expect(back.lessons.filter((l) => l.resolution === 'pending' && ['a', 'b'].includes(l.id))).toHaveLength(2)
  })
  it('registro antigo só com makeupForId continua válido', () => {
    expect(originIds({ makeupForId: 'a' })).toEqual(['a'])
    expect(originIds({})).toEqual([])
  })
  it('recusa duplicada, outro aluno, não cancelada, outra reposição', () => {
    expect(planMakeup(state(lessons0()), 'a', input(60, ['a']), NOW)).toMatchObject({ error: 'duplicate_origin' })
    expect(planMakeup(state(lessons0()), 'a', input(60, ['b', 'b']), NOW)).toMatchObject({ error: 'duplicate_origin' })
    const bad = [cancelled('x', -2, { studentId: 's2' }), lessonAt('y', 's1', at(-2), { status: 'completed' }), cancelled('z', -2, { kind: 'makeup', makeupForId: 'c' })]
    for (const other of bad) {
      expect(planMakeup(state([...lessons0(), other]), 'a', input(60, [other.id]), NOW)).toMatchObject({ error: 'invalid_origin' })
    }
  })
})

describe('excedente e complemento', () => {
  it.each([60, 120])('duração de %i min dentro do faturado: nada a cobrar', (min) => {
    const s = scenario(min)
    expect(s.items).toEqual([])
    expect(s.synced.charges).toHaveLength(2)
  })
  it('origem cancelada financeiramente não soma crédito', () => {
    const s = scenario(120)
    const voided = { ...s.synced, charges: s.synced.charges.map((c) => (c.id === 'c-b' ? { ...c, cancelledAt: NOW } : c)) }
    expect(reviewItems(voided, s.lessons, defaultPolicy()).find((i) => i.excess)!.excess).toMatchObject({ minutes: 60, billedMinutes: 60 })
  })
  it('superior: uma única pendência, com sugestão por hora; sem cobrança automática', () => {
    const s = scenario(120, ['a'])
    expect(s.synced.charges).toHaveLength(1)
    expect(s.items).toHaveLength(1)
    expect(suggestComplement(s.items[0]!, student())!.cents).toBe(8000)
    expect(suggestComplement(s.items[0]!, student({ priceModel: 'fixed' }))).toBeNull()
    expect(createCharge(s.synced.charges, { studentId: 's1', description: 'Solta', amountCents: 8000, date: '2026-12-23', due: '2026-12-30' },
      s.lessons.find((l) => l.id === s.makeupId), s.lessons, 'm', NOW).ok).toBe(false)
  })
  beforeEach(() => setActivePinia(createPinia()))
  it.each(['hourly', 'fixed'] as const)('modelo %s: confirma, paga, estorna e não duplica', (priceModel) => {
    const data = useDataStore()
    data.students = [student({ priceModel })]
    data.status = 'ready'
    const fin = useFinanceStore()
    const s = scenario(120, ['a'], data.students)
    fin.charges = s.synced.charges as never
    fin.decided = s.synced.decided as never
    data.allLessons = s.lessons
    const event = fin.reviews.find((r) => r.excess)!.event
    const value = priceModel === 'hourly' ? 8000 : 5000 // no fixo o valor é digitado
    expect(fin.addComplement(event, value, false).ok).toBe(false)
    expect(fin.addComplement(event, 0, true).ok).toBe(false)
    const done = fin.addComplement(event, value, true)
    if (!done.ok) throw new Error(done.error)
    expect(done.value).toMatchObject({ lessonId: s.makeupId, amountCents: value, complement: { excessMinutes: 60, originChargeIds: ['c-a'], originLessonIds: ['a', 'b'] } })
    expect(compositionOf(done.value)).toEqual(priceModel === 'hourly' ? expect.stringContaining('1h ×') : null)
    expect(fin.addComplement(event, value, true).ok).toBe(false)
    expect(fin.reviews.some((r) => r.excess)).toBe(false)
    // A origem sem cobrança continua visível, mas sua hora já está paga pelo complemento: não pode ser cobrada.
    expect(fin.reviews.find((r) => r.lesson.id === 'b')).toMatchObject({ paidByComplement: true })
    expect(fin.resolveReview(fin.reviews.find((r) => r.lesson.id === 'b')!.event, true)).toBe(false)
    expect(fin.addCharge({ studentId: 's1', description: 'b', amountCents: 8000, date: '2026-12-17', due: '2026-12-30' }, 'b').ok).toBe(false)
    const paid = fin.addPayment({ studentId: 's1', amountCents: value, date: '2026-12-21', method: 'pix', allocations: [{ chargeId: done.value.id, cents: value }] })
    if (!paid.ok) throw new Error(paid.error)
    expect(chargeStatus(done.value, fin.payments)).toBe('paid')
    fin.reversePayment(paid.value.id)
    expect(balanceOf(done.value, fin.payments)).toBe(value)
    expect(fin.charges.find((c) => c.id === 'c-a')!.amountCents).toBe(8000)
  })
})

describe('regras de preço', () => {
  const regular = (id: string, over: Partial<Lesson> = {}) => lessonAt(id, 's1', at(3), { ruleId: 'slot-1', durationMinutes: 60, priceCents: 8000, ...over })
  it('recorrente futura segue o preço da data; avulsa e reagendada não', () => {
    const moved = regular('m', { origin: { start: at(2), durationMinutes: 60 } })
    const oneOff = lessonAt('o', 's1', at(3), { durationMinutes: 60, priceCents: 8000 })
    const changed = planReprice(student({ priceCents: 10000 }), [regular('r'), moved, oneOff], NOW, '2026-12-21')
    expect(changed.map((l) => [l.id, l.priceCents, l.hourlyCents])).toEqual([['r', 10000, 10000]])
  })
  it('alteração explícita fica registrada e não toca nas demais nem na cobrança lançada', () => {
    const lessons = [regular('r', { hourlyCents: 8000 }), regular('s', { start: at(10) })]
    const before = syncCharges({ charges: [], decided: {} }, [{ ...lessons[0]!, status: 'completed' }], [student()], defaultPolicy(), NOW)
    const l = lessons[0]!
    const r = planLessonChange({ ...state(lessons) }, 'r', { date: '2026-12-24', time: '10:00', durationMinutes: l.durationMinutes, priceCents: 9000 }, NOW)
    if (!r.ok) throw new Error(r.error)
    expect(r.candidate).toMatchObject({ priceCents: 9000, hourlyCents: 9000, priceChanges: [{ from: { priceCents: 8000 }, to: { priceCents: 9000 } }] })
    expect(r.lessons.find((x) => x.id === 's')!.priceCents).toBe(8000)
    expect(before.charges[0]!.amountCents).toBe(8000)
    expect(planReprice(student({ priceCents: 10000 }), [r.candidate], NOW, '2026-12-21')).toEqual([])
    expect(planLessonChange({ ...state(lessons) }, 'r', { date: '2026-12-24', time: '10:00', durationMinutes: 60, priceCents: 0 }, NOW)).toMatchObject({ error: 'invalid_price' })
  })
})

describe('prévia do aluno', () => {
  it.each([[true, 'Ativada'], [false, 'Desativada']])('controle %s', async (billing, label) => {
    const ctx = ctxOf([], [])
    const value = { ...draft(), priceModel: 'hourly' as const, billing }
    const plan = planSaveStudent(ctx, value)
    setActivePinia(createPinia())
    const html = await renderToString(createSSRApp({ render: () => h(StudentPreview, { plan, studentsById: {}, today: '2026-12-21' }) }))
    for (const text of ['Participação no controle financeiro', label, 'Modelo de preço atual', 'Por hora', 'Valor cadastrado (por hora)']) expect(html).toContain(text)
  })
})
