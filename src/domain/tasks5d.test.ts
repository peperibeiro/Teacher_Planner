import { describe, expect, it } from 'vitest'
import { planLessonPlan, planDraftOf } from './lessonPlan'
import { emptyManualDraft, manualDraftOf, planManualTask, reopenManual } from './manualTasks'
import { isPrepAvailable, syncPrepTasks } from './prepTasks'
import { filterTasks, taskTiming } from './taskFilters'
import { completeTask } from './tasks'
import { dayKey, spDate } from './time'
import type { Lesson, LessonPlan, Task } from './types'

const now = spDate(2026, 11, 14, 10, 0) // 14/12/2026
const lesson = (id: string, start: Date, extra: Partial<Lesson> = {}): Lesson =>
  ({ id, studentId: 's1', start, durationMinutes: 60, kind: 'normal', status: 'scheduled', priceCents: 0, ...extra })
const sync = (lessons: Lesson[], tasks: Task[] = [], leadDays = 3, plans: LessonPlan[] = []) =>
  syncPrepTasks({ tasks, lessons, plans, studentName: () => 'Ana', leadDays, now })

describe('preparação automática', () => {
  it('respeita a antecedência, inclusive zero', () => {
    const lessons = [lesson('hoje', spDate(2026, 11, 14, 18)), lesson('d3', spDate(2026, 11, 17, 23)), lesson('d4', spDate(2026, 11, 18, 0))]
    expect(sync(lessons).tasks.map((t) => t.lessonId)).toEqual(['hoje', 'd3'])
    expect(sync(lessons, [], 0).tasks.map((t) => t.lessonId)).toEqual(['hoje'])
    expect(sync(lessons, [], 4).tasks).toHaveLength(3)
  })

  it('conta dias pelo calendário de São Paulo', () => {
    const start = spDate(2026, 11, 18, 0, 30)
    expect(isPrepAvailable(start, 3, new Date('2026-12-15T02:59:00Z'))).toBe(false) // 23:59 do dia 14 em SP
    expect(isPrepAvailable(start, 3, new Date('2026-12-15T03:00:00Z'))).toBe(true) // 00:00 do dia 15 em SP
  })

  it('não duplica, usa o horário da aula como prazo e acompanha o reagendamento', () => {
    const first = lesson('a', spDate(2026, 11, 15, 9))
    const created = sync([first]).tasks
    expect(sync([first], created).tasks).toBe(created)
    expect(created[0]).toMatchObject({ id: 'prepare_plan:a', studentId: 's1', dueAt: first.start })
    const moved = sync([{ ...first, start: spDate(2026, 11, 16, 9) }], created).tasks
    expect(moved).toHaveLength(1)
    expect(dayKey(moved[0]!.dueAt)).toBe('2026-12-16')
  })

  it('cada reposição tem a sua; aula cancelada não gera; restaurada reaproveita a mesma', () => {
    const makeup = lesson('m', spDate(2026, 11, 15, 9), { kind: 'makeup', makeupForId: 'a' })
    const off = lesson('a', spDate(2026, 11, 15, 11), { status: 'cancelled' })
    const created = sync([off, makeup]).tasks
    expect(created.map((t) => t.lessonId)).toEqual(['m'])
    const cancelled = created.map((t): Task => ({ ...t, status: 'cancelled' }))
    const restored = sync([makeup], cancelled)
    expect(restored.tasks).toHaveLength(1)
    expect(restored.tasks[0]!.status).toBe('pending')
  })

  it('link conclui e retirar o link reabre a mesma tarefa', () => {
    const l = lesson('a', spDate(2026, 11, 15, 9))
    const tasks = sync([l]).tasks
    const saved = planLessonPlan({ lessons: [l], tasks, plans: [] }, 'a', { ...planDraftOf(), link: 'https://drive.google.com/x' }, now)
    if (!saved.ok) throw new Error(saved.error)
    expect(saved.tasks[0]!.status).toBe('done')
    expect(sync([l], saved.tasks, 3, saved.plans).tasks).toBe(saved.tasks)
    const removed = planLessonPlan({ lessons: [l], tasks: saved.tasks, plans: saved.plans }, 'a', { ...planDraftOf(saved.plan), link: '' }, now)
    if (!removed.ok) throw new Error(removed.error)
    expect(removed.tasks).toHaveLength(1)
    expect(removed.tasks[0]!.status).toBe('pending')
  })
})

describe('tarefas manuais', () => {
  const state = { tasks: [] as Task[], students: [], lessons: [] as Lesson[] }
  const create = (patch = {}, tasks: Task[] = [], id = 'manual:1') =>
    planManualTask({ ...state, tasks }, { ...emptyManualDraft(now), title: 'Comprar material', ...patch }, now, { newId: id })

  it('valida título, data, prazo e vínculo', () => {
    const bad = create({ title: ' ', date: '2026-02-30', lessonId: 'nada' })
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(['date', 'lessonId', 'title'])
    expect(create({ deadline: '2026-12-13' }).ok).toBe(false)
  })

  it('cria sem aluno, edita sem duplicar, conclui e reabre', () => {
    const made = create()
    if (!made.ok) throw new Error('recusada')
    expect(made.task.studentId).toBeUndefined()
    const edited = planManualTask({ ...state, tasks: made.tasks }, { ...manualDraftOf(made.task), title: 'Novo' }, now, { id: made.task.id, newId: 'x' })
    if (!edited.ok) throw new Error('recusada')
    expect(edited.tasks.map((t) => t.title)).toEqual(['Novo'])
    const done = completeTask(edited.tasks, made.task.id, now)
    expect(done[0]!.status).toBe('done')
    expect(reopenManual(done, made.task.id)[0]).toMatchObject({ status: 'pending' })
    expect(reopenManual(done, made.task.id)[0]!.completedAt).toBeUndefined()
  })

  it('calcula atraso e proximidade, filtra e ordena', () => {
    const late = create({ date: '2026-12-10', category: 'A' }, [], 'l')
    const today = create({ category: 'B' }, [], 't')
    const later = create({ date: '2026-12-11', deadline: '2027-01-20' }, [], 'f')
    if (!late.ok || !today.ok || !later.ok) throw new Error('recusada')
    const all = [today.task, later.task, late.task]
    expect(all.map((t) => taskTiming(t, now))).toEqual(['soon', null, 'overdue'])
    expect(filterTasks(all, { category: 'A', studentId: '', order: 'priority' }).map((t) => t.id)).toEqual(['l'])
    expect(filterTasks(all, { category: '', studentId: 'x', order: 'priority' })).toEqual([])
    expect(filterTasks(all, { category: '', studentId: '', order: 'date' }).map((t) => t.id)).toEqual(['l', 'f', 't'])
    expect(filterTasks(all, { category: '', studentId: '', order: 'deadline' }).map((t) => t.id)).toEqual(['f', 't', 'l'])
  })
})
