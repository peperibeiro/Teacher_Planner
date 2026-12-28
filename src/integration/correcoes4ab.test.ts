import { emptyDraft } from '@/domain/evaluation'
// Correções da auditoria 4A/4B: A1, A2, A3, D2 (pausas), D3/B2 (passado) e B1 (preço ao desfazer).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { dayKey } from '@/domain/calendar'
import { HORIZON_DAYS } from '@/domain/reconcile'
import { overlapsPause } from '@/domain/pauses'
import { addDaysKey } from '@/domain/dateKey'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate } from '@/domain/time'
import type { Lesson, Student, Task, TaskType } from '@/domain/types'
import StudentStatusDrawer from '@/features/students/StudentStatusDrawer.vue'
import { useStatusDialog } from '@/features/students/useStatusDialog'
import { useDataStore } from '@/stores/data'
import { draft, lessonAt, NOW } from '@/test/helpers'

// Hoje: segunda, 21/12/2026, 10:00 SP. Maria: segundas e quintas, 09:00, 60 min.
let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

type Data = ReturnType<typeof useDataStore>
async function setup() {
  const data = useDataStore()
  await data.load()
  return data
}
const add = (data: Data, ...lessons: Lesson[]) => { data.allLessons = [...data.allLessons, ...lessons] }
const get = (data: Data, id: string) => data.allLessons.find((l) => l.id === id)
const regular = (data: Data, day: string, student = 'maria') => data.lessons.find((l) => l.studentId === student && dayKey(l.start) === day)!
const draftOf = (s: Student, over: Partial<StudentDraft> = {}): StudentDraft => ({
  name: s.name, level: s.level, age: s.age, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents, absencePolicy: s.absencePolicy,
  startDate: s.schedule.startDate, endDate: s.schedule.endDate, slots: s.schedule.slots.map(({ weekday, startTime, durationMinutes }) => ({ weekday, startTime, durationMinutes })), ...over,
})
const withdraw = { withdrawRegular: true }
const snapshot = (d: Data) => [d.students, d.allLessons, d.allTasks, d.allNotifications]
const unchanged = (d: Data, before: unknown[]) => snapshot(d).forEach((v, i) => expect(v).toBe(before[i]))
const unique = (list: { id: string }[]) => expect(new Set(list.map((x) => x.id)).size).toBe(list.length)

describe('A1: desfazer remoção revalida a situação atual', () => {
  const removed = async () => {
    const data = await setup()
    const id = regular(data, '2026-12-28').id
    data.removeLessonFromAgenda(id)
    return { data, id }
  }
  const refused = (data: Data, id: string, error: string) => {
    const before = snapshot(data)
    expect(data.restoreLessonToAgenda(id)).toMatchObject({ ok: false, error })
    unchanged(data, before)
    expect(get(data, id)!.agendaRemoval).toBeDefined()
  }

  it('restauração válida permanece depois de reconciliar, com o mesmo id e sem duplicatas', async () => {
    const { data, id } = await removed()
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    data.extendHorizon()
    expect(data.lessons.filter((l) => l.id === id)).toHaveLength(1)
    unique(data.allLessons); unique(data.allTasks); unique(data.allNotifications)
  })

  it('pausa registrada depois impede, e reativar volta a permitir', async () => {
    const { data, id } = await removed()
    expect(data.pauseStudent('maria', '2026-12-22', withdraw).ok).toBe(true)
    refused(data, id, 'paused')
    data.resumeStudent('maria', '2026-12-22')
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    data.extendHorizon()
    expect(get(data, id)).toBeDefined()
  })

  it('horário retirado da programação impede', async () => {
    const { data, id } = await removed()
    data.saveStudent(draftOf(data.studentsById.maria!, { slots: [{ weekday: 4, startTime: '09:00', durationMinutes: 60 }] }), { id: 'maria' })
    refused(data, id, 'not_in_schedule')
  })

  it('conflito com outra aula impede', async () => {
    const { data, id } = await removed()
    add(data, lessonAt('x', 'joana', spDate(2026, 11, 28, 9, 30)))
    refused(data, id, 'conflict')
  })
})

describe('A2: tarefas acompanham falta, conclusão e cancelamento', () => {
  const past = lessonAt('p', 'maria', spDate(2026, 11, 20, 8, 0))
  const task = (data: Data, type: TaskType) => data.allTasks.filter((t) => t.lessonId === 'p' && t.type === type)
  const absent = async () => {
    const data = await setup()
    add(data, { ...past, status: 'student_absence' })
    const alert: Task = { id: 'absence_alert:p', type: 'absence_alert', studentId: 'maria', lessonId: 'p', title: 'x', description: 'x', createdAt: NOW, dueAt: NOW, status: 'pending' }
    data.allTasks = [...data.allTasks, alert]
    return data
  }

  it('ausência sem avaliação; corrigir encerra o alerta e cria a avaliação, sem duplicar ao alternar', async () => {
    const data = await absent()
    expect(task(data, 'review_lesson')).toEqual([])
    data.setLessonOutcome('p', 'completed')
    expect(task(data, 'absence_alert')[0]!.status).toBe('cancelled')
    expect(task(data, 'review_lesson')).toEqual([expect.objectContaining({ status: 'pending' })])
    expect(data.notifications.some((n) => n.taskId === 'review_lesson:p')).toBe(true)
    data.setLessonOutcome('p', 'teacher_absence')
    expect([task(data, 'review_lesson')[0]!.status, task(data, 'absence_alert')[0]!.status]).toEqual(['cancelled', 'cancelled'])
    data.setLessonOutcome('p', 'student_absence')
    expect(task(data, 'absence_alert')[0]!.status).toBe('pending')
    data.setLessonOutcome('p', 'completed')
    expect(task(data, 'review_lesson')).toHaveLength(1)
    expect(task(data, 'review_lesson')[0]!.status).toBe('pending')
    unique(data.allTasks); unique(data.allNotifications)
  })

  it('avaliação já concluída continua concluída', async () => {
    const data = await setup()
    add(data, past)
    data.setLessonOutcome('p', 'completed')
    expect(data.saveEvaluation('p', { ...emptyDraft(), participation: 'good', comprehension: 'good', reading: 'good', writing: 'good', pronunciation: 'good', engagement: 'good', content: 'complete', evolved: 'no' }).ok).toBe(true)
    data.setLessonOutcome('p', 'student_absence')
    data.setLessonOutcome('p', 'completed')
    expect(task(data, 'review_lesson')).toEqual([expect.objectContaining({ status: 'done' })])
  })

  it('cancelar encerra falta e avaliação, e mantém a resolução pendente', async () => {
    const data = await absent()
    data.cancelLesson('p', { reason: 'x', by: 'student', confirmCorrection: true })
    expect(data.allTasks.filter((t) => t.lessonId === 'p' && t.status === 'pending').map((t) => t.type)).toEqual(['resolve_cancellation'])
  })
})

describe('A3: aulas conhecidas além de 90 dias', () => {
  const key = '2027-05-04' // terça, bem depois da janela
  const at = (h: number, m: number, over: Partial<Lesson> = {}) => lessonAt('far', 'joana', spDate(2027, 4, 4, h, m), { durationMinutes: 60, ...over })
  const tuesday = (startTime: string) => draft({ slots: [{ weekday: 2, startTime, durationMinutes: 60 }] })

  it.each<[string, Partial<Lesson>]>([
    ['reposição', { kind: 'makeup', makeupForId: 'o' }],
    ['ocorrência deslocada', { ruleId: 'slot-1', origin: { start: spDate(2027, 4, 3, 19, 0), durationMinutes: 60 } }],
  ])('cadastro recusa sobreposição parcial com %s; prévia igual à confirmação', async (_, over) => {
    const data = await setup()
    add(data, at(18, 30, over))
    const before = snapshot(data)
    const preview = data.previewStudent(tuesday('18:00'))
    const result = data.saveStudent(tuesday('18:00'))
    expect([preview.ok, result.ok]).toEqual([false, false])
    expect(result.conflicts).toEqual(preview.conflicts)
    expect(result.conflicts.some((c) => c.other.id === 'far')).toBe(true)
    unchanged(data, before)
  })

  it('aulas consecutivas são aceitas e a janela continua em 90 dias', async () => {
    const data = await setup()
    add(data, at(19, 0, { kind: 'makeup', makeupForId: 'o' }))
    const result = data.saveStudent(tuesday('18:00'))
    expect(result.ok).toBe(true)
    const last = addDaysKey(dayKey(NOW), HORIZON_DAYS)
    expect(data.lessons.filter((l) => l.studentId === result.student.id).every((l) => dayKey(l.start) <= last)).toBe(true)
  })

  it('virada da meia-noite', async () => {
    const data = await setup()
    add(data, at(0, 0, { kind: 'makeup', makeupForId: 'o' }))
    expect(data.previewStudent(draft({ slots: [{ weekday: 1, startTime: '23:30', durationMinutes: 60 }] })).ok).toBe(false)
    expect(data.previewStudent(draft({ slots: [{ weekday: 1, startTime: '23:00', durationMinutes: 60 }] })).ok).toBe(true)
  })

  it('edição e reativação também recusam', async () => {
    const data = await setup()
    add(data, at(18, 0, { kind: 'makeup', makeupForId: 'o' }))
    const edit = draftOf(data.studentsById.maria!, { slots: [{ weekday: 2, startTime: '18:00', durationMinutes: 60 }] })
    expect(data.previewStudent(edit, { id: 'maria' }).ok).toBe(false)
    expect(data.saveStudent(edit, { id: 'maria' }).ok).toBe(false)
    data.students = data.students.map((s) => (s.id === 'maria' ? { ...s, status: 'paused', pauses: [{ from: '2026-12-22' }], schedule: { ...s.schedule, slots: [{ id: 'slot-9', weekday: 2, startTime: '18:00', durationMinutes: 60 }] } } : s))
    expect(data.previewResume('maria', '2026-12-28').ok).toBe(false)
    expect(data.resumeStudent('maria', '2026-12-28').ok).toBe(false)
    expect(key > addDaysKey(dayKey(NOW), HORIZON_DAYS)).toBe(true)
  })
})

describe('D2: nenhuma aula durante a pausa', () => {
  const blocked = (data: Data, from: string) => {
    const before = snapshot(data)
    const plan = data.pauseStudent('maria', from)
    expect(plan).toMatchObject({ ok: false, blocked: 'lessons_in_pause' })
    unchanged(data, before)
    return plan.pauseLessons!.map((l) => l.id)
  }

  it.each<[string, Partial<Lesson>]>([['normal', {}], ['reposição', { kind: 'makeup', makeupForId: 'o' }]])('aula %s impede a pausa e nada é removido', async (_, over) => {
    const data = await setup()
    add(data, lessonAt('a', 'maria', spDate(2027, 5, 15, 15, 0), over))
    expect(blocked(data, '2027-01-04')).toContain('a')
  })

  it('aula que atravessa a meia-noite para dentro da pausa conta', async () => {
    expect(overlapsPause({ start: spDate(2027, 0, 3, 23, 30), durationMinutes: 60 }, [{ from: '2027-01-04' }])).toBe(true)
    expect(overlapsPause({ start: spDate(2027, 0, 3, 23, 0), durationMinutes: 60 }, [{ from: '2027-01-04' }])).toBe(false)
    expect(overlapsPause({ start: spDate(2027, 0, 5, 0, 0), durationMinutes: 30 }, [{ from: '2027-01-04', to: '2027-01-04' }])).toBe(false)
  })

  it('sem aulas no período a pausa é aceita; o passado não muda', async () => {
    const data = await setup()
    const history = data.lessons.filter((l) => l.studentId === 'maria' && l.start <= NOW)
    data.allLessons = data.allLessons.map((l) => (l.studentId === 'maria' && l.start > NOW ? { ...l, status: 'cancelled' } : l))
    expect(data.pauseStudent('maria', '2026-12-21').ok).toBe(true)
    for (const l of history) expect(data.lessons).toContain(l)
  })

  it('não aceita mover nem repor dentro de uma pausa programada', async () => {
    const data = await setup()
    data.pauseStudent('maria', '2027-01-04', withdraw)
    const id = regular(data, '2026-12-28').id
    const input = { date: '2027-01-05', time: '15:00', durationMinutes: 60 }
    expect(data.previewLessonChange(id, input)).toMatchObject({ ok: false, error: 'paused' })
    expect(data.changeLesson(id, input)).toMatchObject({ ok: false, error: 'paused' })
    data.cancelLesson(id, { reason: 'x', by: 'student' })
    expect(data.previewMakeup(id, input)).toMatchObject({ ok: false, error: 'paused' })
    expect(data.scheduleMakeup(id, input)).toMatchObject({ ok: false, error: 'paused' })
  })

  it('retorno programado: a pausa anterior não gera aula que entra nela pela meia-noite', async () => {
    const data = await setup()
    data.students = data.students.map((s) => (s.id === 'maria' ? { ...s, pauses: [{ from: '2027-01-05' }], status: 'paused', schedule: { ...s.schedule, slots: [{ id: 'slot-9', weekday: 1, startTime: '23:30', durationMinutes: 60 }] } } : s))
    data.allLessons = data.allLessons.filter((l) => l.studentId !== 'maria')
    data.resumeStudent('maria', '2027-01-12')
    expect(data.lessons.some((l) => l.studentId === 'maria' && dayKey(l.start) === '2027-01-04')).toBe(false)
  })

  it.each<[string, Partial<Lesson>]>([
    ['reposição', { ruleId: undefined, kind: 'makeup', makeupForId: 'o' }],
    ['alterada individualmente', { ruleId: 'slot-1', origin: { start: spDate(2027, 0, 4, 9, 0), durationMinutes: 60 } }],
    ['avulsa (sem regra)', { ruleId: undefined }],
    ['com relatório', { ruleId: 'slot-1', hasReport: true }],
  ])('pedir para retirar as regulares não retira aula %s', async (_, over) => {
    const data = await setup()
    add(data, lessonAt('ind', 'maria', spDate(2027, 0, 5, 15, 0), over))
    const before = snapshot(data)
    const plan = data.pauseStudent('maria', '2027-01-04', withdraw)
    expect(plan).toMatchObject({ ok: false, blocked: 'lessons_in_pause', toRemove: [] })
    expect(plan.pauseLessons!.map((l) => l.id)).toEqual(['ind'])
    unchanged(data, before)
  })

  it('as retiradas não voltam dentro do período pausado; a geração recomeça no retorno', async () => {
    const data = await setup()
    expect(data.pauseStudent('maria', '2026-12-28', withdraw).ok).toBe(true)
    data.resumeStudent('maria', '2027-01-11')
    const days = data.lessons.filter((l) => l.studentId === 'maria').map((l) => dayKey(l.start))
    expect(days.filter((d) => d >= '2026-12-28' && d < '2027-01-11')).toEqual([])
    expect(days).toContain('2027-01-11')
  })

  it('o painel lista as aulas e só confirma com a escolha explícita', async () => {
    const data = await setup()
    const context: { teleports?: Record<string, string> } = {}
    await renderToString(createSSRApp({ render: () => h(StudentStatusDrawer, { mode: 'pause', studentId: 'maria' }) }).use(pinia), context)
    expect(context.teleports!.body).toContain('Não é possível pausar')
    expect(context.teleports!.body).toContain('não serão recuperadas dentro do período pausado')
    expect(context.teleports!.body).not.toMatch(/<input[^>]*type="checkbox"[^>]*checked/)
    const d = effectScope().run(() => useStatusDialog(() => 'pause', () => 'maria'))!
    expect([d.withdraw.value, d.canConfirm.value]).toEqual([false, false])
    expect(d.confirm()).toBeNull()
    d.withdraw.value = true
    expect(d.canConfirm.value).toBe(true)
    expect(d.confirm()).not.toBeNull()
    expect(data.studentsById.maria!.status).toBe('paused')
  })
})

describe('D3/B2: aula agendada não vai para o passado', () => {
  it.each<[string, Partial<Lesson>]>([['normal', {}], ['de reposição', { kind: 'makeup', makeupForId: 'o' }]])('aula %s', async (_, over) => {
    const data = await setup()
    add(data, lessonAt('a', 'maria', spDate(2026, 11, 26, 15, 0), over))
    for (const [date, time] of [['2026-12-20', '15:00'], ['2026-12-21', '09:59'], ['2026-12-21', '10:00']] as const) {
      const input = { date, time, durationMinutes: 30 }
      expect(data.previewLessonChange('a', input)).toMatchObject({ ok: false, error: 'past' })
      expect(data.changeLesson('a', input)).toMatchObject({ ok: false, error: 'past' })
    }
    expect(data.changeLesson('a', { date: '2026-12-26', time: '16:00', durationMinutes: 30 }).ok).toBe(true)
  })

  it('mudar só a duração de uma aula passada continua permitido', async () => {
    const data = await setup()
    add(data, lessonAt('v', 'maria', spDate(2026, 11, 20, 7, 0)))
    expect(data.changeLesson('v', { date: '2026-12-20', time: '07:00', durationMinutes: 60 }).ok).toBe(true)
    expect(get(data, 'v')!.status).toBe('scheduled')
  })
})

describe('B1: desfazer mantém o valor congelado', () => {
  it('não recalcula pelo valor atual do aluno', async () => {
    const data = await setup()
    const id = regular(data, '2026-12-28').id
    const price = get(data, id)!.priceCents
    data.removeLessonFromAgenda(id)
    data.saveStudent(draftOf(data.studentsById.maria!, { priceCents: price + 1999 }), { id: 'maria' })
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    data.extendHorizon()
    expect(get(data, id)!.priceCents).toBe(price)
  })
})
