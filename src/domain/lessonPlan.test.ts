import { createPinia, setActivePinia } from 'pinia'
import { addDays, addMinutes } from 'date-fns'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import { previousSuggestions } from './evaluation'
import { buildBoard, columnOf, lessonIndicators, notTaughtLessons, planDraftOf, planOf, previousStart, retiredPlans, type PlanDraft } from './lessonPlan'
import { dayKey } from './calendar'
import { spDate } from './time'
import type { Lesson, Task } from './types'

const LINK = 'https://docs.google.com/document/d/abc'
const plan = (over: Partial<PlanDraft> = {}): PlanDraft => ({ ...planDraftOf(), objective: 'Simple Past', ...over })
const at = (day: number, hour: number) => spDate(2026, 11, day, hour, 0)

/** Aluno sem programação: só as aulas do teste existem. */
async function setup(lessons: Lesson[], tasks: Task[] = []) {
  setActivePinia(createPinia())
  const data = useDataStore()
  await data.load()
  const maria = data.studentsById.maria!
  data.students = [{ ...maria, schedule: { startDate: maria.schedule.startDate, slots: [] } }]
  data.allLessons = lessons
  data.allTasks = tasks
  data.allNotifications = []
  return data
}
const prepare = (lessonId: string): Task => ({
  id: `prepare_plan:${lessonId}`, type: 'prepare_plan', studentId: 'maria', lessonId, title: 'Preparar plano de aula',
  description: '', createdAt: NOW, dueAt: NOW, status: 'pending',
})
const columnsOf = (data: ReturnType<typeof useDataStore>) => {
  const board = buildBoard(data.lessons, data.lessonPlans, data.now)
  return Object.fromEntries(Object.entries(board).map(([k, v]) => [k, v.map((c) => c.lesson.id)]))
}
const lesson = (id: string, start: Date, over: Partial<Lesson> = {}) => lessonAt(id, 'maria', start, over)

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOW) })
afterEach(() => vi.useRealTimers())

describe('planejamento por ocorrência', () => {
  it('salva rascunho sem link, edita sem duplicar e só conclui com link', async () => {
    const data = await setup([lesson('a', at(22, 9))], [prepare('a')])
    expect(data.saveLessonPlan('a', plan()).ok).toBe(true)
    expect(columnsOf(data).pending).toEqual(['a'])
    expect(data.allTasks[0]!.status).toBe('pending')

    vi.setSystemTime(addMinutes(NOW, 5))
    data.saveLessonPlan('a', plan({ content: 'Verbos', link: `  ${LINK}  ` }))
    expect(data.lessonPlans).toHaveLength(1)
    expect(data.lessonPlans[0]).toMatchObject({ id: 'plan:a', content: 'Verbos', link: LINK })
    expect(data.lessonPlans[0]!.updatedAt > data.lessonPlans[0]!.createdAt).toBe(true)
    expect(columnsOf(data).planned).toEqual(['a'])
    expect(data.allTasks[0]!.status).toBe('done')

    data.saveLessonPlan('a', plan())
    expect(data.lessonPlans[0]!.link).toBeUndefined()
    expect(columnsOf(data).pending).toEqual(['a'])
    expect(data.allTasks[0]).toMatchObject({ status: 'pending' })
    expect(data.allTasks[0]!.completedAt).toBeUndefined()
  })

  it('recusa link inválido, rascunho vazio, aula inexistente e plano novo em aula cancelada', async () => {
    const data = await setup([lesson('a', at(22, 9)), lesson('c', at(23, 9), { status: 'cancelled' })])
    expect(data.saveLessonPlan('a', plan({ link: 'http://x.com' }))).toMatchObject({ ok: false, error: 'invalid_link' })
    expect(data.saveLessonPlan('a', planDraftOf())).toMatchObject({ ok: false, error: 'empty' })
    expect(data.saveLessonPlan('nada', plan())).toMatchObject({ ok: false, error: 'not_found' })
    expect(data.saveLessonPlan('c', plan())).toMatchObject({ ok: false, error: 'cancelled' })
    expect(data.lessonPlans).toEqual([])
    expect(data.lessons[0]).not.toHaveProperty('objective')
  })

  it('duas aulas no mesmo dia têm planejamentos independentes', async () => {
    const data = await setup([lesson('a', at(22, 9)), lesson('b', at(22, 15))])
    data.saveLessonPlan('a', plan({ link: LINK }))
    data.saveLessonPlan('b', plan({ objective: 'Listening' }))
    expect(data.lessonPlans.map((p) => p.lessonId)).toEqual(['a', 'b'])
    expect(columnsOf(data)).toMatchObject({ planned: ['a'], pending: ['b'] })
  })

  it('mostra a sugestão da avaliação anterior, com a aula de origem, sem copiá-la', async () => {
    const data = await setup([lesson('old', at(14, 9), { status: 'completed' }), lesson('a', at(22, 9))])
    const all = { participation: 'good', comprehension: 'good', reading: 'good', writing: 'good', pronunciation: 'good', engagement: 'good' } as const
    data.saveEvaluation('old', { ...all, content: 'complete', evolved: 'yes', evolutionNotes: '', notes: '', suggestions: 'Revisar verbos' })
    data.saveLessonPlan('a', plan())
    const found = previousSuggestions(data.lessons, data.evaluations, data.lessons[1]!, data.now)
    expect(found).toMatchObject({ text: 'Revisar verbos', lesson: { id: 'old' } })
    expect(JSON.stringify(data.lessonPlans)).not.toContain('Revisar verbos')
  })
})

describe('quadro', () => {
  it('ordena futuras pela mais próxima e passadas pela mais recente, depois das futuras', async () => {
    const data = await setup([lesson('velha', at(1, 9)), lesson('ontem', at(20, 9)), lesson('longe', at(28, 9)), lesson('perto', at(21, 11))])
    expect(columnsOf(data).pending).toEqual(['perto', 'longe', 'ontem', 'velha'])
  })

  it('segue o estado real: concluída e cancelada no quadro, falta fora dele, preservando o planejamento', async () => {
    const data = await setup([lesson('a', at(21, 8)), lesson('f', at(21, 9)), lesson('c', at(22, 9))])
    for (const id of ['a', 'f', 'c']) data.saveLessonPlan(id, plan({ link: LINK }))
    data.setLessonOutcome('a', 'completed')
    data.setLessonOutcome('f', 'student_absence')
    data.cancelLesson('c', { reason: 'viagem', by: 'student' })
    expect(columnsOf(data)).toMatchObject({ completed: ['a'], cancelled: ['c'], planned: [] })
    expect(data.lessonPlans).toHaveLength(3)
    // Plano existente de aula cancelada continua editável.
    expect(data.saveLessonPlan('c', plan({ notes: 'guardar' })).ok).toBe(true)
  })

  it('cancelamento com reposição vira reagendada; a reposição tem plano próprio; reposição cancelada reverte', async () => {
    const data = await setup([lesson('a', at(22, 9))])
    data.saveLessonPlan('a', plan({ link: LINK }))
    data.cancelLesson('a', { reason: 'viagem', by: 'student' })
    const made = data.scheduleMakeup('a', { date: dayKey(at(24, 9)), time: '10:00', durationMinutes: 30 })
    if (!made.ok) throw new Error(made.error)
    const id = made.makeup.id
    expect(columnsOf(data)).toMatchObject({ rescheduled: ['a'], pending: [id] })
    expect(planOf(data.lessonPlans, id)).toBeUndefined()
    data.saveLessonPlan(id, plan({ objective: 'Novo' }))
    expect(planOf(data.lessonPlans, 'a')).toMatchObject({ objective: 'Simple Past', link: LINK })

    data.cancelLesson(id, { reason: 'doença', by: 'teacher' })
    expect(columnsOf(data).rescheduled).toEqual([])
    expect(columnsOf(data).cancelled).toEqual(expect.arrayContaining(['a', id]))
    expect(data.lessonPlans).toHaveLength(2)
  })

  it.each([['recorrente', { ruleId: 'slot-1' }], ['avulsa', {}]] as const)('aula %s reagendada mantém id e plano; voltar ao horário desfaz', async (_, over) => {
    const data = await setup([lesson('a', at(22, 9), over)])
    data.saveLessonPlan('a', plan({ link: LINK }))
    expect(data.changeLesson('a', { date: dayKey(at(23, 9)), time: '09:00', durationMinutes: 30 }).ok).toBe(true)
    expect(columnsOf(data).rescheduled).toEqual(['a'])
    expect(previousStart(data.lessons[0]!)!.getTime()).toBe(at(22, 9).getTime())
    expect(planOf(data.lessonPlans, 'a')!.link).toBe(LINK)

    data.changeLesson('a', { date: dayKey(at(22, 9)), time: '09:00', durationMinutes: 30 })
    expect(columnsOf(data).planned).toEqual(['a'])
  })

  it('mudar só a duração não é reagendar', async () => {
    const data = await setup([lesson('a', at(22, 9), { ruleId: 'slot-1' })])
    data.changeLesson('a', { date: dayKey(at(22, 9)), time: '09:00', durationMinutes: 60 })
    expect(columnOf(data.lessons[0]!)).toBe('pending')
  })

  it('remover da agenda esconde o cartão; desfazer traz o mesmo plano', async () => {
    const data = await setup([lesson('a', at(22, 9))])
    data.saveLessonPlan('a', plan({ link: LINK }))
    expect(data.removeLessonFromAgenda('a').ok).toBe(true)
    expect(Object.values(columnsOf(data)).flat()).toEqual([])
    expect(data.lessonPlans).toHaveLength(1)
    data.restoreLessonToAgenda('a')
    expect(columnsOf(data).planned).toEqual(['a'])
  })

  it('indicadores batem com as colunas e o progresso considera 7 dias', async () => {
    const data = await setup([
      lesson('a', at(22, 9)), lesson('b', at(23, 9)), lesson('longe', addDays(NOW, 30)),
      lesson('ok', at(14, 9), { status: 'completed' }), lesson('falta', at(15, 9), { status: 'student_absence' }),
    ])
    data.saveLessonPlan('a', plan({ link: LINK }))
    const board = buildBoard(data.lessons, data.lessonPlans, data.now)
    expect(lessonIndicators(board, data.lessons, data.lessonPlans, data.now)).toEqual({
      pending: 2, planned: 1, completed: 1, cancelled: 0, rescheduled: 0, upcoming: 2, prepared: 1, progress: 50,
    })
  })
})

describe('ocorrências não ministradas', () => {
  it('ficam fora do quadro, separadas por tipo, com vínculo à aula e ao aluno', async () => {
    const data = await setup([lesson('a', at(21, 7)), lesson('b', at(21, 8)), lesson('c', at(22, 9))])
    data.setLessonOutcome('a', 'student_absence')
    data.setLessonOutcome('b', 'teacher_absence')
    data.cancelLesson('c', { reason: 'viagem', by: 'student' })
    expect(Object.values(columnsOf(data)).flat()).toEqual(['c'])
    const found = notTaughtLessons(data.lessons)
    expect(found.map((l) => [l.id, l.status, l.studentId])).toEqual([['b', 'teacher_absence', 'maria'], ['a', 'student_absence', 'maria']])
    expect(found.filter((l) => l.status === 'student_absence')).toHaveLength(1)
    expect(found.filter((l) => l.status === 'teacher_absence')).toHaveLength(1)
  })
})

describe('versões do planejamento', () => {
  it('cria versão só em alteração real e preserva os dados completos com data e hora', async () => {
    const data = await setup([lesson('a', at(22, 9))])
    data.saveLessonPlan('a', plan({ activities: 'Ditado', link: LINK }))
    vi.setSystemTime(addMinutes(NOW, 5))
    const same = data.saveLessonPlan('a', plan({ activities: ' Ditado ', link: LINK }))
    expect(same).toMatchObject({ ok: true, changed: false })
    expect(data.lessonPlans[0]!.revisions).toEqual([])
    expect(data.lessonPlans[0]!.updatedAt.getTime()).toBe(NOW.getTime())

    data.saveLessonPlan('a', plan({ objective: 'Present Perfect' }))
    const [first] = data.lessonPlans[0]!.revisions
    expect(first).toMatchObject({ objective: 'Simple Past', activities: 'Ditado', link: LINK })
    expect(first!.savedAt.getTime()).toBe(NOW.getTime())
    vi.setSystemTime(addMinutes(NOW, 10))
    data.saveLessonPlan('a', plan({ objective: 'Listening' }))
    expect(data.lessonPlans[0]!.revisions.map((r) => r.objective)).toEqual(['Simple Past', 'Present Perfect'])
  })
})

describe('histórico de planejamentos', () => {
  const save = (data: ReturnType<typeof useDataStore>) => {
    data.saveLessonPlan('a', plan({ materials: 'Livro' }))
    data.saveLessonPlan('a', plan({ materials: 'Áudio', notes: 'n', link: LINK }))
  }
  const expectKept = (data: ReturnType<typeof useDataStore>, reason: string) => {
    expect(data.lessons.some((l) => l.id === 'a')).toBe(false)
    expect(Object.values(columnsOf(data)).flat()).not.toContain('a')
    const [kept] = retiredPlans(data.lessonPlans)
    expect(kept).toMatchObject({ lessonId: 'a', studentId: 'maria', materials: 'Áudio', notes: 'n', link: LINK, retired: { reason, durationMinutes: 30 } })
    expect(kept!.retired!.originalStart.getTime()).toBe(at(22, 9).getTime())
    expect(kept!.revisions).toHaveLength(1)
  }

  it('remoção da agenda guarda o plano; desfazer o devolve ao quadro', async () => {
    const data = await setup([lesson('a', at(22, 9))])
    save(data)
    data.removeLessonFromAgenda('a')
    expectKept(data, 'agenda')
    data.restoreLessonToAgenda('a')
    expect(retiredPlans(data.lessonPlans)).toEqual([])
    expect(columnsOf(data).planned).toEqual(['a'])
  })

  it('pausa e arquivamento preservam o plano, mesmo quando a aula é apagada', async () => {
    for (const reason of ['pause', 'archive'] as const) {
      const data = await setup([lesson('a', at(22, 9), { ruleId: 'slot-1' })])
      save(data)
      const result = reason === 'pause'
        ? data.pauseStudent('maria', dayKey(at(21, 9)), { withdrawRegular: true })
        : data.archiveStudent('maria', { withdrawRegular: true })
      expect(result.ok).toBe(true)
      expectKept(data, reason)
    }
  })

  it('mudança da programação preserva o plano com a data original', async () => {
    const data = await setup([lesson('a', at(22, 9), { ruleId: 'slot-1' })])
    save(data)
    const maria = data.students[0]!
    const result = data.saveStudent({
      name: maria.name, level: maria.level, objective: maria.objective, notes: maria.notes, colorKey: maria.colorKey,
      priceCents: maria.priceCents, absencePolicy: maria.absencePolicy, startDate: maria.schedule.startDate,
      slots: [{ weekday: 3, startTime: '15:00', durationMinutes: 30 }],
    }, { id: 'maria' })
    expect(result.ok).toBe(true)
    expectKept(data, 'schedule')
  })
})
