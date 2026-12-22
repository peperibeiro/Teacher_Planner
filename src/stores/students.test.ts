import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey, lessonsForDay } from '@/domain/calendar'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate, toSP } from '@/domain/time'
import type { Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { draft, NOW } from '@/test/helpers'
import { useAgendaStore } from './agenda'
import { useDataStore } from './data'

// Relógio fixo (segunda, 21/12/2026, 10:00): os mocks e as stores leem o horário atual.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = useDataStore()
  await data.load()
  return { data, agenda: useAgendaStore() }
}

// Segunda às 14:00 está livre nos mocks (há aulas às 09:00, 13:00 e 19:00).
const NEW = draft({ name: 'Carla Dias', priceCents: 10_000 })
const MONDAYS = ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01', '2027-03-08', '2027-03-15']

const draftOf = (s: Student, over: Partial<StudentDraft> = {}): StudentDraft => ({
  name: s.name, level: s.level, age: s.age, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents,
  meetUrl: s.meetUrl, driveUrl: s.driveUrl, absencePolicy: s.absencePolicy, startDate: s.schedule.startDate, endDate: s.schedule.endDate,
  slots: s.schedule.slots.map(({ weekday, startTime, durationMinutes }) => ({ weekday, startTime, durationMinutes })), ...over,
})
const time = (d: Date) => `${String(toSP(d).getHours()).padStart(2, '0')}:${String(toSP(d).getMinutes()).padStart(2, '0')}`

describe('previewStudent', () => {
  it('devolve o plano sem alterar alunos, aulas, índices nem resumos', async () => {
    const { data, agenda } = await setup()
    const state = () => [data.students, data.lessons, data.studentsById, data.activeIndex, data.summary, agenda.visibleLessons, agenda.lessonsByDay] as const
    const before = state()
    const copy = structuredClone({ students: [...before[0]], lessons: before[1].map((l) => ({ ...l, start: l.start.getTime() })) })

    const plan = data.previewStudent(NEW)
    data.previewStudent(draftOf(data.studentsById.maria!, { colorKey: 'olive', slots: [{ weekday: 2, startTime: '08:00', durationMinutes: 60 }] }), { id: 'maria' })

    expect(plan).toMatchObject({ ok: true, isNew: true })
    expect(plan.toCreate).toHaveLength(13)
    state().forEach((value, i) => expect(value).toBe(before[i]))
    expect({ students: [...data.students], lessons: data.lessons.map((l) => ({ ...l, start: l.start.getTime() })) }).toEqual(copy)
  })
})

describe('saveStudent', () => {
  it('cadastra o aluno e gera as aulas, sem tocar nas dos outros', async () => {
    const { data } = await setup()
    const students = data.students
    const lessons = data.lessons
    const plan = data.saveStudent(NEW)

    expect(plan.ok).toBe(true)
    expect(data.students).not.toBe(students)
    expect(data.students).toHaveLength(students.length + 1)
    expect(data.studentsById[plan.student.id]).toEqual(plan.student)
    const mine = data.lessons.filter((l) => l.studentId === plan.student.id)
    expect(mine.map((l) => dayKey(l.start))).toEqual(MONDAYS)
    expect(mine.every((l) => time(l.start) === '14:00' && l.durationMinutes === 30 && l.status === 'scheduled' && l.kind === 'normal')).toBe(true)
    expect(data.lessons.filter((l) => l.studentId !== plan.student.id)).toEqual(lessons)
    // imutabilidade: as listas anteriores não foram modificadas
    expect(students.some((s) => s.id === plan.student.id)).toBe(false)
    expect(lessons.some((l) => l.studentId === plan.student.id)).toBe(false)
  })

  it('as aulas novas entram no índice da agenda, em ordem de horário', async () => {
    const { data, agenda } = await setup()
    const before = agenda.lessonsByDay
    const { student } = data.saveStudent(NEW)

    expect(agenda.lessonsByDay).not.toBe(before)
    expect(lessonsForDay(agenda.lessonsByDay, NOW).map((l) => time(l.start))).toEqual(['09:00', '13:00', '14:00', '19:00'])
    for (const key of MONDAYS) {
      expect(agenda.lessonsByDay.get(key)!.filter((l) => l.studentId === student.id)).toHaveLength(1)
    }
  })

  it('o aluno novo funciona no filtro da agenda', async () => {
    const { data, agenda } = await setup()
    const total = agenda.visibleLessons.length
    const { student } = data.saveStudent(NEW)
    expect(agenda.visibleLessons).toHaveLength(total + 13)

    agenda.setFilter(student.id)
    expect(agenda.visibleLessons).toHaveLength(13)
    expect([...agenda.lessonsByDay.keys()].sort()).toEqual(MONDAYS)
    agenda.setFilter('maria')
    expect(agenda.visibleLessons.some((l) => l.studentId === student.id)).toBe(false)
  })

  it('um filtro já ativo continua valendo depois do cadastro', async () => {
    const { data, agenda } = await setup()
    agenda.setFilter('maria')
    const before = agenda.visibleLessons.length
    data.saveStudent(NEW)
    expect(agenda.visibleLessons).toHaveLength(before)
    expect(agenda.visibleLessons.every((l) => l.studentId === 'maria')).toBe(true)
  })

  it('atualiza os indicadores e o previsto do mês da Home', async () => {
    const { data } = await setup()
    const before = data.summary
    data.saveStudent(NEW)
    expect(data.summary).toEqual({
      ...before,
      lessonsToday: before.lessonsToday + 1,
      forecastLessons: before.forecastLessons + 2, // 21 e 28/12
      forecast: before.forecast + 200,
    })
  })

  it('com conflito de horário não altera a store', async () => {
    const { data } = await setup()
    const [students, lessons, summary] = [data.students, data.lessons, data.summary]
    const plan = data.saveStudent(draft({ slots: [{ weekday: 1, startTime: '19:00', durationMinutes: 30 }] }))
    expect(plan.ok).toBe(false)
    expect(data.students).toBe(students)
    expect(data.lessons).toBe(lessons)
    expect(data.summary).toBe(summary)
  })
})

describe('mudança de cor', () => {
  it.each(['novo', 'dos exemplos'])('propaga para o calendário sem recriar aulas (aluno %s)', async (kind) => {
    const { data, agenda } = await setup()
    const id = kind === 'novo' ? data.saveStudent(NEW).student.id : 'maria'
    const old = data.studentsById[id]!
    const lessons = [...data.lessons]
    const byId = data.studentsById

    const plan = data.saveStudent(draftOf(old, { colorKey: 'olive' }), { id })

    expect(plan).toMatchObject({ ok: true, scheduleChanged: false, toCreate: [], toRemove: [] })
    expect(data.studentsById).not.toBe(byId)
    expect(data.students.find((s) => s.id === id)!.colorKey).toBe('olive')
    // O calendário obtém a cor pela aula: aula -> aluno -> token.
    agenda.setFilter(id)
    for (const l of agenda.visibleLessons) {
      expect(colorOf(data.studentsById[l.studentId]!.colorKey).strong).toBe('var(--student-olive-strong)')
    }
    expect(data.lessons).toEqual(lessons)
    expect(old.colorKey).not.toBe('olive')
  })
})

describe('salvar o mesmo cadastro duas vezes', () => {
  const snapshot = (data: ReturnType<typeof useDataStore>) => ({ students: [...data.students], lessons: [...data.lessons], summary: data.summary })

  it('pela edição, não duplica alunos nem aulas', async () => {
    const { data, agenda } = await setup()
    const { student } = data.saveStudent(NEW)
    const before = snapshot(data)
    for (let i = 0; i < 2; i++) expect(data.saveStudent(NEW, { id: student.id }).ok).toBe(true)
    expect(snapshot(data)).toEqual(before)
    expect(new Set(data.lessons.map((l) => l.id)).size).toBe(data.lessons.length)
    expect(lessonsForDay(agenda.lessonsByDay, spDate(2026, 11, 28)).filter((l) => l.studentId === student.id)).toHaveLength(1)
  })

  it('repetindo o envio de um cadastro novo, o conflito de horário bloqueia a cópia', async () => {
    const { data } = await setup()
    data.saveStudent(NEW)
    const before = snapshot(data)
    expect(data.saveStudent(NEW).ok).toBe(false)
    expect(snapshot(data)).toEqual(before)
  })
})
