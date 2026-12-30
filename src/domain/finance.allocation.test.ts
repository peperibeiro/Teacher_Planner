// 5F.7: distribuição real dos minutos cobrados de reposições.
import { createPinia, setActivePinia } from 'pinia'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { beforeEach, describe, expect, it } from 'vitest'
import LessonCancelActions from '@/features/calendar/LessonCancelActions.vue'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { lessonAt, NOW } from '@/test/helpers'
import {
  allocationUnverified, createCharge, createComplement, defaultPolicy, forecast, makeupCoverage, originCoverage, reviewItems, syncCharges,
  type BillingPolicy, type Charge,
} from './finance'
import type { Lesson, Student } from './types'

const DAY = 86_400_000
const at = (days: number) => new Date(NOW.getTime() + days * DAY)
const student: Student = {
  id: 's1', name: 'Ana', level: 'A1', objective: '', notes: '', colorKey: 'rose', priceCents: 8000, priceModel: 'hourly', status: 'active',
  absencePolicy: 'unset', pauses: [], schedule: { startDate: '2026-12-01', slots: [] },
}
const original = (id: string, days: number, over: Partial<Lesson> = {}): Lesson => lessonAt(id, 's1', at(days), {
  durationMinutes: 60, status: 'cancelled', resolution: 'makeup_scheduled', priceCents: 8000, hourlyCents: 8000,
  cancellation: { by: 'student', reason: 'x', cancelledAt: at(days), previousStatus: 'scheduled' }, ...over,
})
const makeup = (id: string, origins: string[], minutes: number, over: Partial<Lesson> = {}): Lesson => lessonAt(id, 's1', at(-1), {
  kind: 'makeup', status: 'completed', durationMinutes: minutes, priceCents: 0, makeupForId: origins[0],
  ...(origins.length > 1 ? { makeupForIds: origins } : {}), ...over,
})
const A = original('a', -5)
const B = original('b', -4)
const map = (lessons: Lesson[]) => new Map(lessons.map((l) => [l.id, l]))
const values = { studentId: 's1', description: 'x', amountCents: 8000, date: '2026-12-16', due: '2026-12-30' }
const charging: BillingPolicy = { ...defaultPolicy(), actions: { ...defaultPolicy().actions, makeup: 'charge' } }
const launch = (lesson: Lesson, lessons: Lesson[]): Charge => {
  const r = createCharge([], values, lesson, lessons, 'cc', NOW)
  if (!r.ok) throw new Error(r.error)
  return r.value
}
const legacy = (over: Partial<Charge> = {}): Charge => ({
  ...values, id: 'old', source: 'auto', occurrenceKey: 'a', lessonId: 'c', coversLessonIds: ['a', 'b'],
  hourly: { rateCents: 8000, minutes: 60 }, createdAt: NOW, revisions: [], ...over,
})

describe('distribuição dos minutos', () => {
  it.each([[60, 60, 0], [90, 60, 30], [120, 60, 60], [150, 60, 60]])('cobrança de %i min em duas origens de 60: %i e %i, na ordem escolhida', (minutes, first, second) => {
    const C = makeup('c', ['a', 'b'], minutes)
    const charge = launch(C, [A, B, C])
    expect(charge.coverageAllocations).toEqual([{ originLessonId: 'a', coveredMinutes: first }, { originLessonId: 'b', coveredMinutes: second }])
    // A reposição é cancelada e outra usa as mesmas origens: só o que foi pago dá crédito.
    const C2 = { ...C, status: 'cancelled' as const }
    const D = makeup('d', ['c'], 120)
    expect(makeupCoverage(D, map([A, B, C2, D]), [charge])).toMatchObject({ billedMinutes: first + second, remainingMinutes: 120 - first - second, ambiguous: false })
  })

  it('a ordem de seleção decide quem recebe os minutos', () => {
    const C = makeup('c', ['b', 'a'], 60)
    expect(launch(C, [A, B, C]).coverageAllocations).toEqual([{ originLessonId: 'b', coveredMinutes: 60 }, { originLessonId: 'a', coveredMinutes: 0 }])
  })

  it('o lançamento automático grava a distribuição; cobrança paga ou não vale, cancelada não', () => {
    const C = makeup('c', ['a', 'b'], 60)
    const synced = syncCharges({ charges: [], decided: {} }, [{ ...A, resolution: 'pending' }, { ...B, resolution: 'pending' }, C], [student], charging, NOW)
    const made = synced.charges.find((c) => c.lessonId === 'c')!
    expect(made.coverageAllocations?.map((a) => a.coveredMinutes)).toEqual([60, 0])
    const lessons = map([A, B, C])
    expect(originCoverage('a', lessons, [made]).minutes).toBe(60)
    expect(originCoverage('b', lessons, [made]).minutes).toBe(0)
    expect(originCoverage('a', lessons, [{ ...made, cancelledAt: NOW }]).minutes).toBe(0)
  })

  it('a origem sem minutos pode ser cobrada; a coberta não, e nada conta duas vezes', () => {
    const C = makeup('c', ['a', 'b'], 60)
    const charge = launch(C, [A, B, C])
    const all = [A, B, C]
    expect(createCharge([charge], values, B, all, 'b', NOW).ok).toBe(true)
    expect(createCharge([charge], values, A, all, 'a', NOW).ok).toBe(false)
    expect(originCoverage('a', map(all), [charge, { ...charge, id: 'dup' }]).minutes).toBe(60)
    // Distribuição que excede o cobrado não é aceita.
    const inflated = { ...charge, coverageAllocations: [{ originLessonId: 'a', coveredMinutes: 60 }, { originLessonId: 'b', coveredMinutes: 60 }] }
    expect(originCoverage('b', map(all), [inflated]).minutes).toBe(0)
  })

  it('complemento cobre só o excedente; o de reposição cancelada bloqueia até ser resolvido', () => {
    const C = makeup('c', ['a', 'b'], 60)
    const charge = launch(C, [A, B, C])
    const C2 = { ...C, status: 'cancelled' as const }
    const D = makeup('d', ['c'], 120)
    const lessons = [A, B, C2, D]
    const state = { charges: [charge], decided: { 'd:completed': 'none' as const, 'd:completed:credit': 'none' as const } }
    const item = reviewItems(state, lessons, charging).find((i) => i.lesson.id === 'd')!
    expect(item.excess).toMatchObject({ minutes: 60, billedMinutes: 60 })
    const comp = createComplement(state.charges, item, 8000, true, student, lessons, charging, NOW)
    if (!comp.ok) throw new Error(comp.error)
    const charges = [charge, comp.value]
    expect(makeupCoverage(D, map(lessons), charges)).toMatchObject({ fromOrigins: 60, fromComplement: 60, remainingMinutes: 0 })
    const E = makeup('e', ['c'], 120)
    const after = [A, B, C2, { ...D, status: 'cancelled' as const }, E]
    expect(makeupCoverage(E, map(after), charges).ambiguous).toBe(true)
    expect(makeupCoverage(E, map(after), [charge, { ...comp.value, cancelledAt: NOW }]).ambiguous).toBe(false)
  })
})

describe('registros antigos sem distribuição', () => {
  const C = makeup('c', ['a', 'b'], 60, { status: 'cancelled' })
  const D = makeup('d', ['c'], 120)
  const lessons = [{ ...A, resolution: 'pending' as const }, { ...B, resolution: 'pending' as const }, C, D]

  it('não presume cobertura, pede revisão e bloqueia novos lançamentos', () => {
    const old = legacy()
    expect(allocationUnverified(old, map(lessons))).toBe(true)
    expect(makeupCoverage(D, map(lessons), [old])).toMatchObject({ billedMinutes: 0, ambiguous: true })
    for (const target of [B, D]) expect(createCharge([old], values, target, lessons, 'n', NOW).ok).toBe(false)
    const state = { charges: [old], decided: {} }
    const synced = syncCharges(state, lessons, [student], charging, NOW)
    expect(synced.charges).toEqual([old])
    const items = reviewItems(synced, lessons, charging)
    const item = items.find((i) => i.lesson.id === 'd')!
    expect(item.ambiguous).toBe(true)
    expect(createComplement([old], item, 8000, true, student, lessons, charging, NOW).ok).toBe(false)
    // Registro preservado: nada foi recalculado nem gravado nele.
    expect(old).toEqual(legacy())
  })

  it('cancelar o registro antigo esclarece a cobertura', () => {
    expect(makeupCoverage(D, map(lessons), [legacy({ cancelledAt: NOW })]).ambiguous).toBe(false)
  })

  it('origem única com minutos registrados é verificável; sem minutos, não', () => {
    const one = legacy({ coversLessonIds: ['a'] })
    expect(originCoverage('a', map(lessons), [one])).toEqual({ minutes: 60, unclear: false })
    expect(originCoverage('a', map(lessons), [{ ...one, hourly: undefined }])).toEqual({ minutes: 0, unclear: true })
  })

  it('a previsão mostra o excedente como revisão, sem somar ao previsto', () => {
    const next = makeup('d', ['a', 'b'], 120, { status: 'scheduled', start: at(1) })
    const all = [A, B, next]
    const C1 = makeup('c', ['a', 'b'], 60, { status: 'cancelled' })
    const charge = launch({ ...C1, status: 'completed' }, [A, B, C1])
    expect(forecast(all, [charge], charging, NOW, '', '', [student])).toMatchObject({ cents: 0, toReview: 1, reviewCents: 8000 })
    expect(forecast(all, [legacy()], charging, NOW, '', '', [student])).toMatchObject({ cents: 0, toReview: 1 })
  })
})

describe('resumo na aula', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('mostra minutos das origens, complementos, total e excedente', async () => {
    const C = makeup('c', ['a', 'b'], 120, { status: 'scheduled', start: at(2) })
    const data = useDataStore()
    data.students = [student]
    data.allLessons = [A, B, C]
    useFinanceStore().charges = [legacy({ lessonId: 'x', coversLessonIds: ['a'], coverageAllocations: [{ originLessonId: 'a', coveredMinutes: 60 }] })]
    const app = createSSRApp({ render: () => h(LessonCancelActions, { lesson: C }) })
    app.use((await import('pinia')).getActivePinia()!)
    const html = (await renderToString(app)).replace(/<!--.*?-->|<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    expect(html).toContain('Aulas originais 2h')
    expect(html).toContain('Coberto por complementos 0 min')
    expect(html).toMatch(/Total coberto 1h.*Excedente 1h/)
  })
})
