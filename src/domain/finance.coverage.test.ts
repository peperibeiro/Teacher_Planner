// 5F.6: cobertura única de reposições, canceladas, várias origens, previsão, tarefas e formulário.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useCancellationResolution } from '@/features/tasks/useCancellationResolution'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { lessonAt, NOW } from '@/test/helpers'
import { planCancellation } from './cancellation'
import {
  createCharge, createComplement, defaultPolicy, forecast, makeupCoverage, reviewItems, syncCharges, type BillingState, type Charge,
} from './finance'
import type { Lesson, Student, Task } from './types'

const DAY = 86_400_000
const at = (days: number) => new Date(NOW.getTime() + days * DAY)
const student: Student = {
  id: 's1', name: 'Ana', level: 'A1', objective: '', notes: '', colorKey: 'rose', priceCents: 8000, priceModel: 'hourly', status: 'active',
  absencePolicy: 'unset', pauses: [], schedule: { startDate: '2026-12-01', slots: [] },
}
const cancelled = (id: string, days: number, over: Partial<Lesson> = {}): Lesson => lessonAt(id, 's1', at(days), {
  durationMinutes: 60, status: 'cancelled', resolution: 'pending', priceCents: 8000, hourlyCents: 8000,
  cancellation: { by: 'student', reason: 'x', cancelledAt: at(days), previousStatus: 'scheduled' }, ...over,
})
const makeup = (id: string, origins: string[], minutes = 120, over: Partial<Lesson> = {}): Lesson => lessonAt(id, 's1', at(-1), {
  kind: 'makeup', status: 'completed', durationMinutes: minutes, priceCents: 0, makeupForId: origins[0],
  ...(origins.length > 1 ? { makeupForIds: origins } : {}), ...over,
})
const A = cancelled('a', -5, { resolution: 'makeup_scheduled' })
const B = cancelled('b', -4, { resolution: 'makeup_scheduled' })
const charge = (id: string, key: string, over: Partial<Charge> = {}): Charge => ({
  id, studentId: 's1', description: id, amountCents: 8000, date: '2026-12-16', due: '2026-12-30', source: 'manual',
  occurrenceKey: key, lessonId: key, createdAt: NOW, revisions: [], ...over,
})
const complement = (of: string, over: Partial<Charge> = {}): Charge => charge(`comp-${of}`, `complement:${of}`, {
  lessonId: of, complement: { excessMinutes: 60, billedMinutes: 60, originLessonIds: ['a', 'b'], originChargeIds: ['ca'] }, ...over,
})
const byId = (lessons: Lesson[]) => new Map(lessons.map((l) => [l.id, l]))
const policy = () => defaultPolicy()
const decided = { 'c:completed': 'none' as const, 'c:completed:credit': 'none' as const }

describe('cobertura única', () => {
  const C = makeup('c', ['a', 'b'])
  const lessons = [A, B, C]

  it('pendente, parcial ou paga dá crédito; cancelada não', () => {
    expect(makeupCoverage(C, byId(lessons), [charge('ca', 'a'), charge('cb', 'b')])).toMatchObject({ billedMinutes: 120, remainingMinutes: 0, ambiguous: false })
    expect(makeupCoverage(C, byId(lessons), [charge('ca', 'a', { cancelledAt: NOW }), charge('cb', 'b')])).toMatchObject({ billedMinutes: 60, remainingMinutes: 60 })
    // Duas cobranças da mesma origem não somam duas vezes.
    expect(makeupCoverage(C, byId(lessons), [charge('ca', 'a'), charge('ca2', 'a')]).billedMinutes).toBe(60)
  })

  it('origem cobrada cancelada com complemento ativo: sobra uma hora e volta à revisão, sem cobrar sozinha', () => {
    const charges = [charge('ca', 'a', { cancelledAt: NOW }), complement('c')]
    expect(makeupCoverage(C, byId(lessons), charges)).toMatchObject({ billedMinutes: 0, complementMinutes: 60, remainingMinutes: 60 })
    const state: BillingState = { charges, decided }
    expect(syncCharges(state, lessons, [student], policy(), NOW).charges).toEqual(charges)
    const item = reviewItems(state, lessons, policy()).find((i) => i.lesson.id === 'c')!
    expect(item.excess).toMatchObject({ minutes: 60, billedMinutes: 0, complementMinutes: 60 })
    // Novo complemento só do que falta; os registros anteriores ficam.
    const next = createComplement(charges, item, 8000, true, student, lessons, policy(), NOW)
    if (!next.ok) throw new Error(next.error)
    expect(next.value.id).not.toBe('comp-c')
    expect(createComplement([...charges, next.value], item, 8000, true, student, lessons, policy(), NOW).ok).toBe(false)
    expect(reviewItems({ charges: [...charges, next.value], decided }, lessons, policy()).some((i) => i.lesson.id === 'c')).toBe(false)
  })

  it('complemento cancelado não cobre', () => {
    expect(makeupCoverage(C, byId(lessons), [charge('ca', 'a'), complement('c', { cancelledAt: NOW })])).toMatchObject({ complementMinutes: 0, remainingMinutes: 60 })
  })

  it('cobrança integral cobre todas as origens, mesmo usada depois como origem de outra reposição', () => {
    const C2 = makeup('c', ['a', 'b'], 120, { status: 'cancelled' })
    const D = makeup('d', ['c'], 120)
    const all = [A, B, C2, D]
    const integral = charge('cc', 'a', {
      lessonId: 'c', amountCents: 16000, coversLessonIds: ['a', 'b'],
      coverageAllocations: [{ originLessonId: 'a', coveredMinutes: 60 }, { originLessonId: 'b', coveredMinutes: 60 }],
    })
    expect(makeupCoverage(D, byId(all), [integral])).toMatchObject({ billedMinutes: 120, remainingMinutes: 0, ambiguous: false })
    expect(makeupCoverage(D, byId(all), [integral]).billed.map((b) => b.lessonId)).toEqual(['a', 'b'])
    const synced = syncCharges({ charges: [integral], decided: {} }, all, [student], { ...policy(), actions: { ...policy().actions, makeup: 'charge' } }, NOW)
    expect(synced.charges).toEqual([integral])
    expect(reviewItems(synced, all, policy()).some((i) => i.lesson.id === 'd')).toBe(false)
    // As origens não podem ser cobradas outra vez, qualquer que seja o occurrenceKey.
    expect(createCharge([integral], { studentId: 's1', description: 'b', amountCents: 8000, date: '2026-12-16', due: '2026-12-30' }, B, all, 'x', NOW).ok).toBe(false)
  })

  it('a mesma origem não dá crédito a duas reposições', () => {
    const first = makeup('c', ['a'], 60)
    const second = makeup('e', ['a'], 60, { start: at(0) })
    const all = [A, first, second]
    expect(makeupCoverage(first, byId(all), [charge('ca', 'a')]).billedMinutes).toBe(60)
    expect(makeupCoverage(second, byId(all), [charge('ca', 'a')])).toMatchObject({ billedMinutes: 0, ambiguous: true, remainingMinutes: 60 })
    const synced = syncCharges({ charges: [charge('ca', 'a')], decided: {} }, all, [student], { ...policy(), actions: { ...policy().actions, makeup: 'charge' } }, NOW)
    expect(synced.charges).toHaveLength(1)
    expect(reviewItems(synced, all, policy()).find((i) => i.lesson.id === 'e')?.excess?.minutes).toBe(60)
  })
})

describe('previsão', () => {
  const future = (minutes: number) => makeup('c', ['a', 'b'], minutes, { status: 'scheduled', start: new Date(NOW.getTime() + DAY) })
  const run = (lesson: Lesson, charges: Charge[]) => forecast([A, B, lesson], charges, policy(), NOW, '', '', [student])

  it('coberta não entra; parcial e excedente vão para revisão, sem somar ao previsto', () => {
    expect(run(future(120), [charge('ca', 'a'), charge('cb', 'b')])).toMatchObject({ cents: 0, toReview: 0 })
    expect(run(future(120), [charge('ca', 'a')])).toMatchObject({ cents: 0, toReview: 1, reviewCents: 8000 })
    expect(run(future(120), [charge('ca', 'a', { cancelledAt: NOW }), complement('c')])).toMatchObject({ cents: 0, toReview: 1, reviewCents: 8000 })
    expect(run(future(120), [charge('ca', 'a'), complement('c')])).toMatchObject({ cents: 0, toReview: 0 })
  })
})

describe('store: tarefas e formulário', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(NOW.getTime()))
    setActivePinia(createPinia())
  })
  afterEach(() => vi.useRealTimers())

  const task = (lessonId: string): Task => ({
    id: `resolve_cancellation:${lessonId}`, type: 'resolve_cancellation', studentId: 's1', lessonId, title: 't', description: 'd',
    createdAt: at(-3), dueAt: at(-3), status: 'done', completedAt: at(-2),
  })

  it('cancelar a reposição reabre e notifica todas as tarefas, sem duplicar', () => {
    const data = useDataStore()
    data.students = [student]
    data.allLessons = [A, B, makeup('c', ['a', 'b'], 120, { status: 'scheduled', start: at(2) })]
    data.allTasks = [task('a'), task('b')]
    data.allNotifications = [{ id: 'n:a', taskId: 'resolve_cancellation:a', createdAt: at(-3), read: true }]
    const result = data.cancelLesson('c', { reason: 'y', by: 'student' })
    if (!result.ok) throw new Error(result.error)
    expect(result.reopenedTaskIds).toEqual(['resolve_cancellation:a', 'resolve_cancellation:b'])
    expect(data.allNotifications.map((n) => [n.taskId, n.read])).toEqual([['resolve_cancellation:a', false], ['resolve_cancellation:b', false]])
  })

  it('retorna todas as tarefas criadas', () => {
    const lessons = [A, B, makeup('c', ['a', 'b'], 120, { status: 'scheduled', start: at(2) })]
    const r = planCancellation({ lessons, tasks: [], students: [student] }, 'c', { reason: 'y', by: 'student' }, NOW)
    if (!r.ok) throw new Error(r.error)
    expect(r.createdTasks.map((t) => t.lessonId)).toEqual(['a', 'b'])
  })

  it('mostra totais, não prefere a primeira origem e exige confirmar o tempo não aproveitado', () => {
    const data = useDataStore()
    data.students = [student]
    data.status = 'ready'
    data.allLessons = [cancelled('a', -5), cancelled('b', -4)]
    useFinanceStore().charges = [charge('ca', 'a')]
    const scope = effectScope()
    const r = scope.run(() => useCancellationResolution(() => 'a'))!
    r.startMakeup()
    expect(r.form.duration).toBe('60')
    r.form.others = ['b']
    expect(r.form.duration).toBe('')
    Object.assign(r.form, { date: '2026-12-23', time: '15:00', duration: '90' })
    expect(r.summary.value).toEqual({ total: 120, duration: 90, billed: 60, complement: 0, covered: 60, excess: 30, unused: 30, ambiguous: false })
    r.confirmMakeup()
    expect(r.needsConfirmation.value).toBe(true)
    expect(data.allLessons).toHaveLength(2)
    r.form.confirmUnused = true
    r.form.duration = '75' // mudou o resumo: a confirmação cai
    expect(r.form.confirmUnused).toBe(false)
    r.form.confirmUnused = true
    r.confirmMakeup()
    expect(data.allLessons).toHaveLength(3)
    expect(useFinanceStore().charges.find((c) => c.id === 'ca')).toEqual(charge('ca', 'a'))
    scope.stop()
  })

  it('a origem cancelada e a reposição parcial preservam os registros', () => {
    const before = [charge('ca', 'a', { cancelledAt: NOW }), complement('c')]
    const lessons = [A, B, makeup('c', ['a', 'b'])]
    const synced = syncCharges({ charges: before, decided: {} }, lessons, [student], policy(), NOW)
    expect(synced.charges).toEqual(before)
  })
})
