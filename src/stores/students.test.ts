import { useFinanceStore } from '@/stores/finance'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey, lessonsForDay } from '@/domain/calendar'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate, toSP } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { useAgendaStore } from './agenda'
import { useDataStore } from './data'

const monthForecast = () => useFinanceStore().overview().forecast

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
    const month = monthForecast()
    data.saveStudent(NEW)
    expect(data.summary).toEqual({ ...before, lessonsToday: before.lessonsToday + 1 })
    expect(monthForecast()).toMatchObject({ lessons: month.lessons + 2, cents: month.cents + 20_000 }) // 21 e 28/12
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

// Maria tem aulas às segundas e quintas, 09:00 (a de hoje, 21/12, já começou).
type Data = ReturnType<typeof useDataStore>
const mine = (data: Data, id: string) => data.lessons.filter((l) => l.studentId === id)
const others = (data: Data, id: string) => data.lessons.filter((l) => l.studentId !== id)
const days = (lessons: readonly Lesson[]) => lessons.map((l) => dayKey(l.start))
const freeze = (data: Data, agenda: ReturnType<typeof useAgendaStore>) =>
  [data.students, data.lessons, data.studentsById, data.activeIndex, data.summary, agenda.studentFilter, agenda.visibleLessons, agenda.lessonsByDay] as const
const expectSame = (now: readonly unknown[], before: readonly unknown[]) => now.forEach((v, i) => expect(v).toBe(before[i]))

/** Dá à Maria aulas com histórico em várias datas futuras (substituindo a lista, como a store exige). */
function protect(data: Data) {
  const set = (day: string, over: Partial<Lesson>) => (l: Lesson): Lesson => (l.studentId === 'maria' && dayKey(l.start) === day ? { ...l, ...over } : l)
  data.allLessons = [
    ...data.lessons.map(set('2027-01-04', { status: 'cancelled' })).map(set('2027-01-07', { hasReport: true, status: 'cancelled' })).map(set('2027-01-14', { status: 'completed' })).map(set('2027-01-11', { status: 'cancelled' })),
    lessonAt('repo', 'maria', spDate(2027, 0, 13, 16, 0), { kind: 'makeup', status: 'cancelled', makeupForId: mine(data, 'maria').find((l) => dayKey(l.start) === '2027-01-11')!.id }),
  ]
  const isProtected = (l: Lesson) => l.id === 'repo' || ['2027-01-04', '2027-01-07', '2027-01-11', '2027-01-14'].includes(dayKey(l.start))
  return mine(data, 'maria').filter(isProtected)
}

describe('pausa', () => {
  it('a prévia lista o que sai e o que fica, sem alterar a store', async () => {
    const { data, agenda } = await setup()
    const kept = protect(data)
    agenda.setFilter('maria')
    const before = freeze(data, agenda)

    const plan = data.previewPause('maria', '2026-12-31', { withdrawRegular: true })
    const again = data.previewPause('maria', '2026-12-31', { withdrawRegular: true })

    expect(plan).toMatchObject({ ok: true, toCreate: [], conflicts: [] })
    const expected = mine(data, 'maria').filter((l) => dayKey(l.start) >= '2026-12-31' && !kept.includes(l))
    expect(plan.toRemove).toEqual(expected)
    // a concluída não entra em "preservadas": já é histórico
    expect(days(plan.preserved).sort()).toEqual(['2027-01-04', '2027-01-07', '2027-01-11', '2027-01-13'])
    expect(again).toEqual(plan)
    expectSame(freeze(data, agenda), before)
    expect(data.studentsById.maria).toMatchObject({ status: 'active', pauses: [] })
  })

  it('remove só as aulas elegíveis da aluna, a partir da data, e atualiza o índice', async () => {
    const { data, agenda } = await setup()
    const kept = protect(data)
    agenda.setFilter('maria')
    const [students, lessons, index] = [data.students, data.lessons, agenda.lessonsByDay]
    const size = lessons.length
    const rest = others(data, 'maria')
    const earlier = mine(data, 'maria').filter((l) => dayKey(l.start) < '2026-12-31')

    const plan = data.pauseStudent('maria', '2026-12-31', { withdrawRegular: true })

    expect(data.studentsById.maria).toMatchObject({ status: 'paused', pauses: [{ from: '2026-12-31' }] })
    expect(mine(data, 'maria')).toEqual([...earlier, ...kept].sort((a, b) => a.start.getTime() - b.start.getTime()))
    for (const l of kept) expect(data.lessons).toContain(l)
    expect(others(data, 'maria')).toEqual(rest)
    expect(data.students).not.toBe(students)
    expect(data.lessons).not.toBe(lessons)
    expect(lessons).toHaveLength(size)
    expect(students.find((s) => s.id === 'maria')!.status).toBe('active')
    expect(agenda.lessonsByDay).not.toBe(index)
    expect(agenda.visibleLessons).toEqual(mine(data, 'maria'))
    for (const l of plan.toRemove) expect(agenda.lessonsByDay.get(dayKey(l.start))).toBeUndefined()
  })

  it('data passada vale a partir de hoje e a aula já iniciada continua', async () => {
    const { data } = await setup()
    const before = data.summary
    const month = monthForecast()
    data.pauseStudent('maria', '2026-01-01', { withdrawRegular: true })
    expect(data.studentsById.maria!.pauses).toEqual([{ from: '2026-12-21' }])
    expect(days(mine(data, 'maria')).filter((d) => d >= '2026-12-21')).toEqual(['2026-12-21'])
    // saem 24, 28 e 31/12, a R$ 80
    // só a preparação de 24/12 já estava disponível (antecedência de 3 dias); as demais ainda não contavam
    expect(data.summary).toEqual({ ...before, pendingTasks: before.pendingTasks - 1 })
    expect(monthForecast()).toMatchObject({ lessons: month.lessons - 3, cents: month.cents - 24_000 })
  })

  it('atualiza as aulas de hoje quando a pausa remove uma aula de hoje', async () => {
    const { data, agenda } = await setup()
    const before = data.summary.lessonsToday
    data.pauseStudent('joana', '2026-12-21', { withdrawRegular: true })
    expect(data.summary.lessonsToday).toBe(before - 1)
    expect(lessonsForDay(agenda.lessonsByDay, NOW).some((l) => l.studentId === 'joana')).toBe(false)
  })

  it('aluno pausado não ganha aulas ao completar o horizonte', async () => {
    const { data } = await setup()
    data.pauseStudent('maria', '2026-12-31', { withdrawRegular: true })
    const lessons = data.lessons
    data.extendHorizon()
    expect(data.lessons).toBe(lessons)
  })
})

describe('reativação', () => {
  /** Maria pausada a partir de 31/12, com aulas protegidas dentro do período. */
  async function paused() {
    const ctx = await setup()
    const kept = protect(ctx.data)
    ctx.data.pauseStudent('maria', '2026-12-31', { withdrawRegular: true })
    return { ...ctx, kept }
  }
  // Segundas e quintas de 01/02 até o fim da janela de 90 dias (21/03).
  const FROM_FEB = ['02-01', '02-04', '02-08', '02-11', '02-15', '02-18', '02-22', '02-25', '03-01', '03-04', '03-08', '03-11', '03-15', '03-18'].map((d) => `2027-${d}`)

  it('a prévia mostra as aulas desde o retorno sem alterar a store', async () => {
    const { data, agenda } = await paused()
    agenda.setFilter('maria')
    const before = freeze(data, agenda)

    const plan = data.previewResume('maria', '2027-02-01')
    const again = data.previewResume('maria', '2027-02-01')

    expect(plan).toMatchObject({ ok: true, toRemove: [], conflicts: [] })
    expect(days(plan.toCreate)).toEqual(FROM_FEB)
    expect(again).toEqual(plan)
    expectSame(freeze(data, agenda), before)
    expect(data.studentsById.maria!.status).toBe('paused')
  })

  it('encerra a pausa na véspera e gera só a partir do retorno', async () => {
    const { data, agenda, kept } = await paused()
    agenda.setFilter('maria')
    const history = mine(data, 'maria')
    const rest = others(data, 'maria')
    const [lessons, index] = [data.lessons, agenda.lessonsByDay]

    data.resumeStudent('maria', '2027-02-01')

    expect(data.studentsById.maria).toMatchObject({ status: 'active', pauses: [{ from: '2026-12-31', to: '2027-01-31' }] })
    expect(days(mine(data, 'maria').filter((l) => !history.includes(l)))).toEqual(FROM_FEB)
    for (const l of [...history, ...kept]) expect(data.lessons).toContain(l)
    expect(others(data, 'maria')).toEqual(rest)
    expect(data.lessons).not.toBe(lessons)
    expect(agenda.lessonsByDay).not.toBe(index)
    expect(agenda.visibleLessons).toEqual(mine(data, 'maria'))
    expect(lessonsForDay(agenda.lessonsByDay, spDate(2027, 1, 1))).toHaveLength(1)
    expect(lessonsForDay(agenda.lessonsByDay, spDate(2027, 0, 18))).toEqual([])
  })

  it('não duplica aulas protegidas quando o retorno cai antes delas', async () => {
    const { data, kept } = await paused()
    data.resumeStudent('maria', '2027-01-04')
    for (const l of kept) expect(mine(data, 'maria').filter((x) => dayKey(x.start) === dayKey(l.start))).toEqual([l])
  })

  it('repetir a reativação e completar o horizonte não duplica nada', async () => {
    const { data } = await paused()
    data.resumeStudent('maria', '2027-02-01')
    const lessons = [...data.lessons]
    const student = data.studentsById.maria

    expect(data.resumeStudent('maria', '2027-02-01')).toMatchObject({ ok: false, blocked: 'already_active', toCreate: [], toRemove: [] })
    data.extendHorizon()

    expect(data.lessons).toEqual(lessons)
    expect(data.studentsById.maria).toEqual(student)
    expect(new Set(lessons.map((l) => l.id)).size).toBe(lessons.length)
  })

  it('conflito é informado na prévia e impede a reativação', async () => {
    const { data, agenda } = await paused()
    // Outro aluno ocupa a segunda 09:00 liberada pela pausa.
    expect(data.saveStudent(draft({ startDate: '2027-01-18', slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 30 }] })).ok).toBe(true)
    const before = freeze(data, agenda)

    const preview = data.previewResume('maria', '2027-02-01')
    const result = data.resumeStudent('maria', '2027-02-01')

    expect(preview.ok).toBe(false)
    expect(preview.conflicts.length).toBeGreaterThan(0)
    expect(result).toEqual(preview)
    expectSame(freeze(data, agenda), before)
    expect(data.studentsById.maria!.status).toBe('paused')
  })

  it('aula cancelada de outro aluno não bloqueia o retorno', async () => {
    const { data } = await paused()
    const { student } = data.saveStudent(draft({ startDate: '2027-01-18', endDate: '2027-03-15', slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 30 }] }))
    data.allLessons = data.lessons.map((l) => (l.studentId === student.id ? { ...l, status: 'cancelled' } : l))
    expect(data.resumeStudent('maria', '2027-02-01').ok).toBe(true)
  })

  it('o aluno já pausado dos exemplos volta hoje, sem recriar o período pausado', async () => {
    const { data, agenda } = await setup()
    const history = mine(data, 'rafael')
    const before = data.summary
    agenda.setFilter('rafael')

    const month = monthForecast()
    data.resumeStudent('rafael', '2026-12-21')

    expect(data.studentsById.rafael!.pauses).toEqual([{ from: '2026-12-01', to: '2026-12-20' }])
    const created = mine(data, 'rafael').filter((l) => !history.includes(l))
    expect(days(created).slice(0, 3)).toEqual(['2026-12-23', '2026-12-25', '2026-12-30'])
    expect(days(created).every((d) => d >= '2026-12-21')).toBe(true)
    expect(agenda.visibleLessons).toEqual(mine(data, 'rafael'))
    expect(data.summary).toEqual(before)
    expect(monthForecast()).toMatchObject({ lessons: month.lessons + 3, cents: month.cents + 21_000 })
  })
})
