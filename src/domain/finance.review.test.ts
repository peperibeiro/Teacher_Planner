// 5F.1: revisão de cobranças, política de aula perdida e fonte única dos números.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import ChargesTab from '@/features/finance/ChargesTab.vue'
import SummaryTab from '@/features/finance/SummaryTab.vue'
import { useStudentProfile } from '@/features/students/useStudentProfile'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'
import HomeView from '@/views/HomeView.vue'
import StudentDetailView from '@/views/StudentDetailView.vue'
import {
  attentionReason, basisOf, decideCharge, defaultPolicy, needsAttention, reviewItems, syncCharges, type BillingState, type Charge, type Payment,
} from './finance'
import { formatCents } from './money'
import { planSaveStudent } from './studentPlan'
import { spDate } from './time'
import type { Lesson } from './types'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

const student = () => ({ ...planSaveStudent(ctxOf([], []), draft()).student, id: 'a' })
const past = (id: string, over: Partial<Lesson> = {}) => lessonAt(id, 'a', spDate(2026, 11, 10, 9), { status: 'completed', ...over })
const cancel = (l: Lesson, by: 'student' | 'teacher' = 'student', hours = 1): Lesson => ({
  ...l, status: 'cancelled', cancellation: { reason: 'x', by, cancelledAt: new Date(l.start.getTime() - hours * 3_600_000), previousStatus: 'scheduled' },
})
const charged = (lesson: Lesson): Charge => ({
  id: 'c', studentId: 'a', lessonId: lesson.id, occurrenceKey: lesson.id, source: 'auto', description: 'Aula', amountCents: 8000,
  date: '2026-12-10', due: '2026-12-17', createdAt: NOW, revisions: [], basis: basisOf(lesson, [lesson]),
})
const paid: Payment = { id: 'p', studentId: 'a', amountCents: 3000, date: '2026-12-12', method: 'pix', createdAt: NOW, allocations: [{ chargeId: 'c', cents: 3000 }] }
const removal = { removedAt: NOW, previousStatus: 'scheduled' as const, taskIds: [] }

describe('alterações que exigem revisão', () => {
  const done = past('l')
  it.each<[string, Lesson, Lesson[], RegExp]>([
    ['concluída → falta', done, [{ ...done, status: 'student_absence' }], /para falta do aluno/],
    ['concluída → cancelada', done, [cancel(done)], /para cancelada/],
    ['cancelamento cobrado → concluída', cancel(done), [done], /de cancelada para concluída/],
    ['concluída → ausência da professora', done, [{ ...done, status: 'teacher_absence' }], /ausência da professora/],
    ['removida', done, [{ ...done, agendaRemoval: removal }], /removida/],
    ['inexistente', done, [], /não existe/],
    ['horário', done, [{ ...done, start: spDate(2026, 11, 11, 9) }], /horário/],
    ['duração', done, [{ ...done, durationMinutes: 90 }], /duração/],
    ['valor', done, [{ ...done, priceCents: 1 }], /valor/],
  ])('%s', (_, before, now, expected) => {
    expect(attentionReason(charged(before), now)).toMatch(expected)
  })

  it('não avisa sem mudança nem quando a aula cobrada antes é concluída', () => {
    expect(needsAttention(charged(done), [done])).toBe(false)
    const early = { ...done, status: 'scheduled' as const }
    expect(needsAttention(charged(early), [done])).toBe(false)
    expect(needsAttention(charged(early), [cancel(done)])).toBe(true)
  })

  it('manter registra a decisão e só avisa de novo se a aula mudar outra vez', () => {
    const absent = [{ ...done, status: 'student_absence' as const }]
    const kept = decideCharge(charged(done), 'keep', absent, [paid], NOW)
    if (!kept.ok) throw new Error(kept.error)
    expect(kept.value).toMatchObject({ amountCents: 8000, occurrenceKey: 'l', source: 'auto', basis: basisOf(done, [done]) })
    expect(kept.value.reviews).toMatchObject([{ decision: 'keep', decidedAt: NOW }])
    expect(kept.value.cancelledAt).toBeUndefined()
    expect(needsAttention(kept.value, absent)).toBe(false)
    expect(decideCharge(kept.value, 'keep', absent, [], NOW).ok).toBe(false)
    expect(needsAttention(kept.value, [done])).toBe(true) // voltar também é mudança sobre o que foi analisado
    expect(needsAttention(kept.value, [cancel(done)])).toBe(true)
  })

  it('cancelar guarda a cobrança; com pagamento é recusado e nada muda', () => {
    const absent = [{ ...done, status: 'student_absence' as const }]
    const charge = charged(done)
    const payments = [paid]
    expect(decideCharge(charge, 'cancel', absent, payments, NOW)).toMatchObject({ ok: false, error: expect.stringContaining('Estorne') })
    expect(payments).toEqual([paid])
    expect(charge.reviews).toBeUndefined()
    const cancelled = decideCharge(charge, 'cancel', absent, [{ ...paid, reversedAt: NOW }], NOW)
    expect(cancelled).toMatchObject({ ok: true, value: { cancelledAt: NOW, amountCents: 8000, reviews: [{ decision: 'cancel' }] } })
  })
})

describe('revisões sucessivas (5F.2)', () => {
  const done = past('l')
  const absent: Lesson = { ...done, status: 'student_absence' }
  const keep = (charge: Charge, lesson: Lesson, lessons: Lesson[] = [lesson]) => {
    const r = decideCharge(charge, 'keep', lessons, [], NOW)
    if (!r.ok) throw new Error(r.error)
    return r.value
  }

  it('concluída → falta → manter → concluída → falta: cada divergência avisa uma vez', () => {
    const original = charged(done)
    const basis = structuredClone(original.basis)
    let charge = original
    for (const lesson of [absent, done, absent, done]) {
      expect(needsAttention(charge, [lesson])).toBe(true)
      charge = keep(charge, lesson)
      expect(needsAttention(charge, [lesson])).toBe(false)
      expect(decideCharge(charge, 'keep', [lesson], [], NOW).ok).toBe(false)
      expect(charge.reviews!.at(-1)!.seen).toEqual(basisOf(lesson, [lesson]))
    }
    expect(charge.reviews).toHaveLength(4)
    expect(charge.basis).toEqual(basis)
    expect(original.reviews).toBeUndefined()
    expect([charge.amountCents, charge.cancelledAt]).toEqual([8000, undefined])
  })

  it('aviso pendente é único e some se a aula volta ao que foi analisado', () => {
    const kept = keep(charged(done), absent)
    expect(attentionReason(kept, [done])).toBe('A aula passou de falta do aluno para concluída.')
    expect(attentionReason(kept, [absent])).toBeNull()
    expect(kept.reviews).toHaveLength(1)
  })

  const base = { ...cancel(past('l')), resolution: 'pending' as const }
  const cancellation = base.cancellation!
  const makeup = past('m', { kind: 'makeup', makeupForId: 'l', status: 'scheduled', priceCents: 0 })
  it.each<[string, Lesson[], RegExp]>([
    ['responsável', [{ ...base, cancellation: { ...cancellation, by: 'teacher' } }], /de aluno para professora/],
    ['motivo', [{ ...base, cancellation: { ...cancellation, reason: 'outro' } }], /motivo/],
    ['data do cancelamento', [{ ...base, cancellation: { ...cancellation, cancelledAt: NOW } }], /data do cancelamento/],
    ['desfecho', [{ ...base, resolution: 'lost' }], /para aula perdida/],
    ['reposição vinculada', [base, makeup], /vínculo de reposição/],
  ])('mesmo status, muda %s', (_, lessons, expected) => {
    const charge = charged(base)
    expect(attentionReason(charge, [base])).toBeNull()
    expect(attentionReason(charge, lessons)).toMatch(expected)
    const kept = keep(charge, lessons[0]!, lessons)
    expect(needsAttention(kept, lessons)).toBe(false)
    expect(needsAttention(kept, [base])).toBe(true)
  })

  it('reposição que troca a aula original avisa', () => {
    const rep = past('m', { kind: 'makeup', makeupForId: 'o', priceCents: 0 })
    expect(attentionReason(charged(rep), [{ ...rep, makeupForId: 'outra' }])).toMatch(/vínculo/)
  })

  it('cobrança antiga, sem os campos novos, não gera falso aviso e passa a registrá-los ao revisar', () => {
    const old = { status: 'cancelled' as const, removed: false, start: base.start.getTime(), durationMinutes: base.durationMinutes, priceCents: base.priceCents }
    const legacy: Charge = { ...charged(base), basis: old }
    expect(needsAttention(legacy, [base])).toBe(false)
    expect(needsAttention(legacy, [{ ...base, resolution: 'lost' }])).toBe(false) // não havia registro para comparar
    const reviewedOld: Charge = { ...legacy, reviews: [{ decision: 'keep', decidedAt: NOW, reason: 'x', seen: old }] }
    expect(needsAttention(reviewedOld, [base])).toBe(false)
    const kept = keep(legacy, done)
    expect(kept.basis).toBe(old)
    expect(needsAttention(kept, [base])).toBe(true)
    expect(kept.reviews![0]!.seen).toHaveProperty('cancelledBy', null)
  })

  it('pagamentos e estornos ficam como estão; cancelada não avisa mais', () => {
    const payments: Payment[] = [{ ...paid, reversedAt: NOW }, { ...paid, id: 'p2' }]
    const before = structuredClone(payments)
    const kept = decideCharge(charged(done), 'keep', [absent], payments, NOW)
    if (!kept.ok) throw new Error(kept.error)
    expect(decideCharge(kept.value, 'cancel', [done], payments, NOW)).toMatchObject({ ok: false, error: expect.stringContaining('Estorne') })
    const cancelled = decideCharge(kept.value, 'cancel', [done], [payments[0]!], NOW)
    if (!cancelled.ok) throw new Error(cancelled.error)
    expect(cancelled.value.reviews!.map((r) => r.decision)).toEqual(['keep', 'cancel'])
    expect(needsAttention(cancelled.value, [absent])).toBe(false)
    expect(payments).toEqual(before)
  })
})

describe('política de aula perdida', () => {
  const empty: BillingState = { charges: [], decided: {} }
  const policy = (lost: 'charge' | 'none' | 'review', cancelLate: 'charge' | 'none' | 'review' = 'review') =>
    ({ ...defaultPolicy(), actions: { ...defaultPolicy().actions, lost, cancel_late: cancelLate } })
  const run = (l: Lesson, p = defaultPolicy(), state = empty) => syncCharges(state, [l], [student()], p, NOW)
  const cancelledLesson = cancel(past('o'))
  const lost: Lesson = { ...cancelledLesson, resolution: 'lost' }

  it('é revisão por padrão e substitui a revisão pendente do cancelamento, sem repetir', () => {
    expect(defaultPolicy().actions.lost).toBe('review')
    const state = run(lost, defaultPolicy(), run(cancelledLesson))
    expect(reviewItems(state, [lost], defaultPolicy()).map((r) => r.situation)).toEqual(['lost'])
    expect(state.charges).toEqual([])
  })

  it('cobra ou não conforme a opção, só o que ainda não foi decidido', () => {
    expect(run(lost, policy('charge'), run(cancelledLesson)).charges).toHaveLength(1)
    expect(run(lost, policy('none')).charges).toEqual([])
    const refused = run(cancelledLesson, policy('charge', 'none'))
    expect(run(lost, policy('charge', 'none'), refused).charges).toEqual([])
    const decided = run(lost, policy('none'))
    expect(run(lost, policy('charge'), decided).charges).toEqual([])
  })

  it('respeita a cobrança do cancelamento e não presume cobrança quando ambígua', () => {
    const billed = run(cancelledLesson, policy('charge', 'charge'))
    expect(run(lost, policy('charge', 'charge'), billed).charges).toEqual(billed.charges)
    const byTeacher: Lesson = { ...cancel(past('o'), 'teacher'), resolution: 'lost' }
    const state = run(byTeacher, policy('charge'))
    expect([state.charges.length, reviewItems(state, [byTeacher], policy('charge')).length]).toEqual([0, 1])
  })
})

describe('store e telas', () => {
  async function setup() {
    const data = useDataStore()
    const fin = useFinanceStore()
    const loading = data.load()
    await vi.advanceTimersByTimeAsync(0)
    await loading
    data.students = [student()]
    data.allLessons = []
    fin.charges = []
    fin.decided = {}
    fin.payments = []
    data.allLessons = [
      lessonAt('l', 'a', spDate(2026, 11, 21, 8), { priceCents: 8000 }),
      lessonAt('f', 'a', spDate(2026, 11, 28, 9), { priceCents: 9100 }),
      lessonAt('j', 'a', spDate(2027, 0, 4, 9), { priceCents: 9100 }),
    ]
    data.setLessonOutcome('l', 'completed')
    fin.addPayment({ studentId: 'a', amountCents: 3000, date: '2026-12-21', method: 'pix', allocations: [{ chargeId: fin.charges[0]!.id, cents: 3000 }] })
    return { data, fin }
  }
  const render = async (component: Component, props: Record<string, unknown> = {}) => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    return (await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia).use(router))).replace(/<!--.*?-->/g, '').replace(/\u00a0|&nbsp;/g, ' ')
  }
  const text = (cents: number) => formatCents(cents).replace(/\u00a0/g, ' ')

  it('Home, perfil e Financeiro mostram os mesmos números', async () => {
    const { data, fin } = await setup()
    const month = fin.overview()
    expect(month).toMatchObject({ chargedCents: 8000, receivedCents: 3000, pendingCents: 5000, forecast: { cents: 9100, lessons: 1 }, horizon: { cents: 18_200, lessons: 2 } })
    const profile = effectScope().run(() => useStudentProfile(() => data.studentsById.a!))!
    expect(profile.finance.value).toEqual(fin.overview('2026-12', 'a'))
    const home = await render(HomeView)
    const summary = await render(SummaryTab, { month: '2026-12', studentId: '' })
    const detail = await render(StudentDetailView, { id: 'a' })
    for (const html of [home, summary, detail]) for (const cents of [9100, 3000]) expect(html).toContain(text(cents))
    for (const cents of [8000, 18_200]) expect(detail).toContain(text(cents))
  })

  it('o aviso mostra aula, cobrança e motivo, e a decisão encerra sem tocar em pagamentos', async () => {
    const { data, fin } = await setup()
    data.setLessonOutcome('l', 'student_absence')
    const html = await render(ChargesTab, { month: '2026-12', studentId: '' })
    for (const part of ['Cobranças a conferir (1)', '21/12/2026 08:00', text(8000), 'para falta do aluno', 'Manter cobrança']) expect(html).toContain(part)
    const payments = fin.payments
    expect(fin.reviewCharge(fin.charges[0]!.id, 'cancel').ok).toBe(false)
    expect(fin.reviewCharge(fin.charges[0]!.id, 'keep').ok).toBe(true)
    expect(fin.payments).toBe(payments)
    data.allLessons = [...data.allLessons]
    expect(fin.charges).toHaveLength(1)
    expect(await render(ChargesTab, { month: '2026-12', studentId: '' })).not.toContain('Cobranças a conferir')
  })

  it('aula perdida e reposição não geram segunda cobrança', async () => {
    const { data, fin } = await setup()
    fin.savePolicy({ ...fin.policy, actions: { ...fin.policy.actions, lost: 'charge', makeup: 'charge', cancel_late: 'charge' } })
    data.cancelLesson('f', { reason: 'x', by: 'student' })
    expect(fin.charges).toHaveLength(1) // cancelada com antecedência: em revisão
    data.markLessonLost('f')
    expect(fin.charges.map((c) => c.occurrenceKey)).toEqual(['l', 'f'])
    data.allLessons = [...data.allLessons, past('rep', { kind: 'makeup', makeupForId: 'f', priceCents: 0 })]
    expect(fin.charges).toHaveLength(2)
  })
})
