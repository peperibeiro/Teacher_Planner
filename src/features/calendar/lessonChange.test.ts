// Alteração individual (Tarefa 4A.3): regra, identidade, recorrência, conflitos, tarefas e interface (sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { dayKey, lessonsForDay, indexLessonsByDay, clock } from '@/domain/calendar'
import { addDaysKey } from '@/domain/dateKey'
import { isEditableFuture } from '@/domain/reconcile'
import type { LessonChangeInput } from '@/domain/lessonChange'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate } from '@/domain/time'
import type { Lesson, LessonStatus, Student, Task, TaskType } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import LessonChangeActions from './LessonChangeActions.vue'
import { durationOptions, useLessonChange } from './useLessonChange'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

// NOW = segunda 21/12/2026, 10:00. Maria Clara: segundas e quintas, 09:00, 60 min.
const MONDAY = '2026-12-28'
const TUESDAY = '2026-12-29'
const move: LessonChangeInput = { date: TUESDAY, time: '16:30', durationMinutes: 60 }

async function setup(...extra: Lesson[]) {
  const data = useDataStore()
  await data.load()
  if (extra.length) data.allLessons = [...data.lessons, ...extra]
  return data
}
const get = (id: string) => useDataStore().lessons.find((l) => l.id === id)!
const on = (key: string, studentId = 'maria') => useDataStore().lessons.filter((l) => l.studentId === studentId && dayKey(l.start) === key)
const nextMonday = () => on(MONDAY)[0]!
const at = (l: Lesson) => `${dayKey(l.start)} ${clock(l.start)} ${l.durationMinutes}`
const snapshot = () => {
  const d = useDataStore()
  return JSON.stringify([d.lessons, d.allTasks, d.allNotifications, d.students])
}
const task = (type: TaskType, lessonId: string, status: Task['status'] = 'pending'): Task =>
  ({ id: `${type}:${lessonId}`, type, studentId: 'maria', lessonId, title: type, description: 'antiga', createdAt: NOW, dueAt: NOW, status })
const draftOf = (s: Student, slots: StudentDraft['slots']): StudentDraft => ({
  name: s.name, level: s.level, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents,
  absencePolicy: s.absencePolicy, startDate: s.schedule.startDate, slots,
})

describe('alteração', () => {
  it.each<[string, Partial<LessonChangeInput>, string]>([
    ['só a data', { date: TUESDAY }, `${TUESDAY} 09:00 60`],
    ['só o horário, em qualquer minuto', { time: '11:07' }, `${MONDAY} 11:07 60`],
    ['só a duração', { durationMinutes: 90 }, `${MONDAY} 09:00 90`],
    ['tudo junto', { date: TUESDAY, time: '07:43', durationMinutes: 480 }, `${TUESDAY} 07:43 480`],
  ])('%s', async (_, over, expected) => {
    const data = await setup()
    const lesson = nextMonday()
    // 480 min às 07:43 encostaria em outras aulas de terça: deixa a terça livre.
    data.allLessons = data.lessons.filter((l) => dayKey(l.start) !== TUESDAY)
    data.students = data.students.map((s) => (s.id === 'maria' ? s : { ...s, status: 'paused', pauses: [{ from: '2026-12-21' }] }))
    const students = data.students
    const result = data.changeLesson(lesson.id, { date: MONDAY, time: '09:00', durationMinutes: 60, ...over })
    expect(result.ok).toBe(true)
    expect(at(get(lesson.id))).toBe(expected)
    expect(get(lesson.id)).toEqual({ ...lesson, start: expect.any(Date), durationMinutes: expect.any(Number), origin: { start: lesson.start, durationMinutes: 60 } })
    expect(data.students).toBe(students)
  })

  it.each<[string, Partial<LessonChangeInput>, string]>([
    ['data inexistente', { date: '2027-02-30' }, 'invalid_date'],
    ['horário vazio', { time: '' }, 'invalid_time'],
    ['15 min', { durationMinutes: 15 }, 'invalid_duration'],
    ['45 min', { durationMinutes: 45 }, 'invalid_duration'],
    ['510 min', { durationMinutes: 510 }, 'invalid_duration'],
    ['nada mudou', { date: MONDAY, time: '09:00' }, 'unchanged'],
  ])('recusa %s sem alterar nada', async (_, over, error) => {
    const data = await setup()
    const before = snapshot()
    expect(data.changeLesson(nextMonday().id, { ...move, ...over })).toMatchObject({ ok: false, error })
    expect(snapshot()).toBe(before)
  })

  it('oferece de 30 a 480 minutos, de 30 em 30', () => {
    expect([durationOptions[0]!.value, durationOptions.at(-1)!.value, durationOptions.length]).toEqual(['30', '480', 16])
  })

  it('uma aula agendada que já passou só ganha um novo início no futuro', async () => {
    const data = await setup(lessonAt('velha', 'maria', spDate(2026, 11, 20, 7, 0)))
    expect(data.changeLesson('velha', { date: '2026-12-20', time: '06:00', durationMinutes: 30 })).toMatchObject({ ok: false, error: 'past' })
    expect(data.changeLesson('velha', move).ok).toBe(true)
    expect(get('velha').status).toBe('scheduled')
  })
})

describe('estados', () => {
  const done = lessonAt('feita', 'maria', spDate(2026, 11, 20, 7, 0), { priceCents: 1234, hasReport: true })
  const fix: LessonChangeInput = { date: '2026-12-19', time: '06:10', durationMinutes: 60, confirmCorrection: true }

  it.each<LessonStatus>(['completed', 'student_absence', 'teacher_absence'])('corrige %s mediante confirmação, mantendo a situação', async (status) => {
    const data = await setup({ ...done, status })
    const before = snapshot()
    expect(data.changeLesson('feita', { ...fix, confirmCorrection: false })).toMatchObject({ error: 'confirmation_required' })
    expect(snapshot()).toBe(before)
    expect(data.changeLesson('feita', fix).ok).toBe(true)
    expect(get('feita')).toMatchObject({ status, priceCents: 1234, hasReport: true, kind: 'normal', studentId: 'maria', durationMinutes: 60 })
  })

  it('não leva uma aula já registrada para o futuro', async () => {
    const data = await setup({ ...done, status: 'completed' })
    expect(data.changeLesson('feita', { ...fix, date: TUESDAY })).toMatchObject({ error: 'not_ended' })
    expect(data.changeLesson('feita', { ...fix, date: '2026-12-21', time: '09:31' })).toMatchObject({ error: 'not_ended' })
    data.allLessons = data.lessons.filter((l) => l.id === 'feita' || dayKey(l.start) !== '2026-12-21')
    expect(data.changeLesson('feita', { ...fix, date: '2026-12-21', time: '09:00' }).ok).toBe(true) // termina agora
  })

  it('não altera aula cancelada', async () => {
    const data = await setup()
    const cancelled = data.lessons.find((l) => l.status === 'cancelled')!
    const before = snapshot()
    expect(data.changeLesson(cancelled.id, move)).toMatchObject({ error: 'cancelled' })
    expect(snapshot()).toBe(before)
  })

  it('altera reposição agendada mantendo vínculo, preço zero e a original; cancelada, não', async () => {
    const data = await setup()
    const makeup = get('pedro-makeup')
    const original = get(makeup.makeupForId!)
    const count = data.lessons.length
    expect(data.changeLesson('pedro-makeup', { ...move, time: '12:00', durationMinutes: 30 }).ok).toBe(true)
    expect(get('pedro-makeup')).toMatchObject({ kind: 'makeup', makeupForId: original.id, priceCents: 0 })
    expect(get(original.id)).toBe(original)
    expect(data.lessons).toHaveLength(count)
    data.cancelLesson('pedro-makeup', { reason: 'x', by: 'student' })
    expect(data.changeLesson('pedro-makeup', move)).toMatchObject({ error: 'cancelled' })
  })
})

describe('identidade e recorrência', () => {
  async function moved() {
    const data = await setup()
    const lesson = nextMonday()
    data.changeLesson(lesson.id, move)
    return { data, id: lesson.id, origin: lesson.start }
  }
  const stays = (id: string, origin: Date) => {
    const data = useDataStore()
    expect(at(get(id))).toBe(`${TUESDAY} 16:30 60`)
    expect(get(id).origin!.start.getTime()).toBe(origin.getTime())
    expect(data.lessons.filter((l) => l.id === id)).toHaveLength(1)
    expect(data.lessons.filter((l) => l.studentId === 'maria' && l.start.getTime() === origin.getTime())).toEqual([])
  }

  it('não recria no horário antigo ao reconciliar nem ao ampliar a janela', async () => {
    const { data, id, origin } = await moved()
    data.extendHorizon()
    vi.setSystemTime(new Date(spDate(2026, 11, 26, 8, 0).getTime()))
    data.refreshNow()
    stays(id, origin)
    expect(on('2027-01-04')).toHaveLength(1)
    expect(isEditableFuture(get(id), data.now, new Set())).toBe(false)
  })

  it.each<[string, StudentDraft['slots']]>([
    ['só a duração', [{ weekday: 1, startTime: '09:00', durationMinutes: 90 }, { weekday: 4, startTime: '09:00', durationMinutes: 60 }]],
    ['o horário', [{ weekday: 1, startTime: '11:00', durationMinutes: 60 }, { weekday: 4, startTime: '09:00', durationMinutes: 60 }]],
    ['removendo a regra de origem', [{ weekday: 4, startTime: '09:00', durationMinutes: 60 }]],
  ])('sobrevive a mudança da programação: %s', async (_, slots) => {
    const { data, id, origin } = await moved()
    expect(data.saveStudent(draftOf(data.studentsById.maria!, slots), { id: 'maria' }).ok).toBe(true)
    stays(id, origin)
    // As demais seguem a programação nova.
    const next = on('2027-01-04').map((l) => `${clock(l.start)} ${l.durationMinutes}`)
    expect(next).toEqual(slots.filter((s) => s.weekday === 1).map((s) => `${s.startTime} ${s.durationMinutes}`))
  })

  it('impede a pausa até ser resolvida: não é retirada junto com as regulares', async () => {
    const { data, id, origin } = await moved()
    const plan = data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    expect(plan).toMatchObject({ ok: false, blocked: 'lessons_in_pause' })
    expect(plan.pauseLessons!.map((l) => l.id)).toEqual([id])
    stays(id, origin)
  })

  it('alterações sucessivas mantêm a origem, sem duplicar', async () => {
    const { data, id, origin } = await moved()
    const count = data.lessons.length
    data.changeLesson(id, { ...move, date: '2026-12-30', time: '13:13', durationMinutes: 30 })
    data.changeLesson(id, move)
    stays(id, origin)
    expect(data.lessons).toHaveLength(count)
    expect(get(id).origin!.durationMinutes).toBe(60)
  })

  it('preserva uma aula levada para além dos 90 dias, e a janela não a duplica', async () => {
    const data = await setup()
    const lesson = nextMonday()
    // Segunda 12/04/2027, 14:00: fora da janela, horário livre.
    expect(data.changeLesson(lesson.id, { date: '2027-04-12', time: '14:00', durationMinutes: 60 }).ok).toBe(true)
    vi.setSystemTime(new Date(spDate(2027, 0, 20, 8, 0).getTime()))
    data.refreshNow()
    expect(on('2027-04-12').map((l) => clock(l.start)).sort()).toEqual(['09:00', '14:00'])
    expect(data.lessons.filter((l) => l.id === lesson.id)).toHaveLength(1)
    expect(at(get(lesson.id))).toBe('2027-04-12 14:00 60')
  })

  it('cancelada depois de movida, protege o horário novo e o de origem', async () => {
    const { data, id, origin } = await moved()
    data.cancelLesson(id, { reason: 'x', by: 'student' })
    data.extendHorizon()
    expect(data.lessons.filter((l) => l.studentId === 'maria' && l.start.getTime() === origin.getTime())).toEqual([])
    expect(on(TUESDAY)).toHaveLength(1)
  })
})

describe('conflitos', () => {
  // Terça 29/12: Pedro 14:30–15:00 e Beatriz 16:00–16:30.
  const to = (time: string, durationMinutes = 60, date = TUESDAY) => ({ date, time, durationMinutes })

  it('bloqueia sobreposição parcial, identifica a aula e não salva nada', async () => {
    const data = await setup()
    const before = snapshot()
    const result = data.changeLesson(nextMonday().id, to('15:31'))
    expect(result).toMatchObject({ ok: false, error: 'conflict' })
    expect(!result.ok && result.conflicts.map((c) => c.other.studentId)).toEqual(['beatriz'])
    expect(snapshot()).toBe(before)
  })

  it('permite horários que apenas encostam e ignora a própria aula', async () => {
    const data = await setup()
    const id = nextMonday().id
    expect(data.changeLesson(id, to('15:00')).ok).toBe(true)
    expect(data.changeLesson(id, to('15:00', 30)).ok).toBe(true)
  })

  it('considera reposições e aulas avulsas, e ignora canceladas', async () => {
    const data = await setup(
      lessonAt('avulsa', 'joana', spDate(2026, 11, 29, 8, 0)),
      lessonAt('livre', 'joana', spDate(2026, 11, 29, 11, 0), { status: 'cancelled' }),
    )
    const id = nextMonday().id
    expect(data.changeLesson(id, to('07:31'))).toMatchObject({ error: 'conflict' })
    expect(data.changeLesson(id, { date: '2026-12-21', time: '12:30', durationMinutes: 60 })).toMatchObject({ error: 'conflict' }) // reposição 13:00
    expect(data.changeLesson(id, to('11:00')).ok).toBe(true)
  })

  it('considera a meia-noite nos dois sentidos', async () => {
    const data = await setup(lessonAt('noite', 'joana', spDate(2026, 11, 29, 23, 0), { durationMinutes: 120 }))
    const id = nextMonday().id
    expect(data.changeLesson(id, to('00:59', 30, '2026-12-30'))).toMatchObject({ error: 'conflict' })
    expect(data.changeLesson(id, to('01:00', 30, '2026-12-30')).ok).toBe(true)
    expect(data.changeLesson(id, to('22:01'))).toMatchObject({ error: 'conflict' })
  })

  it('considera a programação semanal depois dos 90 dias', async () => {
    const data = await setup()
    const id = nextMonday().id
    // Segunda 12/04/2027: Joana tem 19:00–20:00 na programação, ainda sem aula criada.
    const result = data.changeLesson(id, { date: '2027-04-12', time: '19:30', durationMinutes: 30 })
    expect(result).toMatchObject({ ok: false, error: 'conflict' })
    // No mesmo instante da aula regular da própria aluna, também.
    expect(data.changeLesson(id, { date: '2027-04-12', time: '09:00', durationMinutes: 60 })).toMatchObject({ error: 'conflict' })
  })
})

describe('tarefas, notificações e telas', () => {
  it('atualiza prazo e texto das tarefas pendentes, sem tocar nas demais nem duplicar', async () => {
    const data = await setup()
    const id = nextMonday().id
    const kept = [task('review_lesson', id, 'done'), task('resolve_cancellation', id), task('prepare_plan', 'outra')]
    data.allTasks = [task('prepare_plan', id), ...kept]
    data.allNotifications = [{ id: 'n:1', taskId: `prepare_plan:${id}`, createdAt: NOW, read: true }]
    const notifications = data.allNotifications
    data.changeLesson(id, move)
    const [plan, ...rest] = data.allTasks
    expect(plan).toMatchObject({ id: `prepare_plan:${id}`, lessonId: id, status: 'pending', createdAt: NOW })
    expect(plan!.dueAt.getTime()).toBe(spDate(2026, 11, 26, 16, 30).getTime())
    expect(plan!.description).toContain('29 de dezembro às 16:30')
    rest.forEach((t, i) => expect(t).toBe(kept[i]))
    expect(data.allNotifications).toBe(notifications)
  })

  it('avaliação pendente: fim + 30 min', async () => {
    const data = await setup(lessonAt('feita', 'maria', spDate(2026, 11, 20, 7, 0), { status: 'completed' }))
    data.allTasks = [task('review_lesson', 'feita')]
    data.changeLesson('feita', { date: '2026-12-19', time: '06:00', durationMinutes: 90, confirmCorrection: true })
    expect(data.allTasks[0]!.dueAt.getTime()).toBe(spDate(2026, 11, 19, 8, 0).getTime())
  })

  it('a aula aparece só na nova data e o resumo acompanha', async () => {
    const data = await setup()
    const today = lessonAt('hoje', 'maria', spDate(2026, 11, 21, 7, 0))
    data.allLessons = [...data.lessons, today]
    const lessonsToday = data.summary.lessonsToday
    data.changeLesson('hoje', move)
    expect(data.summary.lessonsToday).toBe(lessonsToday - 1)
    const index = indexLessonsByDay(data.lessons)
    expect(lessonsForDay(index, spDate(2026, 11, 21)).map((l) => l.id)).not.toContain('hoje')
    expect(lessonsForDay(index, spDate(2026, 11, 29)).map((l) => l.id)).toContain('hoje')
    expect(dayKey(get('hoje').start)).toBe(addDaysKey('2026-12-21', 8))
  })
})

describe('interface', () => {
  const flow = (id: string) => effectScope().run(() => useLessonChange(() => get(id)))!
  const render = async (lesson: Lesson) =>
    (await renderToString(createSSRApp({ render: () => h(LessonChangeActions, { lesson, studentName: 'Maria Clara' }) }).use(pinia))).replace(/<!--.*?-->/g, '')

  it('carrega os valores atuais, mostra a prévia e não salva ao cancelar', async () => {
    await setup()
    const f = flow(nextMonday().id)
    const before = snapshot()
    f.start()
    expect(f.form).toMatchObject({ date: MONDAY, time: '09:00', duration: '60' })
    expect([f.candidate.value, f.error.value]).toEqual([null, null])
    f.form.date = TUESDAY
    f.form.time = '16:30'
    expect(at(f.candidate.value!)).toBe(`${TUESDAY} 16:30 60`)
    f.close()
    f.submit()
    expect(snapshot()).toBe(before)
  })

  it('mostra o conflito enquanto se preenche e permite corrigir', async () => {
    await setup()
    const f = flow(nextMonday().id)
    f.start()
    Object.assign(f.form, { date: TUESDAY, time: '16:00' })
    expect(f.error.value).toBe('conflict')
    expect(f.conflicts.value[0]!.text).toContain('Beatriz Nunes')
    f.submit()
    expect(f.open.value).toBe(true)
    f.form.time = '16:30'
    f.submit()
    expect([f.open.value, f.error.value]).toEqual([false, null])
    expect(f.feedback.value).toContain('programação semanal não mudou')
  })

  it('não envia duas vezes', async () => {
    const data = await setup()
    const f = flow(nextMonday().id)
    const spy = vi.spyOn(data, 'changeLesson')
    f.start()
    f.form.date = TUESDAY
    f.form.time = '16:30'
    f.submit()
    f.submit()
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('usa o rótulo conforme a situação e não oferece nada em cancelada', async () => {
    const data = await setup()
    const lesson = nextMonday()
    expect(await render(lesson)).toContain('Alterar data e horário')
    expect(await render({ ...lesson, status: 'completed' })).toContain('Corrigir data e horário')
    expect(await render(data.lessons.find((l) => l.status === 'cancelled')!)).not.toContain('data e horário</button>')
    data.changeLesson(lesson.id, move)
    expect(await render(get(lesson.id))).toContain('Alterada individualmente')
  })
})
