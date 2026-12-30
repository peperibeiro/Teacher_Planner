import { createPinia, setActivePinia } from 'pinia'
// Datas da store seguem o relógio real.
import { beforeEach, describe, expect, it } from 'vitest'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { dayKey } from './calendar'
import { addDaysKey } from './dateKey'
import { defaultPolicy, forecast, syncCharges, createCharge, type Charge } from './finance'
import type { Lesson, Student } from './types'

const DAY = 86_400_000
const at = (days: number) => new Date(NOW.getTime() + days * DAY)
const student = (over: Partial<Student> = {}): Student => ({
  id: 's1', name: 'Ana', level: 'A1', objective: '', notes: '', colorKey: 'rose', priceCents: 8000, priceModel: 'hourly', status: 'active',
  absencePolicy: 'unset', pauses: [], schedule: { startDate: '2026-12-01', slots: [] }, ...over,
})
const origin = (id = 'a'): Lesson => lessonAt(id, 's1', at(-5), {
  durationMinutes: 60, status: 'cancelled', resolution: 'makeup_scheduled', priceCents: 8000, hourlyCents: 8000,
  cancellation: { by: 'student', reason: 'x', cancelledAt: at(-5), previousStatus: 'scheduled' },
})
const makeup = (min: number, over: Partial<Lesson> = {}): Lesson =>
  lessonAt('mk', 's1', at(-1), { durationMinutes: min, kind: 'makeup', makeupForId: 'a', priceCents: 0, status: 'completed', ...over })
const policy = (makeupAction: 'charge' | 'review' = 'charge') => {
  const p = defaultPolicy()
  p.actions.makeup = makeupAction
  return p
}
const originCharge = (cancelled = false): Charge => {
  const r = createCharge([], { studentId: 's1', description: 'Origem', amountCents: 8000, date: '2026-12-16', due: '2026-12-30' }, origin(), [origin()], 'charge:a', NOW)
  if (!r.ok) throw new Error(r.error)
  return { ...r.value, cancelledAt: cancelled ? NOW : undefined }
}
const run = (min: number, charges: Charge[] = [], who = student(), p = policy()) => syncCharges({ charges, decided: {} }, [origin(), makeup(min)], [who], p, NOW)

function store(min: number, p = policy(), who = student()) {
  setActivePinia(createPinia())
  const data = useDataStore()
  data.students = [who]
  data.status = 'ready'
  const fin = useFinanceStore()
  fin.policy = p
  return { data, fin, finish: () => { data.allLessons = [origin(), makeup(min)] } }
}

describe('crédito de origem', () => {
  it('cobrança pendente vale como crédito; coberta não cobra', () => {
    expect(run(60, [originCharge()]).charges).toHaveLength(1)
  })
  it('cancelada não é crédito: 2h a R$ 80/h cobram R$ 160, preservando a cancelada e sem duplicar', () => {
    const state = run(120, [originCharge(true)])
    expect(state.charges.map((c) => [c.amountCents, !!c.cancelledAt])).toEqual([[8000, true], [16000, false]])
    expect(new Set(state.charges.map((c) => c.id)).size).toBe(2)
    expect(syncCharges(state, [origin(), makeup(120)], [student()], policy(), NOW).charges).toBe(state.charges)
  })
  it('sem origem cobrada: duração real por hora, valor fixo no modelo por aula', () => {
    expect(run(120).charges[0]!.amountCents).toBe(16000)
    expect(run(120, [], student({ priceModel: 'fixed' })).charges[0]!.amountCents).toBe(8000)
    expect(run(120, [], student({ priceCents: 0 })).decided['mk:completed']).toBe('review')
  })
  it('revisão manual cobra a duração real; origem paga mantém pagamento e excedente em revisão', () => {
    const a = store(120, policy('review'))
    a.finish()
    const item = a.fin.reviews.find((r) => r.lesson.id === 'mk')!
    expect(a.fin.resolveReview(item.event, true)).toBe(true)
    expect(a.fin.charges.map((c) => c.amountCents)).toEqual([16000])
    expect(a.fin.reviews.filter((r) => r.lesson.id === 'mk')).toEqual([])
  })
  it('cancelar o crédito depois: a reposição volta à revisão, sem cobrança automática', () => {
    const s = store(60)
    s.fin.charges = [originCharge()]
    s.finish()
    const paid = s.fin.addPayment({ studentId: 's1', amountCents: 8000, date: '2026-12-21', method: 'pix', allocations: [{ chargeId: 'charge:a', cents: 8000 }] })
    if (!paid.ok) throw new Error(paid.error)
    expect(s.fin.reviews.filter((r) => r.lesson.id === 'mk')).toEqual([])
    expect(s.fin.voidCharge('charge:a').ok).toBe(false)
    s.fin.reversePayment(paid.value.id)
    expect(s.fin.voidCharge('charge:a').ok).toBe(true)
    const item = s.fin.reviews.find((r) => r.lesson.id === 'mk')!
    expect(s.fin.resolveReview(item.event, false)).toBe(true)
    expect(s.fin.reviews.filter((r) => r.lesson.id === 'mk')).toEqual([])
    expect([s.fin.charges.length, s.fin.payments.length]).toEqual([1, 1])
  })
})

describe('previsão da reposição futura', () => {
  const future = makeup(120, { status: 'scheduled', start: at(2) })
  const get = (charges: Charge[], p = policy(), who = student()) => forecast([origin(), future], charges, p, NOW, '', '', [who])
  it('excedente entra como estimativa sujeita a revisão', () => {
    expect(get([originCharge()])).toEqual({ cents: 0, lessons: 0, toReview: 1, reviewCents: 8000 })
    expect(get([originCharge()], policy(), student({ priceModel: 'fixed' }))).toEqual({ cents: 0, lessons: 0, toReview: 1 })
  })
  it('sem crédito válido: duração integral conforme a política', () => {
    expect(get([originCharge(true)])).toEqual({ cents: 16000, lessons: 1, toReview: 0 })
    expect(get([], policy('review'))).toEqual({ cents: 0, lessons: 0, toReview: 1, reviewCents: 16000 })
  })
  it('não repete cobrança já lançada para a reposição', () => {
    expect(get([{ ...originCharge(), id: 'x', occurrenceKey: 'complement:mk', lessonId: 'mk' }])).toMatchObject({ cents: 0, toReview: 0 })
  })
})

describe('substituição de complemento', () => {
  it('um ativo por vez; o cancelado é preservado e o pagamento exige estorno', () => {
    const s = store(120)
    s.fin.charges = [originCharge()]
    s.finish()
    const event = s.fin.reviews.find((r) => r.excess)!.event
    const first = s.fin.addComplement(event, 8000, true)
    if (!first.ok) throw new Error(first.error)
    expect(s.fin.addComplement(event, 8000, true).ok).toBe(false)
    const paid = s.fin.addPayment({ studentId: 's1', amountCents: 8000, date: '2026-12-21', method: 'pix', allocations: [{ chargeId: first.value.id, cents: 8000 }] })
    if (!paid.ok) throw new Error(paid.error)
    expect(s.fin.addComplement(event, 7000, true).ok).toBe(false)
    expect(s.fin.voidCharge(first.value.id).ok).toBe(false)
    s.fin.reversePayment(paid.value.id)
    expect(s.fin.voidCharge(first.value.id).ok).toBe(true)
    const second = s.fin.addComplement(event, 7000, true)
    if (!second.ok) throw new Error(second.error)
    expect(second.value.id).not.toBe(first.value.id)
    expect(second.value).toMatchObject({ lessonId: 'mk', complement: { replacesChargeId: first.value.id, originChargeIds: ['charge:a'], originLessonIds: ['a'] } })
    expect(s.fin.charges.filter((c) => c.complement && !c.cancelledAt)).toHaveLength(1)
    expect([s.fin.charges.length, s.fin.payments.length]).toEqual([3, 1])
  })
})

describe('reposição com várias origens cancelada', () => {
  beforeEach(() => setActivePinia(createPinia()))
  it('reabre e notifica cada tarefa, sem duplicar nem deixar como lida', async () => {
    const data = useDataStore()
    await data.load()
    data.saveStudent(draft({ name: 'Zeca', slots: [{ weekday: 6, startTime: '07:00', durationMinutes: 60 }, { weekday: 6, startTime: '09:00', durationMinutes: 60 }] }))
    const id = data.students.at(-1)!.id
    const [a, b] = data.allLessons.filter((l) => l.studentId === id)
    const cancel = { reason: 'x', by: 'student' as const }
    data.cancelLesson(a!.id, cancel)
    data.cancelLesson(b!.id, cancel)
    const made = data.scheduleMakeup(a!.id, { date: addDaysKey(dayKey(data.now), 9), time: '05:00', durationMinutes: 120, otherOriginIds: [b!.id] })
    if (!made.ok) throw new Error(made.error)
    const tasks = [a!, b!].map((l) => `resolve_cancellation:${l.id}`)
    data.allNotifications = data.allNotifications.map((n) => ({ ...n, read: true }))
    const before = data.allNotifications.length
    const result = data.cancelLesson(made.makeup.id, cancel)
    expect(result).toMatchObject({ ok: true, reopenedTaskIds: tasks })
    expect(data.allTasks.filter((t) => tasks.includes(t.id)).map((t) => t.status)).toEqual(['pending', 'pending'])
    expect(data.allNotifications).toHaveLength(before)
    expect(data.allNotifications.filter((n) => tasks.includes(n.taskId)).map((n) => n.read)).toEqual([false, false])
  })
})
