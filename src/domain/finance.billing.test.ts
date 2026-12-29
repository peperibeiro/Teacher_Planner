import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { isBillingOn, setBilling } from './billing'
import { compositionOf, defaultPolicy, forecast, syncCharges, reviewItems, type BillingState } from './finance'
import { changePrice, composition, hourlyAmount, lessonPrice, priceOn } from './price'
import { emptyForm, formFromStudent } from './studentForm'
import { planSaveStudent } from './studentPlan'
import type { Lesson, Student } from './types'

const student = (over: Partial<Student> = {}): Student => ({
  id: 's1', name: 'Ana', level: 'A1', objective: '', notes: '', colorKey: 'rose', priceCents: 8000, status: 'active',
  absencePolicy: 'unset', pauses: [], schedule: { startDate: '2026-12-01', slots: [] }, ...over,
})
const DAY = 86_400_000
const at = (days: number) => new Date(NOW.getTime() + days * DAY)
const lesson = (id: string, days: number, over: Partial<Lesson> = {}) => lessonAt(id, 's1', at(days), { durationMinutes: 60, ...over })
const done = (id: string, days = -1, over: Partial<Lesson> = {}) => lesson(id, days, { status: 'completed', ...over })
const policy = () => { const p = defaultPolicy(); p.actions.makeup = 'charge'; return p }
const empty: BillingState = { charges: [], decided: {} }
const run = (lessons: Lesson[], students = [student()], state = empty, p = policy()) => syncCharges(state, lessons, students, p, NOW)

describe('preço por hora e por aula', () => {
  it.each([[15, 2000], [30, 4000], [45, 6000], [60, 8000], [90, 12000], [120, 16000]])('%i min', (min, cents) => {
    expect(hourlyAmount(8000, min)).toBe(cents)
    expect(lessonPrice(student({ priceModel: 'hourly' }), '2026-12-21', min)).toEqual({ priceCents: cents, hourlyCents: 8000 })
    expect(lessonPrice(student({ priceModel: 'fixed' }), '2026-12-21', min).priceCents).toBe(8000)
    expect(lessonPrice(student(), '2026-12-21', min).priceCents).toBe(8000) // sem modelo = fixo
  })
  it('arredonda só o resultado, em centavos, e mostra a composição', () => {
    expect(hourlyAmount(8001, 45)).toBe(6001)
    expect(hourlyAmount(9999, 50)).toBe(8333)
    expect(composition(8000, 120).replace(/\s/g, ' ')).toBe('2h × R$ 80,00/h = R$ 160,00')
  })
  it('histórico guarda modelo, valor e vigência; o antigo continua fixo', () => {
    const history = changePrice(student(), 8000, '2027-01-01', 'hourly')
    expect(history.map((p) => [p.priceCents, p.model, p.from])).toEqual([[8000, undefined, '0000-01-01'], [8000, 'hourly', '2027-01-01']])
    const s = student({ priceHistory: history, priceModel: 'hourly' })
    expect(lessonPrice(s, '2026-12-31', 30).priceCents).toBe(8000)
    expect(lessonPrice(s, '2027-01-01', 30).priceCents).toBe(4000)
    expect(priceOn(s, '2026-12-31')).toBe(8000)
  })
  it('novo cadastro sugere por hora; editar preço antigo preserva o fixo', () => {
    expect(emptyForm('2026-12-21').priceModel).toBe('hourly')
    expect(formFromStudent(student(), '2026-12-21').priceModel).toBe('fixed')
    const ctx = { students: [student()], lessons: [], now: NOW } as never
    const saved = planSaveStudent(ctx, { ...draft({}), priceCents: 9000, startDate: '2026-12-21', slots: [] } as never, { id: 's1' }).student!
    expect(saved.priceHistory!.every((p) => p.model !== 'hourly')).toBe(true)
  })
  it('mesmo cálculo na cobrança e na previsão; mudança futura não altera cobrança', () => {
    const price = lessonPrice(student({ priceModel: 'hourly' }), '2026-12-20', 90)
    const state = run([done('a', -1, { durationMinutes: 90, ...price })])
    expect(state.charges[0]!.amountCents).toBe(12000)
    expect(compositionOf(state.charges[0]!)).toContain('1h30 ×')
    expect(forecast([lesson('f', 2, { durationMinutes: 90, ...price })], [], policy(), NOW, '').cents).toBe(12000)
    expect(run([done('a', -1, { priceCents: 99999 })], [student()], state).charges).toBe(state.charges)
  })
})

describe('controle de cobranças', () => {
  const off = setBilling(undefined, false, at(-10).getTime())!
  const reactivated = setBilling(off, true, NOW.getTime())!
  it.each(['geral', 'individual'])('controle %s: sem cobrança, previsão ou revisão; reativar não retroage', (kind) => {
    const config = (list: typeof off) => {
      const p = policy()
      if (kind === 'geral') p.off = list
      return { p, students: [student(kind === 'geral' ? {} : { billingOff: list })] }
    }
    const lessons = [done('a', -5), done('m', -4, { status: 'student_absence' })]
    const a = config(off)
    const state = run(lessons, a.students, empty, a.p)
    expect(state.charges).toEqual([])
    expect(reviewItems(state, lessons, a.p)).toEqual([])
    expect(forecast([lesson('f', 2)], [], a.p, NOW, '', '', a.students).cents).toBe(0)
    const b = config(reactivated)
    expect(run(lessons, b.students, state, b.p).charges).toEqual([])
    // Ocorrida enquanto desligado e só concluída depois: também não cobra.
    expect(run([done('late', -3)], b.students, empty, b.p).charges).toEqual([])
    expect(run([done('new', 1)], b.students, empty, b.p).charges).toHaveLength(1)
    expect(forecast([lesson('f', 2)], [], b.p, NOW, '', '', b.students).cents).toBe(8000)
  })
  it('ativo por padrão', () => expect(isBillingOn(undefined)).toBe(true))
  it('store: desligar preserva o histórico e permite lançamento manual', () => {
    setActivePinia(createPinia())
    const data = useDataStore()
    data.students = [student()]
    data.status = 'ready'
    const fin = useFinanceStore()
    data.allLessons = [done('a')]
    expect(fin.charges).toHaveLength(1)
    fin.setEnabled(false)
    data.allLessons = [...data.allLessons, done('b')]
    expect(fin.charges).toHaveLength(1)
    expect(fin.addCharge({ studentId: 's1', description: 'Avulsa', amountCents: 1234, date: '2026-12-21', due: '2026-12-28' }).ok).toBe(true)
    expect(fin.savePolicy(defaultPolicy())).toBe(true)
    expect(fin.enabled).toBe(false)
    fin.setEnabled(true)
    fin.sync()
    expect(fin.charges.map((c) => c.amountCents)).toEqual([8000, 1234])
  })
})

describe('reposições', () => {
  beforeEach(() => setActivePinia(createPinia()))
  const origin = (id: string, days: number) => lesson(id, days, { status: 'cancelled', resolution: 'makeup_scheduled', cancellation: { by: 'student', reason: 'x', cancelledAt: at(days), previousStatus: 'scheduled' } })
  const makeup = (of: string, min: number, id = `mk-${of}`) => done(id, -1, { kind: 'makeup', makeupForId: of, priceCents: 0, durationMinutes: min })
  const charged = (...ids: string[]) => ids.reduce((s, id) => run([done(id, -3)], [student()], s), empty)

  it('crédito suficiente: nenhuma cobrança nem revisão', () => {
    const lessons = [origin('a', -3), makeup('a', 60)]
    const state = run(lessons, [student()], charged('a'))
    expect(state.charges).toHaveLength(1)
    expect(reviewItems(state, lessons, policy())).toEqual([])
  })
  it('várias origens, cada reposição com seu vínculo: sem duplicar', () => {
    const lessons = [origin('a', -3), origin('b', -2), makeup('a', 60), makeup('b', 60)]
    expect(run(lessons, [student()], charged('a', 'b')).charges).toHaveLength(2)
  })
  it('crédito insuficiente vai para revisão, sem cobrar a diferença', () => {
    const lessons = [origin('a', -3), makeup('a', 120)]
    const state = run(lessons, [student()], charged('a'))
    expect(state.charges).toHaveLength(1)
    expect(reviewItems(state, lessons, policy())).toMatchObject([{ excess: { minutes: 60 } }])
  })
  it('origem sem cobrança segue a política, uma única vez', () => {
    const lessons = [origin('a', -3), makeup('a', 60)]
    const state = run(lessons)
    expect(state.charges).toHaveLength(1)
    expect(run(lessons, [student()], state).charges).toHaveLength(1)
    const review = run(lessons, [student()], empty, defaultPolicy())
    expect(review.charges).toEqual([])
    expect(reviewItems(review, lessons, defaultPolicy()).length).toBeGreaterThan(0)
  })
})
