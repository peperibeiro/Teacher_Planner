// Remover da agenda (Tarefa 4A.4): regras puras de elegibilidade, remoção lógica e desfazer.
import { describe, expect, it } from 'vitest'
import { lessonAt, NOW } from '@/test/helpers'
import { isOperational, planAgendaRemoval, planAgendaRestore, removalBlock } from './agendaRemoval'
import { spDate } from './time'
import type { Lesson, Task } from './types'

const FUTURE = spDate(2026, 11, 28, 9, 0)
const PAST = spDate(2026, 11, 14, 9, 0) // aula que ficou agendada e não aconteceu
const task = (id: string, lessonId: string, status: Task['status'] = 'pending', type: Task['type'] = 'prepare_plan'): Task =>
  ({ id, type, studentId: 'a', lessonId, title: type, description: '', createdAt: NOW, dueAt: NOW, status })
const base = (): Lesson[] => [
  lessonAt('l1', 'a', FUTURE, { ruleId: 'slot-1', priceCents: 8000 }),
  lessonAt('l2', 'a', spDate(2027, 0, 4, 9, 0), { ruleId: 'slot-1' }),
  lessonAt('b1', 'b', spDate(2026, 11, 28, 15, 0)),
]
const state = (lessons: Lesson[], tasks: Task[] = []) => ({ lessons, tasks, students: [] })

describe('elegibilidade', () => {
  it('permite remover aula agendada, futura ou anterior', () => {
    const lessons = [lessonAt('f', 'a', FUTURE), lessonAt('p', 'a', PAST)]
    expect(removalBlock(lessons, 'f')).toBeNull()
    expect(removalBlock(lessons, 'p')).toBeNull()
  })

  it.each<[string, Partial<Lesson>, string]>([
    ['concluída', { status: 'completed' }, 'not_scheduled'],
    ['cancelada', { status: 'cancelled' }, 'not_scheduled'],
    ['falta do aluno', { status: 'student_absence' }, 'not_scheduled'],
    ['falta da professora', { status: 'teacher_absence' }, 'not_scheduled'],
    ['com relatório', { hasReport: true }, 'has_report'],
  ])('bloqueia aula %s', (_, over, expected) => {
    expect(removalBlock([lessonAt('x', 'a', FUTURE, over)], 'x')).toBe(expected)
  })

  it('bloqueia aula já removida e aula inexistente', () => {
    const removed = planAgendaRemoval(state(base()), 'l1', NOW)
    expect(removed.ok && removalBlock(removed.lessons, 'l1')).toBe('already_removed')
    expect(removalBlock(base(), 'nada')).toBe('not_found')
  })

  it('bloqueia reposição ligada a um cancelamento; libera a que não depende de um', () => {
    const cancelled = lessonAt('orig', 'a', PAST, { status: 'cancelled', resolution: 'pending' })
    const makeup = lessonAt('mk', 'a', FUTURE, { kind: 'makeup', makeupForId: 'orig' })
    expect(removalBlock([cancelled, makeup], 'mk')).toBe('makeup_of_cancelled')
    expect(removalBlock([makeup], 'mk')).toBeNull() // original desconhecida
    expect(removalBlock([lessonAt('orig', 'a', PAST, { status: 'completed' }), makeup], 'mk')).toBeNull()
  })

  it('aula avulsa (sem recorrência) pode ser removida pelas mesmas regras', () => {
    expect(removalBlock([lessonAt('av', 'a', FUTURE)], 'av')).toBeNull()
  })
})

describe('remoção lógica', () => {
  it('mantém a aula intacta, com o registro de remoção, e não muda o estado', () => {
    const lessons = base()
    const original = lessons[0]!
    const r = planAgendaRemoval(state(lessons), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.lesson).toEqual({ ...original, agendaRemoval: { removedAt: NOW, previousStatus: 'scheduled', taskIds: [] } })
    expect(r.lesson.status).toBe('scheduled')
    expect(r.lesson.cancellation).toBeUndefined()
    expect(r.lesson.resolution).toBeUndefined()
    expect([r.lesson.id, r.lesson.ruleId, r.lesson.priceCents, r.lesson.start]).toEqual(['l1', 'slot-1', 8000, FUTURE])
    expect(isOperational(r.lesson)).toBe(false)
  })

  it('não apaga fisicamente, não altera a lista recebida nem as outras aulas', () => {
    const lessons = base()
    const before = JSON.stringify(lessons)
    const r = planAgendaRemoval(state(lessons), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    expect(JSON.stringify(lessons)).toBe(before)
    expect(r.lessons).toHaveLength(lessons.length)
    expect(r.lessons).not.toBe(lessons)
    expect(r.lessons[1]).toBe(lessons[1])
    expect(r.lessons[2]).toBe(lessons[2])
  })

  it('cancela as tarefas pendentes da aula, preserva as concluídas e não cria tarefa nenhuma', () => {
    const tasks = [
      task('prep', 'l1'), task('rev', 'l1', 'pending', 'review_lesson'), task('feita', 'l1', 'done', 'review_lesson'),
      task('ja-cancelada', 'l1', 'cancelled'), task('outra-aula', 'l2'), task('res', 'x', 'pending', 'resolve_cancellation'),
    ]
    const r = planAgendaRemoval(state(base(), tasks), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.tasks).toHaveLength(tasks.length)
    expect(Object.fromEntries(r.tasks.map((t) => [t.id, t.status]))).toEqual({ prep: 'cancelled', rev: 'cancelled', feita: 'done', 'ja-cancelada': 'cancelled', 'outra-aula': 'pending', res: 'pending' })
    expect(r.cancelledTaskIds.sort()).toEqual(['prep', 'rev'])
    expect(r.lesson.agendaRemoval!.taskIds.sort()).toEqual(['prep', 'rev'])
    expect(r.tasks.some((t) => t.type === 'resolve_cancellation' && t.lessonId === 'l1')).toBe(false)
  })

  it('recusado: devolve o motivo e nada muda', () => {
    const r = planAgendaRemoval(state([lessonAt('c', 'a', FUTURE, { status: 'completed' })]), 'c', NOW)
    expect(r).toEqual({ ok: false, error: 'not_scheduled' })
  })

  it('remover duas vezes é recusado na segunda', () => {
    const first = planAgendaRemoval(state(base()), 'l1', NOW)
    if (!first.ok) throw new Error('esperava ok')
    expect(planAgendaRemoval(state(first.lessons, first.tasks), 'l1', NOW)).toEqual({ ok: false, error: 'already_removed' })
  })
})

describe('desfazer', () => {
  const removed = (tasks: Task[] = [], lessons = base()) => {
    const r = planAgendaRemoval(state(lessons, tasks), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    return { lessons: r.lessons, tasks: r.tasks, original: lessons[0]! }
  }

  it('restaura exatamente a mesma ocorrência, sem nenhum rastro da remoção', () => {
    const { lessons, tasks, original } = removed()
    const r = planAgendaRestore(state(lessons, tasks), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.lesson).toEqual(original)
    expect('agendaRemoval' in r.lesson).toBe(false)
    expect(r.lessons).toHaveLength(lessons.length)
    expect(r.lessons.map((l) => l.id)).toEqual(lessons.map((l) => l.id))
    expect(isOperational(r.lesson)).toBe(true)
  })

  it('restaura aula movida com a data atual e a identidade original', () => {
    const moved = lessonAt('m', 'a', spDate(2026, 11, 29, 16, 30), { ruleId: 'slot-1', durationMinutes: 60, origin: { start: FUTURE, durationMinutes: 60 } })
    const r1 = planAgendaRemoval(state([moved]), 'm', NOW)
    if (!r1.ok) throw new Error('esperava ok')
    const r2 = planAgendaRestore(state(r1.lessons, r1.tasks), 'm', NOW)
    expect(r2.ok && r2.lesson).toEqual(moved)
  })

  it('devolve só as tarefas que a remoção cancelou, com os mesmos ids', () => {
    const tasks = [task('prep', 'l1'), task('feita', 'l1', 'done'), task('antiga', 'l1', 'cancelled')]
    const { lessons, tasks: after } = removed(tasks)
    const r = planAgendaRestore(state(lessons, after), 'l1', NOW)
    if (!r.ok) throw new Error('esperava ok')
    expect(r.tasks).toHaveLength(tasks.length)
    expect(Object.fromEntries(r.tasks.map((t) => [t.id, t.status]))).toEqual({ prep: 'pending', feita: 'done', antiga: 'cancelled' })
    expect(new Set(r.tasks.map((t) => t.id)).size).toBe(tasks.length)
  })

  it('desfazer duas vezes é recusado', () => {
    const { lessons, tasks } = removed()
    const first = planAgendaRestore(state(lessons, tasks), 'l1', NOW)
    if (!first.ok) throw new Error('esperava ok')
    expect(planAgendaRestore(state(first.lessons, first.tasks), 'l1', NOW)).toEqual({ ok: false, error: 'not_removed', conflicts: [] })
    expect(planAgendaRestore(state(lessons, tasks), 'nada', NOW)).toMatchObject({ ok: false, error: 'not_found' })
  })

  it('conflito surgido depois: continua removida e informa o conflito', () => {
    const { lessons, tasks } = removed([task('prep', 'l1')])
    const withOther = [...lessons, lessonAt('novo', 'b', spDate(2026, 11, 28, 9, 15), { durationMinutes: 60 })]
    const r = planAgendaRestore(state(withOther, tasks), 'l1', NOW)
    expect(r).toMatchObject({ ok: false, error: 'conflict' })
    expect(!r.ok && r.conflicts[0]!.other.id).toBe('novo')
  })

  it('outra aula removida ou cancelada no mesmo horário não impede a restauração', () => {
    const { lessons, tasks } = removed()
    const others = [...lessons, lessonAt('rem', 'b', FUTURE, { agendaRemoval: { removedAt: NOW, previousStatus: 'scheduled', taskIds: [] } }), lessonAt('can', 'b', FUTURE, { status: 'cancelled' })]
    expect(planAgendaRestore(state(others, tasks), 'l1', NOW).ok).toBe(true)
  })
})

// ---------------------------------------------------------------------------------------------------------------
// Camadas de proteção: cada uma testada diretamente (o índice dos testes de integração já exclui as removidas).
import { detectConflicts } from './conflicts'
import { indexLessonsByDay } from './calendar'
import { planReconcile, planReprice } from './reconcile'
import type { Student } from './types'

const REMOVED = { removedAt: NOW, previousStatus: 'scheduled' as const, taskIds: [] }
const student = (over: Partial<Student> = {}): Student => ({
  id: 'a', name: 'Ana', level: 'Intermediate', objective: '', notes: '', colorKey: 'violet', priceCents: 8000, status: 'active',
  schedule: { startDate: '2026-12-01', slots: [{ id: 'slot-1', weekday: 1, startTime: '09:00', durationMinutes: 30 }] },
  pauses: [], absencePolicy: 'unset', ...over,
})

describe('conflitos', () => {
  it('uma aula removida que chega ao detector (índice sem filtro) não bloqueia o horário', () => {
    const removed = lessonAt('rem', 'a', FUTURE, { agendaRemoval: REMOVED })
    const candidate = lessonAt('novo', 'b', FUTURE)
    expect(detectConflicts([candidate], indexLessonsByDay([removed]))).toEqual([])
    expect(detectConflicts([candidate], indexLessonsByDay([lessonAt('viva', 'a', FUTURE)]))).toHaveLength(1)
  })
})

describe('recorrência', () => {
  const removed = lessonAt('student:a:slot-1:2026-12-28:0900', 'a', FUTURE, { ruleId: 'slot-1', agendaRemoval: REMOVED })
  const live = lessonAt('student:a:slot-1:2027-01-04:0900', 'a', spDate(2027, 0, 4, 9, 0), { ruleId: 'slot-1' })

  it('a reconciliação nunca remove nem substitui a aula removida, mesmo que a programação deixe de gerá-la', () => {
    const noSlots = student({ schedule: { startDate: '2026-12-01', slots: [] } })
    const plan = planReconcile({ student: noSlots, lessons: [removed, live], now: NOW })
    expect(plan.toRemove.map((l) => l.id)).toEqual([live.id]) // só a aula viva sai
    expect(plan.preserved.map((l) => l.id)).not.toContain(removed.id) // a removida não aparece nas prévias
  })

  it('não recria a aula removida quando a programação continua a gerá-la nem ao mudar a duração', () => {
    const idle = planReconcile({ student: student(), lessons: [removed], now: NOW })
    expect(idle.toCreate.some((l) => l.start.getTime() === FUTURE.getTime())).toBe(false)
    const longer = student({ schedule: { startDate: '2026-12-01', slots: [{ id: 'slot-2', weekday: 1, startTime: '09:00', durationMinutes: 90 }] } })
    const plan = planReconcile({ student: longer, lessons: [removed], now: NOW })
    expect(plan.toCreate.some((l) => l.start.getTime() === FUTURE.getTime())).toBe(false)
    expect(plan.toRemove).toEqual([])
  })

  it('uma reposição removida não gera o aviso "a reposição ocupa o horário"', () => {
    const makeup = lessonAt('mk', 'a', FUTURE, { kind: 'makeup', agendaRemoval: REMOVED })
    expect(planReconcile({ student: student(), lessons: [makeup], now: NOW }).skippedByMakeup).toEqual([])
  })

  it('o reajuste de preço não toca na aula removida: o preço congelado fica como estava', () => {
    const withPrice = student({ priceHistory: [{ from: '2026-01-01', priceCents: 8000 }, { from: '2026-12-22', priceCents: 9500 }] })
    const frozen = lessonAt('f', 'a', FUTURE, { priceCents: 8000, agendaRemoval: REMOVED })
    const alive = lessonAt('v', 'a', spDate(2027, 0, 4, 9, 0), { ruleId: 'slot-1', priceCents: 8000 })
    const repriced = planReprice(withPrice, [frozen, alive], NOW, '2026-12-22')
    expect(repriced.map((l) => [l.id, l.priceCents])).toEqual([['v', 9500]]) // a viva é reajustada; a removida não
    expect(frozen.priceCents).toBe(8000)
  })
})
