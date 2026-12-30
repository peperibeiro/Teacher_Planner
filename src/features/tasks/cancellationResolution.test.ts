import { useFinanceStore } from '@/stores/finance'
// Etapa 4B: reposição, aula perdida e cancelamento de reposição (regra, store, tarefas, notificações e interface sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { activeMakeup } from '@/domain/cancellation'
import { dayKey } from '@/domain/calendar'
import { addDaysKey, weekdayOfKey } from '@/domain/dateKey'
import type { MakeupInput } from '@/domain/makeup'
import { spDate } from '@/domain/time'
import type { Lesson } from '@/domain/types'
import LessonCancelActions from '@/features/calendar/LessonCancelActions.vue'
import { useDataStore } from '@/stores/data'
import { draft, lessonAt, NOW } from '@/test/helpers'
import CancellationResolution from './CancellationResolution.vue'
import { useCancellationResolution } from './useCancellationResolution'

const monthForecast = () => useFinanceStore().overview().forecast

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

// NOW = segunda, 21/12/2026, 10:00. Maria tem aula segunda e quinta às 09:00 (60 min).
const orig = lessonAt('orig', 'maria', spDate(2026, 11, 21, 6, 0), { durationMinutes: 60, priceCents: 1234 })
const TASK = 'resolve_cancellation:orig'
/** 22/12 (terça) às 11:00: livre nos dados de exemplo. */
const slot: MakeupInput = { date: '2026-12-22', time: '11:00', durationMinutes: 60 }
const cancel = { reason: 'Viagem', by: 'student' as const }

async function setup(...extra: Lesson[]) {
  const data = useDataStore()
  await data.load()
  data.allLessons = [...data.allLessons, orig, ...extra]
  data.cancelLesson('orig', cancel)
  return data
}
const get = (id: string) => useDataStore().allLessons.find((l) => l.id === id)!
const resolveTasks = () => useDataStore().allTasks.filter((t) => t.type === 'resolve_cancellation' && t.lessonId === 'orig')
const makeups = () => useDataStore().allLessons.filter((l) => l.makeupForId === 'orig')
const snapshot = () => {
  const d = useDataStore()
  return JSON.stringify([d.allLessons, d.allTasks, d.allNotifications, d.students])
}
function schedule(input: MakeupInput = slot) {
  const result = useDataStore().scheduleMakeup('orig', input)
  if (!result.ok) throw new Error(result.error)
  return result.makeup
}
/** Recusado: confere o motivo e que nada mudou. */
function refused(input: MakeupInput, error: string) {
  const before = snapshot()
  expect(useDataStore().scheduleMakeup('orig', input)).toMatchObject({ ok: false, error })
  expect(snapshot()).toBe(before)
}

describe('reposição', () => {
  it('cria a aula vinculada, sem valor, com id novo; atualiza a original e conclui a tarefa', async () => {
    const data = await setup()
    const students = JSON.stringify(data.students)
    const ids = new Set(data.allLessons.map((l) => l.id))
    const made = schedule()
    expect(ids.has(made.id)).toBe(false)
    expect(get(made.id)).toEqual({ id: made.id, studentId: 'maria', start: made.start, durationMinutes: 60, kind: 'makeup', status: 'scheduled', priceCents: 0, makeupForId: 'orig' })
    expect(made.start.getTime()).toBe(spDate(2026, 11, 22, 11, 0).getTime())
    expect(get('orig')).toMatchObject({ status: 'cancelled', resolution: 'makeup_scheduled', priceCents: 1234 })
    expect(resolveTasks()).toEqual([expect.objectContaining({ id: TASK, status: 'done', completedAt: expect.any(Date) })])
    expect(data.allNotifications.find((n) => n.taskId === TASK)!.read).toBe(true)
    expect(JSON.stringify(data.students)).toBe(students) // recorrência intacta
    expect(data.lessons.some((l) => l.id === made.id)).toBe(true)
  })

  it('recusa repetição e uma segunda reposição ativa, inclusive concluída ou com falta', async () => {
    const data = await setup()
    const made = schedule()
    refused(slot, 'has_makeup')
    refused({ ...slot, time: '15:00' }, 'has_makeup')
    expect(data.markLessonLost('orig')).toEqual({ ok: false, error: 'has_makeup' })
    expect(makeups()).toHaveLength(1)
    for (const status of ['completed', 'student_absence', 'teacher_absence'] as const) {
      data.allLessons = data.allLessons.map((l) => (l.id === made.id ? { ...l, status } : l.id === 'orig' ? { ...l, resolution: 'pending' } : l))
      refused({ ...slot, time: '15:00' }, 'has_makeup')
    }
  })

  it.each<[Partial<MakeupInput>, string]>([
    [{ date: '' }, 'invalid_date'],
    [{ date: '2026-02-30' }, 'invalid_date'],
    [{ time: '24:00' }, 'invalid_time'],
    [{ durationMinutes: 50 }, 'invalid_duration'],
    [{ durationMinutes: 510 }, 'invalid_duration'],
    [{ date: '2026-12-20' }, 'past'],
    [{ date: '2026-12-21', time: '10:00' }, 'past'],
  ])('recusa %o', async (over, error) => {
    await setup()
    refused({ ...slot, ...over }, error)
  })

  it('conflita por sobreposição real com qualquer aluno; aulas encostadas não conflitam', async () => {
    await setup(lessonAt('busy', 'joana', spDate(2026, 11, 22, 12, 0), { durationMinutes: 60 }))
    refused({ ...slot, time: '11:30' }, 'conflict')
    refused({ ...slot, time: '12:30' }, 'conflict')
    expect(schedule({ ...slot, time: '13:00' }).id).toBeTruthy() // começa quando a outra termina
  })

  it('canceladas não bloqueiam', async () => {
    await setup(lessonAt('gone', 'joana', spDate(2026, 11, 22, 11, 0), { status: 'cancelled' }))
    expect(schedule().id).toBeTruthy()
  })

  it('considera a virada do dia nos dois sentidos', async () => {
    await setup(lessonAt('night', 'joana', spDate(2026, 11, 22, 23, 30), { durationMinutes: 90 }))
    refused({ date: '2026-12-23', time: '00:30', durationMinutes: 30 }, 'conflict')
    refused({ date: '2026-12-22', time: '23:00', durationMinutes: 60 }, 'conflict')
    const made = schedule({ date: '2026-12-23', time: '01:00', durationMinutes: 30 })
    expect(dayKey(made.start)).toBe('2026-12-23')
  })

  it('além dos 90 dias: conflita com a programação semanal ainda não gerada, também atravessando a meia-noite', async () => {
    const data = await setup()
    let key = addDaysKey(dayKey(NOW), 140)
    while (weekdayOfKey(key) !== 1) key = addDaysKey(key, 1) // segunda-feira
    expect(data.allLessons.some((l) => dayKey(l.start) === key)).toBe(false)
    refused({ date: key, time: '09:30', durationMinutes: 30 }, 'conflict')
    refused({ date: key, time: '08:00', durationMinutes: 90 }, 'conflict')
    // Começa no domingo e atravessa a meia-noite sem chegar à aula de segunda.
    expect(schedule({ date: addDaysKey(key, -1), time: '23:30', durationMinutes: 120 }).id).toBeTruthy() // termina 01:30: livre
  })

  it('além dos 90 dias: conflita com aula avulsa já marcada lá e aceita horário livre', async () => {
    let key = addDaysKey(dayKey(NOW), 140)
    while (weekdayOfKey(key) !== 7) key = addDaysKey(key, 1)
    const [y, m, d] = key.split('-').map(Number)
    await setup(lessonAt('far', 'joana', spDate(y!, m! - 1, d!, 15, 0), { durationMinutes: 60 }))
    refused({ date: key, time: '15:30', durationMinutes: 30 }, 'conflict')
    expect(schedule({ date: key, time: '16:00', durationMinutes: 30 }).id).toBeTruthy()
  })

  it('não recria nem duplica ao estender a janela, e a regular não nasce no instante da reposição', async () => {
    const data = await setup()
    const made = schedule()
    data.extendHorizon()
    data.pauseStudent('maria', dayKey(NOW), { withdrawRegular: true })
    data.resumeStudent('maria', dayKey(NOW))
    expect(makeups().map((l) => l.id)).toEqual([made.id])
  })

  it('não gera cobrança nem muda previsão, histórico ou valores', async () => {
    const data = await setup()
    const forecast = monthForecast()
    const student = data.studentsById.maria!
    const estimate = useFinanceStore().overview(undefined, student.id).horizon.cents
    const others = data.allLessons.filter((l) => l.id !== 'orig')
    const made = schedule()
    // A reposição agendada entra só na contagem "para revisar": o valor previsto não muda.
    expect(monthForecast()).toEqual({ ...forecast, toReview: forecast.toReview + 1, reviewCents: (forecast.reviewCents ?? 0) + 8000 })
    expect(useFinanceStore().overview(undefined, student.id).horizon.cents).toBe(estimate)
    for (const l of others) expect(get(l.id)).toBe(l)
    data.saveStudent(draft({ name: student.name, priceCents: 99999, startDate: student.schedule.startDate, slots: student.schedule.slots.map((s) => ({ weekday: s.weekday, startTime: s.startTime, durationMinutes: s.durationMinutes })) }), { id: 'maria' })
    expect([get(made.id).priceCents, get('orig').priceCents]).toEqual([0, 1234])
  })

  it('não é removida da agenda enquanto a original está cancelada; pode ser alterada (4A.3)', async () => {
    const data = await setup()
    const made = schedule()
    expect(data.lessonRemovalBlock(made.id)).toBe('makeup_of_cancelled')
    expect(data.changeLesson(made.id, { ...slot, time: '17:00' }).ok).toBe(true)
    expect(get(made.id)).toMatchObject({ kind: 'makeup', makeupForId: 'orig', priceCents: 0 })
    expect(get('orig').resolution).toBe('makeup_scheduled')
  })
})

describe('cancelamento da reposição', () => {
  it('preserva o histórico, volta a pendente e reabre a mesma tarefa, sem duplicar', async () => {
    const data = await setup()
    const made = schedule()
    const createdAt = resolveTasks()[0]!.createdAt
    const notifications = data.allNotifications.length
    const result = data.cancelLesson(made.id, cancel)
    expect(result).toMatchObject({ ok: true, createdTask: undefined, reopenedTaskIds: [TASK] })
    expect(get(made.id)).toMatchObject({ status: 'cancelled', kind: 'makeup', makeupForId: 'orig', priceCents: 0 })
    expect(get(made.id).resolution).toBeUndefined()
    expect(get('orig')).toMatchObject({ status: 'cancelled', resolution: 'pending', cancellation: { reason: 'Viagem' } })
    expect(resolveTasks()).toEqual([expect.objectContaining({ id: TASK, status: 'pending', createdAt })])
    expect(resolveTasks()[0]).not.toHaveProperty('completedAt')
    expect(data.allNotifications).toHaveLength(notifications)
    expect(data.allNotifications.find((n) => n.taskId === TASK)!.read).toBe(false)
    const before = snapshot()
    expect(data.cancelLesson(made.id, cancel)).toEqual({ ok: false, error: 'already_cancelled' })
    expect(snapshot()).toBe(before)
  })

  it('permite novas reposições em sequência, todas apontando para a original', async () => {
    const data = await setup()
    const first = schedule()
    data.cancelLesson(first.id, cancel)
    const second = schedule() // o horário da cancelada ficou livre
    expect(second.id).not.toBe(first.id)
    data.cancelLesson(second.id, cancel)
    const third = schedule({ ...slot, time: '15:00' })
    expect(makeups().map((l) => l.status)).toEqual(['cancelled', 'cancelled', 'scheduled'])
    expect(new Set([first.id, second.id, third.id]).size).toBe(3)
    expect(activeMakeup(data.allLessons, 'orig')!.id).toBe(third.id)
    expect(resolveTasks()).toHaveLength(1)
    expect(resolveTasks()[0]!.status).toBe('done')
  })

  it('reposição já concluída, cancelada como correção, também reabre', async () => {
    const data = await setup()
    const made = schedule()
    data.allLessons = data.allLessons.map((l) => (l.id === made.id ? { ...l, status: 'completed' } : l))
    expect(data.cancelLesson(made.id, cancel)).toEqual({ ok: false, error: 'confirmation_required' })
    expect(data.cancelLesson(made.id, { ...cancel, confirmCorrection: true }).ok).toBe(true)
    expect([get('orig').resolution, resolveTasks()[0]!.status]).toEqual(['pending', 'pending'])
  })

  it('a reposição do exemplo, cancelada, reabre a tarefa de exemplo', async () => {
    const data = useDataStore()
    await data.load()
    const originalId = data.allLessons.find((l) => l.id === 'pedro-makeup')!.makeupForId!
    const id = `resolve_cancellation:${originalId}`
    expect([get(originalId).resolution, data.allTasks.find((t) => t.id === id)!.status]).toEqual(['makeup_scheduled', 'done'])
    data.cancelLesson('pedro-makeup', cancel)
    expect([get(originalId).resolution, data.tasksById[id]!.status]).toEqual(['pending', 'pending'])
    expect(data.allTasks.filter((t) => t.id === id)).toHaveLength(1)
  })
})

describe('marcar como perdida', () => {
  it('encerra sem reposição, mantém a aula cancelada e conclui a tarefa uma única vez', async () => {
    const data = await setup()
    const count = data.allLessons.length
    const students = JSON.stringify(data.students)
    const others = data.allLessons.filter((l) => l.id !== 'orig')
    expect(data.markLessonLost('orig').ok).toBe(true)
    expect(get('orig')).toMatchObject({ status: 'cancelled', resolution: 'lost', priceCents: 1234 })
    expect(resolveTasks()).toEqual([expect.objectContaining({ id: TASK, status: 'done' })])
    expect(data.allLessons).toHaveLength(count)
    for (const l of others) expect(get(l.id)).toBe(l)
    expect(JSON.stringify(data.students)).toBe(students)
    const before = snapshot()
    expect(data.markLessonLost('orig')).toEqual({ ok: false, error: 'already_lost' })
    expect(snapshot()).toBe(before)
    refused(slot, 'already_lost')
  })

  it.each([['inexistente', 'not_found'], ['aberta', 'not_cancelled']])('recusa %s', async (id, error) => {
    const data = await setup(lessonAt('aberta', 'maria', spDate(2026, 11, 22, 7, 0)))
    expect(data.markLessonLost(id)).toEqual({ ok: false, error })
  })
})

describe('interface', () => {
  const flow = () => effectScope().run(() => useCancellationResolution(() => 'orig'))!
  const html = async (component: Parameters<typeof h>[0], props: Record<string, unknown>) =>
    (await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia))).replace(/<!--.*?-->/g, '')
  const resolution = () => html(CancellationResolution, { task: resolveTasks()[0], originalId: 'orig' })

  it('oferece as duas escolhas na tarefa pendente e só o resultado na concluída', async () => {
    await setup()
    const pending = await resolution()
    expect(pending).toContain('Remarcar aula')
    expect(pending).toContain('Marcar como perdida')
    schedule()
    const done = await resolution()
    expect(done).toContain('Reposição agendada')
    expect(done).not.toContain('<button')
  })

  it('remarcar: herda horário e duração, mostra erros e confirma uma única vez', async () => {
    await setup()
    const f = flow()
    f.startMakeup()
    expect(f.form).toMatchObject({ date: '', time: '06:00', duration: '60' })
    f.confirmMakeup()
    expect(f.error.value).toBe('invalid_date')
    Object.assign(f.form, { date: '2026-12-24', time: '09:30' })
    expect(f.error.value).toBe('conflict')
    expect(f.conflicts.value[0]!.text).toContain('Maria Clara')
    Object.assign(f.form, { date: slot.date, time: slot.time })
    expect(f.error.value).toBeNull()
    f.confirmMakeup()
    f.confirmMakeup()
    expect(makeups()).toHaveLength(1)
    expect(f.feedback.value).toContain('Reposição agendada')
  })

  it('perdida exige a etapa de confirmação; voltar não altera nada', async () => {
    await setup()
    const f = flow()
    const before = snapshot()
    f.confirmLost() // sem abrir a confirmação
    f.startLost()
    f.back()
    f.confirmLost()
    expect(snapshot()).toBe(before)
    f.startLost()
    f.confirmLost()
    expect(get('orig').resolution).toBe('lost')
    expect(f.feedback.value).toContain('perdida')
  })

  it('os detalhes da aula mostram o vínculo dos dois lados', async () => {
    await setup()
    expect(await html(LessonCancelActions, { lesson: get('orig') })).toContain('abra a tarefa')
    const made = schedule()
    expect(await html(LessonCancelActions, { lesson: get('orig') })).toContain('Reposição: ')
    expect(await html(LessonCancelActions, { lesson: get(made.id) })).toContain('com cobrança conforme a política de reposição')
  })
})
