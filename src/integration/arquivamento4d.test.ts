// 4D: arquivamento, consulta e restauração de alunos. Domínio e store, sem DOM.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey } from '@/domain/calendar'
import { listStudents } from '@/domain/studentList'
import { useDataStore } from '@/stores/data'
import { draft, lessonAt, NOW } from '@/test/helpers'
import { spDate } from '@/domain/time'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

// Segunda (21/12) às 14:00 está livre nos mocks; hoje são 10:00.
async function setup() {
  const data = useDataStore()
  await data.load()
  const saved = data.saveStudent(draft())
  return { data, id: saved.student.id }
}
type Data = ReturnType<typeof useDataStore>
const mine = (data: Data, id: string) => data.allLessons.filter((l) => l.studentId === id)
const future = (data: Data, id: string) => data.lessons.filter((l) => l.studentId === id && l.status === 'scheduled' && l.start.getTime() > NOW.getTime())
const snapshot = (data: Data) => [data.students, data.allLessons, data.allTasks, data.allNotifications] as const
const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length)
const archive = (data: Data, id: string) => data.archiveStudent(id, { withdrawRegular: true })

describe('arquivar', () => {
  it('sem a opção, aulas regulares futuras bloqueiam e nada muda', async () => {
    const { data, id } = await setup()
    const before = snapshot(data)
    const result = data.archiveStudent(id)
    expect(result).toMatchObject({ ok: false, error: 'lessons_pending' })
    expect(result.regular.length).toBeGreaterThan(0)
    expect(result.blocking).toHaveLength(0)
    expect(snapshot(data)).toEqual(before)
  })

  it('com a opção, retira pela remoção de agenda, preservando ids, preços e histórico', async () => {
    const { data, id } = await setup()
    const lessons = mine(data, id)
    const tasks = data.allTasks.length
    const notifications = data.allNotifications
    const result = archive(data, id)
    expect(result.ok).toBe(true)
    const student = data.studentsById[id]!
    expect(student).toMatchObject({ status: 'active', archive: { previousStatus: 'active' } })
    expect(dayKey(student.archive!.archivedAt)).toBe('2026-12-21')
    expect(mine(data, id).map((l) => [l.id, l.priceCents, l.status])).toEqual(lessons.map((l) => [l.id, l.priceCents, l.status]))
    expect(mine(data, id).every((l) => l.agendaRemoval)).toBe(true)
    expect(data.allTasks).toHaveLength(tasks)
    expect(data.allNotifications).toBe(notifications)
    data.extendHorizon()
    expect(future(data, id)).toHaveLength(0)
  })

  it('preserva aulas e tarefas passadas de um aluno dos exemplos', async () => {
    const { data } = await setup()
    const past = mine(data, 'maria').filter((l) => l.start.getTime() < NOW.getTime())
    const links = data.studentsById.maria!.schedule
    expect(archive(data, 'maria').ok).toBe(true)
    for (const l of past) expect(data.lessons).toContain(l)
    expect(data.studentsById.maria!.schedule).toBe(links)
  })

  it('aluno pausado guarda a situação anterior', async () => {
    const { data, id } = await setup()
    expect(data.pauseStudent(id, '2026-12-21', { withdrawRegular: true }).ok).toBe(true)
    expect(data.archiveStudent(id).ok).toBe(true)
    expect(data.studentsById[id]!.archive!.previousStatus).toBe('paused')
  })

  it.each(['one_off', 'altered', 'report', 'makeup'])('%s bloqueia mesmo com a opção', async (reason) => {
    const { data, id } = await setup()
    const next = future(data, id)[1]!
    if (reason === 'one_off') expect(data.createOneOff({ studentId: id, date: '2026-12-22', time: '11:00', durationMinutes: 60 }).ok).toBe(true)
    if (reason === 'altered') expect(data.changeLesson(next.id, { date: dayKey(next.start), time: '16:00', durationMinutes: 30 }).ok).toBe(true)
    if (reason === 'report') data.allLessons = data.allLessons.map((l) => (l.id === next.id ? { ...l, hasReport: true } : l))
    if (reason === 'makeup') data.allLessons = [...data.allLessons, lessonAt('repo', id, spDate(2026, 11, 22, 11, 0), { kind: 'makeup', makeupForId: 'x', priceCents: 0 })]
    const before = snapshot(data)
    const result = archive(data, id)
    expect(result).toMatchObject({ ok: false, error: 'lessons_pending' })
    expect(result.blocking.map((b) => b.reason)).toEqual([reason])
    expect(snapshot(data)).toEqual(before)
  })

  it('arquivar de novo é recusado', async () => {
    const { data, id } = await setup()
    archive(data, id)
    expect(archive(data, id)).toMatchObject({ ok: false, error: 'already_archived' })
  })
})

describe('arquivado', () => {
  it('não recebe agendamento, avulsa, pausa, reativação, edição nem desfazer remoção', async () => {
    const { data, id } = await setup()
    const lesson = future(data, id)[0]!
    archive(data, id)
    const before = snapshot(data)
    expect(data.createOneOff({ studentId: id, date: '2026-12-22', time: '11:00', durationMinutes: 60 })).toMatchObject({ ok: false, error: 'archived' })
    expect(data.saveStudent(draft(), { id })).toMatchObject({ ok: false, blocked: 'archived' })
    expect(data.pauseStudent(id, '2026-12-22').blocked).toBe('archived')
    expect(data.resumeStudent(id, '2026-12-22').blocked).toBe('archived')
    expect(data.restoreLessonToAgenda(lesson.id)).toMatchObject({ ok: false, error: 'archived' })
    expect(snapshot(data)).toEqual(before)
  })

  it('não reserva horários para outros alunos', async () => {
    const { data, id } = await setup()
    archive(data, id)
    expect(data.saveStudent(draft({ name: 'Outro' })).ok).toBe(true)
  })

  it('sai das listas padrão e é encontrado na busca de arquivados', async () => {
    const { data, id } = await setup()
    archive(data, id)
    const list = (status: 'all' | 'active' | 'archived', query = '') => listStudents(data.students, { status, query, order: 'asc' }).map((s) => s.id)
    expect(list('all')).not.toContain(id)
    expect(list('active')).not.toContain(id)
    expect(list('archived', 'teste')).toEqual([id])
  })
})

describe('restaurar', () => {
  const operational = (data: Data, id: string) => mine(data, id).filter((l) => !l.agendaRemoval)
  const slotsUnique = (data: Data, id: string) => unique(operational(data, id).map((l) => `${l.start.getTime()}`))

  it('devolve as mesmas aulas e tarefas, sem duplicar', async () => {
    const { data } = await setup()
    const lessons = mine(data, 'maria')
    const tasks = data.allTasks
    const notifications = data.allNotifications
    expect(archive(data, 'maria').ok).toBe(true)
    expect(data.restoreStudent('maria', '2026-12-21').ok).toBe(true)
    expect(data.studentsById.maria).toMatchObject({ status: 'active', archivedPeriods: [] })
    expect(data.studentsById.maria!.archive).toBeUndefined()
    expect(mine(data, 'maria')).toEqual(lessons)
    expect(data.allTasks).toEqual(tasks)
    expect(data.allNotifications).toBe(notifications)
    expect(data.restoreStudent('maria', '2026-12-21').blocked).toBe('not_archived')
    data.extendHorizon()
    expect(mine(data, 'maria')).toEqual(lessons)
  })

  it('a partir do retorno, inclusive; o período arquivado continua removido', async () => {
    const { data, id } = await setup()
    const lessons = mine(data, id)
    archive(data, id)
    expect(data.restoreStudent(id, '2027-01-11').ok).toBe(true)
    expect(mine(data, id).map((l) => l.id)).toEqual(lessons.map((l) => l.id))
    for (const l of mine(data, id)) expect(!!l.agendaRemoval).toBe(dayKey(l.start) < '2027-01-11')
    expect(operational(data, id)[0]).toEqual(lessons.find((l) => dayKey(l.start) === '2027-01-11'))
    data.extendHorizon()
    expect(operational(data, id).every((l) => dayKey(l.start) >= '2027-01-11')).toBe(true)
    slotsUnique(data, id)
  })

  it('remoção manual anterior continua removida', async () => {
    const { data, id } = await setup()
    const manual = future(data, id)[2]!
    expect(data.removeLessonFromAgenda(manual.id).ok).toBe(true)
    const removed = mine(data, id).find((l) => l.id === manual.id)
    archive(data, id)
    expect(data.restoreStudent(id, '2026-12-21').ok).toBe(true)
    expect(mine(data, id).find((l) => l.id === manual.id)).toBe(removed)
    expect(operational(data, id).some((l) => l.start.getTime() === manual.start.getTime())).toBe(false)
  })

  it('aula cujo horário passou durante o arquivamento não volta', async () => {
    const { data, id } = await setup()
    archive(data, id)
    vi.setSystemTime(new Date(spDate(2026, 11, 21, 15, 0).getTime()))
    expect(data.restoreStudent(id, '2026-12-21').ok).toBe(true)
    expect(mine(data, id).find((l) => dayKey(l.start) === '2026-12-21')!.agendaRemoval?.byArchive).toBe(true)
    expect(operational(data, id).every((l) => dayKey(l.start) > '2026-12-21')).toBe(true)
  })

  it('recorrência completa as ocorrências ausentes, sem retroativas', async () => {
    const { data, id } = await setup()
    archive(data, id)
    const removed = mine(data, id)
    vi.setSystemTime(new Date(spDate(2027, 5, 7, 10, 0).getTime()))
    expect(data.restoreStudent(id, '2027-06-21').ok).toBe(true)
    const added = mine(data, id).filter((l) => !removed.some((r) => r.id === l.id))
    expect(added.length).toBeGreaterThan(0)
    expect(added.every((l) => dayKey(l.start) >= '2027-06-21')).toBe(true)
    unique(mine(data, id).map((l) => l.id))
  })

  it('aula que voltaria em conflito bloqueia tudo, com data e horário', async () => {
    const { data, id } = await setup()
    archive(data, id)
    expect(data.createOneOff({ studentId: 'joana', date: '2027-01-11', time: '14:00', durationMinutes: 60 }).ok).toBe(true)
    const before = snapshot(data)
    const plan = data.restoreStudent(id, '2026-12-21')
    expect(plan.ok).toBe(false)
    expect(plan.conflicts.map((c) => [dayKey(c.candidate.start), c.other.studentId])).toEqual([['2027-01-11', 'joana']])
    expect(snapshot(data)).toEqual(before)
    // Depois da data ocupada, a restauração é possível.
    expect(data.restoreStudent(id, '2027-01-12').ok).toBe(true)
    slotsUnique(data, id)
  })

  it('antes da data de retorno não aceita aula avulsa', async () => {
    const { data, id } = await setup()
    archive(data, id)
    data.restoreStudent(id, '2027-01-11')
    expect(data.createOneOff({ studentId: id, date: '2026-12-22', time: '11:00', durationMinutes: 60 })).toMatchObject({ ok: false, error: 'archived' })
    expect(data.createOneOff({ studentId: id, date: '2027-01-12', time: '11:00', durationMinutes: 60 }).ok).toBe(true)
  })

  it('aluno pausado continua pausado', async () => {
    const { data, id } = await setup()
    data.pauseStudent(id, '2026-12-21', { withdrawRegular: true })
    data.archiveStudent(id)
    const pauses = data.studentsById[id]!.pauses
    expect(data.restoreStudent(id, '2027-01-11').ok).toBe(true)
    expect(data.studentsById[id]).toMatchObject({ status: 'paused', pauses })
    expect(future(data, id)).toHaveLength(0)
  })

  it('pausa programada: volta pausado sem recuperar nem gerar aulas', async () => {
    const { data, id } = await setup()
    data.pauseStudent(id, '2027-02-01', { withdrawRegular: true })
    archive(data, id)
    const lessons = mine(data, id)
    expect(data.restoreStudent(id, '2026-12-21').ok).toBe(true)
    expect(data.studentsById[id]!.status).toBe('paused')
    expect(mine(data, id)).toEqual(lessons)
    expect(future(data, id)).toHaveLength(0)
  })

  it('conflito bloqueia e informa data e horário', async () => {
    const { data, id } = await setup()
    archive(data, id)
    vi.setSystemTime(new Date(spDate(2027, 5, 7, 10, 0).getTime()))
    data.refreshNow()
    expect(data.saveStudent(draft({ name: 'Outro', startDate: '2027-06-07' })).ok).toBe(true)
    const before = snapshot(data)
    const plan = data.restoreStudent(id, '2027-06-07')
    expect(plan.ok).toBe(false)
    expect(plan.conflicts.length).toBeGreaterThan(0)
    expect(dayKey(plan.conflicts[0]!.candidate.start) >= '2027-06-07').toBe(true)
    expect(snapshot(data)).toEqual(before)
  })
})
