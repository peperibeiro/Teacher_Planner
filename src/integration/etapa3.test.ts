import { useFinanceStore } from '@/stores/finance'
// Regressão integrada da Etapa 3: alunos, programação, calendários, perfil, Home e tarefas sobre a mesma store.
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { dayKey, lessonsForDay } from '@/domain/calendar'
import { listStudents } from '@/domain/studentList'
import { summarize } from '@/domain/summary'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'
import { useStudentCalendar } from '@/features/students/useStudentCalendar'
import { useStudentProfile } from '@/features/students/useStudentProfile'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { draft, NOW } from '@/test/helpers'
import StudentDetailView from '@/views/StudentDetailView.vue'
import StudentsView from '@/views/StudentsView.vue'

const monthForecast = () => useFinanceStore().overview().forecast

let pinia: Pinia
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  pinia = createPinia()
  setActivePinia(pinia)
})
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = useDataStore()
  await data.load()
  return { data, agenda: useAgendaStore() }
}
type Data = ReturnType<typeof useDataStore>

const draftOf = (s: Student, over: Partial<StudentDraft> = {}): StudentDraft => ({
  name: s.name, level: s.level, age: s.age, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents,
  meetUrl: s.meetUrl, driveUrl: s.driveUrl, absencePolicy: s.absencePolicy, startDate: s.schedule.startDate, endDate: s.schedule.endDate,
  slots: s.schedule.slots.map(({ weekday, startTime, durationMinutes }) => ({ weekday, startTime, durationMinutes })), ...over,
})
const of = (data: Data, id: string) => data.lessons.filter((l) => l.studentId === id)
const future = (data: Data, id: string) => of(data, id).filter((l) => l.start.getTime() > data.now.getTime())
const past = (data: Data, id: string) => of(data, id).filter((l) => l.start.getTime() <= data.now.getTime())

/** Invariantes que valem depois de qualquer operação. */
function expectConsistent(data: Data) {
  const ids = data.lessons.map((l) => l.id)
  expect(new Set(ids).size).toBe(ids.length)
  const instants = data.lessons.filter((l) => l.status !== 'cancelled').map((l) => `${l.studentId}@${l.start.getTime()}`)
  expect(new Set(instants).size).toBe(instants.length)
  expect(data.lessons.every((l) => data.studentsById[l.studentId])).toBe(true)
  const known = new Set(ids)
  expect(data.tasks.filter((t) => t.status === 'pending' && t.lessonId && !known.has(t.lessonId))).toEqual([])
  expect(data.notifications.every((n) => data.tasksById[n.taskId])).toBe(true)
}

async function render(component: Component, props: Record<string, unknown> = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/alunos')
  const html = await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia).use(router))
  return html.replace(/<!--.*?-->/g, '').replace(/\u00a0/g, ' ')
}

const MONDAY = spDate(2026, 11, 28)
const names = (lessons: readonly Lesson[], data: Data) => lessons.map((l) => data.studentsById[l.studentId]!.name)

describe('cadastro refletido em todo o aplicativo', () => {
  it('gera aulas e aparece na listagem, no calendário global, no perfil e no calendário individual', async () => {
    const { data, agenda } = await setup()
    const forecast = monthForecast().lessons
    const plan = data.saveStudent(draft({ name: 'Carla Dias', meetUrl: 'https://meet.google.com/abc-defg-hij' }))
    const id = plan.student.id

    expect(plan.ok).toBe(true)
    expect(listStudents(data.students, { query: 'carla', status: 'all', order: 'asc' }).map((s) => s.id)).toEqual([id])
    expect(await render(StudentsView)).toContain('Carla Dias')
    expect(names(lessonsForDay(agenda.lessonsByDay, MONDAY), data)).toContain('Carla Dias')
    expect(monthForecast().lessons).toBe(forecast + 2) // 21 e 28/12
    const profile = useStudentProfile(() => data.studentsById[id]!)
    expect(profile.lessons.value).toHaveLength(13)
    expect(await render(StudentDetailView, { id })).toContain('https://meet.google.com/abc-defg-hij')
    expectConsistent(data)
  })

  it('não cadastra nada quando há conflito', async () => {
    const { data } = await setup()
    const [students, lessons] = [data.students, data.lessons]
    const plan = data.saveStudent(draft({ slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 60 }] }))
    expect(plan.ok).toBe(false)
    expect(data.students).toBe(students)
    expect(data.lessons).toBe(lessons)
  })
})

describe('edição', () => {
  it('troca os horários a partir de uma data, sem mexer no passado nem nas aulas anteriores à vigência', async () => {
    const { data, agenda } = await setup()
    const before = future(data, 'maria')
    const history = past(data, 'maria')
    const profile = useStudentProfile(() => data.studentsById.maria!)
    const change = draftOf(data.studentsById.maria!, { name: 'Maria C. Souza', priceCents: 9000, slots: [{ weekday: 2, startTime: '08:00', durationMinutes: 60 }] })

    expect(data.saveStudent(change, { id: 'maria', apply: { mode: 'from_date', date: '2027-01-04' } }).ok).toBe(true)

    expect(past(data, 'maria')).toEqual(history)
    const after = future(data, 'maria')
    expect(after.filter((l) => dayKey(l.start) < '2027-01-04')).toEqual(before.filter((l) => dayKey(l.start) < '2027-01-04').map((l) => ({ ...l, priceCents: 9000 }))) // novo valor vale desde hoje
    expect(after.filter((l) => dayKey(l.start) >= '2027-01-04').every((l) => new Date(`${dayKey(l.start)}T12:00:00Z`).getUTCDay() === 2)).toBe(true)
    expect(names(lessonsForDay(agenda.lessonsByDay, spDate(2027, 0, 5)), data)).toContain('Maria C. Souza')
    expect(names(lessonsForDay(agenda.lessonsByDay, spDate(2027, 0, 4)), data)).not.toContain('Maria C. Souza')
    expect(profile.lessons.value).toEqual(of(data, 'maria'))
    const html = await render(StudentDetailView, { id: 'maria' })
    for (const text of ['Maria C. Souza', '90,00']) expect(html).toContain(text)
    expectConsistent(data)

    const saved = data.lessons
    data.saveStudent(change, { id: 'maria', apply: { mode: 'from_date', date: '2027-01-04' } })
    expect(data.lessons).toEqual(saved)
  })

  it('preserva a aula cancelada, a falta e a reposição ao mudar a programação', async () => {
    const { data } = await setup()
    const kept = [...of(data, 'pedro'), ...of(data, 'beatriz')].filter((l) => l.status === 'cancelled' || l.status === 'student_absence' || l.kind === 'makeup')
    expect(kept).toHaveLength(3)
    for (const [id, weekday, startTime] of [['pedro', 6, '15:00'], ['beatriz', 7, '16:00']] as const) {
      expect(data.saveStudent(draftOf(data.studentsById[id]!, { slots: [{ weekday, startTime, durationMinutes: 30 }] }), { id }).ok).toBe(true)
    }
    for (const lesson of kept) expect(data.lessons).toContainEqual(lesson)
    expectConsistent(data)
  })

  it('editar um aluno pausado não gera aulas', async () => {
    const { data } = await setup()
    const history = of(data, 'rafael')
    expect(data.saveStudent(draftOf(data.studentsById.rafael!, { slots: [{ weekday: 2, startTime: '07:00', durationMinutes: 30 }] }), { id: 'rafael' }).ok).toBe(true)
    expect(of(data, 'rafael')).toEqual(history)
    expect(data.studentsById.rafael!.status).toBe('paused')
    expectConsistent(data)
  })
})

describe('pausa e reativação', () => {
  it.each([['imediata', '2026-12-21'], ['programada', '2027-01-04']])('pausa %s e retorno futuro: sem aulas no período, em todas as telas', async (_, from) => {
    const { data, agenda } = await setup()
    const history = past(data, 'maria')
    const profile = useStudentProfile(() => data.studentsById.maria!)

    expect(data.pauseStudent('maria', from, { withdrawRegular: true }).ok).toBe(true)
    expect(data.studentsById.maria!.status).toBe('paused')
    expect(future(data, 'maria').filter((l) => dayKey(l.start) >= from)).toEqual([])
    expect(profile.paused.value).toBe(true)
    expect(profile.lessons.value).toEqual(of(data, 'maria'))
    expect(await render(StudentDetailView, { id: 'maria' })).toContain('Reativar')
    expectConsistent(data)

    expect(data.resumeStudent('maria', '2027-02-01').ok).toBe(true)
    // Pausa que ainda não começou é apenas cancelada; a que já começou retorna na data escolhida.
    const gapStart = from > dayKey(data.now) ? undefined : '2027-02-01'
    expect(data.studentsById.maria!.status).toBe('active')
    if (gapStart) expect(future(data, 'maria').every((l) => dayKey(l.start) >= gapStart)).toBe(true)
    expect(past(data, 'maria')).toEqual(history)
    expect(names(lessonsForDay(agenda.lessonsByDay, spDate(2027, 1, 1)), data)).toContain('Maria Clara')
    expectConsistent(data)
  })

  it('reativa hoje o aluno pausado dos mocks e bloqueia pausas sobrepostas', async () => {
    const { data } = await setup()
    const history = of(data, 'rafael')
    expect(data.resumeStudent('rafael', '2026-12-21').ok).toBe(true)
    expect(future(data, 'rafael').length).toBeGreaterThan(0)
    for (const lesson of history) expect(data.lessons).toContainEqual(lesson)
    expect(data.pauseStudent('rafael', '2027-01-11', { withdrawRegular: true }).ok).toBe(true)
    const lessons = data.lessons
    expect(data.pauseStudent('rafael', '2027-01-18', { withdrawRegular: true }).ok).toBe(false)
    expect(data.lessons).toBe(lessons)
    expectConsistent(data)
  })
})

describe('tarefas acompanham as aulas', () => {
  const planTask = (data: Data) => data.tasks.find((t) => t.status === 'pending' && t.type === 'prepare_plan')!

  it('tarefa pendente de aula removida some da lista, das notificações e da Home, e volta com a aula', async () => {
    const { data } = await setup()
    const task = planTask(data)
    const before = { tasks: data.tasks, notifications: data.notifications, pending: data.summary.pendingTasks }
    expect(data.notifications.some((n) => n.taskId === task.id)).toBe(true)

    // Reposições agendadas impedem a pausa: resolvidas antes, como a professora faria.
    data.allLessons = data.allLessons.map((l) => (l.studentId === task.studentId && l.kind === 'makeup' ? { ...l, status: 'cancelled' } : l))
    // Pausa de hoje: retira as aulas regulares futuras do aluno.
    data.pauseStudent(task.studentId!, '2026-12-21', { withdrawRegular: true })
    expect(data.tasksById[task.id]).toBeUndefined()
    expect(data.notifications.some((n) => n.taskId === task.id)).toBe(false)
    expect(data.summary.pendingTasks).toBeLessThan(before.pending)
    expectConsistent(data)

    data.resumeStudent(task.studentId!, '2026-12-21')
    expect(data.tasks).toEqual(before.tasks)
    expect(data.notifications).toEqual(before.notifications)
    expect(data.summary.pendingTasks).toBe(before.pending)
  })

  it('mantém o histórico de tarefas concluídas e canceladas', async () => {
    const { data } = await setup()
    const history = data.tasks.filter((t) => t.status !== 'pending')
    for (const s of data.students) if (s.status === 'active') data.pauseStudent(s.id, '2026-12-21', { withdrawRegular: true })
    expect(data.tasks.filter((t) => t.status !== 'pending')).toEqual(history)
    expectConsistent(data)
  })
})

describe('isolamento e resumo', () => {
  it('navegar no calendário do aluno não altera a agenda global', async () => {
    const { data, agenda } = await setup()
    agenda.setFilter('joana')
    agenda.mode = 'week'
    const state = () => [agenda.selected, agenda.mode, agenda.studentFilter, agenda.lessonsByDay]
    const before = state()
    const cal = useStudentCalendar(() => of(data, 'maria'))
    cal.mode.value = 'day'
    cal.select(spDate(2027, 1, 10))
    state().forEach((value, i) => expect(value).toBe(before[i]))
    expect(cal.lessonsByDay.value.size).toBeGreaterThan(0)
    expect([...cal.lessonsByDay.value.values()].flat().every((l) => l.studentId === 'maria')).toBe(true)
  })

  it('os indicadores da Home continuam derivados das mesmas listas', async () => {
    const { data } = await setup()
    data.pauseStudent('joana', '2026-12-21', { withdrawRegular: true })
    expect(data.summary).toEqual(summarize({ lessons: data.lessons, tasks: data.tasks, now: data.now }))
    expect(data.summary.lessonsToday).toBe(data.lessons.filter((l) => dayKey(l.start) === '2026-12-21' && l.status !== 'cancelled').length)
  })
})
