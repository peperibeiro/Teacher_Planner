// Etapa 4C: aula avulsa (regra, store, ações existentes e formulário, sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { addDaysKey, weekdayOfKey } from '@/domain/dateKey'
import type { OneOffInput } from '@/domain/oneOffLesson'
import { spDate } from '@/domain/time'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { draft, NOW } from '@/test/helpers'
import { useOneOffLesson } from './useOneOffLesson'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

// NOW = segunda, 21/12/2026, 10:00. Maria: segunda e quinta às 09:00 (60 min). 22/12 (terça) às 11:00 está livre.
const free: OneOffInput = { studentId: 'maria', date: '2026-12-22', time: '11:00', durationMinutes: 60 }

async function setup() {
  const data = useDataStore()
  await data.load()
  return data
}
const snapshot = () => {
  const d = useDataStore()
  return JSON.stringify([d.allLessons, d.allTasks, d.allNotifications, d.students])
}
function create(input: OneOffInput = free) {
  const result = useDataStore().createOneOff(input)
  if (!result.ok) throw new Error(result.error)
  return result.lesson
}
/** Prévia e confirmação recusam pelo mesmo motivo, sem mudar nada. */
function refused(input: OneOffInput, error: string) {
  const before = snapshot()
  expect(useDataStore().previewOneOff(input)).toMatchObject({ ok: false, error })
  expect(useDataStore().createOneOff(input)).toMatchObject({ ok: false, error })
  expect(snapshot()).toBe(before)
}
const get = (id: string) => useDataStore().allLessons.find((l) => l.id === id)!
/** Primeira data com o dia da semana pedido a partir de `from`. */
const nextWeekday = (from: string, weekday: number) => {
  let key = from
  while (weekdayOfKey(key) !== weekday) key = addDaysKey(key, 1)
  return key
}

describe('cadastro', () => {
  it('cria uma aula normal agendada, sem regra, origem ou tarefas, visível na agenda', async () => {
    const data = await setup()
    const before = { total: data.allLessons.length, tasks: JSON.stringify(data.allTasks), students: JSON.stringify(data.students) }
    const lesson = create()
    expect(lesson).toEqual({ id: lesson.id, studentId: 'maria', start: spDate(2026, 11, 22, 11, 0), durationMinutes: 60, kind: 'normal', status: 'scheduled', priceCents: 8000 })
    expect(data.allLessons).toHaveLength(before.total + 1)
    expect(JSON.stringify(data.allTasks)).toBe(before.tasks)
    expect(JSON.stringify(data.students)).toBe(before.students)
    expect(useAgendaStore().lessonsByDay.get('2026-12-22')!.map((l) => l.id)).toContain(lesson.id)
  })

  it('usa o valor vigente na data e o mantém quando o valor do aluno muda', async () => {
    const data = await setup()
    const saved = data.saveStudent(draft(), { })
    const id = saved.student.id
    data.students = data.students.map((s) => (s.id === id ? { ...s, priceHistory: [{ from: '2026-12-01', priceCents: 8000 }, { from: '2027-01-01', priceCents: 9900 }] } : s))
    const now = create({ ...free, studentId: id })
    const later = create({ ...free, studentId: id, date: '2027-01-05' })
    expect([now.priceCents, later.priceCents]).toEqual([8000, 9900])
    const result = data.saveStudent(draft({ priceCents: 15000 }), { id })
    expect(result.ok).toBe(true)
    expect([get(now.id).priceCents, get(later.id).priceCents]).toEqual([8000, 9900])
  })

  it('recusa passado, o instante atual e campos inválidos', async () => {
    await setup()
    refused({ ...free, date: '2026-12-20' }, 'past')
    refused({ ...free, date: '2026-12-21', time: '10:00' }, 'past')
    refused({ ...free, studentId: '' }, 'student_required')
    refused({ ...free, date: '' }, 'invalid_date')
    refused({ ...free, time: '25:00' }, 'invalid_time')
    for (const durationMinutes of [0, 20, 135, 480]) refused({ ...free, durationMinutes }, 'invalid_duration')
  })

  it('usa a hora de São Paulo do momento da confirmação', async () => {
    const data = await setup()
    expect(data.previewOneOff(free).ok).toBe(true)
    vi.setSystemTime(new Date(spDate(2026, 11, 22, 11, 0).getTime()))
    expect(data.createOneOff(free)).toMatchObject({ ok: false, error: 'past' })
  })

  it('recusa aluno pausado e período de pausa, inclusive pela meia-noite', async () => {
    const data = await setup()
    refused({ ...free, studentId: 'rafael' }, 'inactive')
    data.students = data.students.map((s) => (s.id === 'maria' ? { ...s, pauses: [{ from: '2026-12-23', to: '2026-12-30' }] } : s))
    refused({ ...free, date: '2026-12-23' }, 'paused')
    refused({ ...free, time: '23:30' }, 'paused')
  })
})

describe('conflitos', () => {
  it('recusa sobreposição com aula existente e permite aulas consecutivas', async () => {
    await setup()
    create()
    refused(free, 'conflict')
    refused({ ...free, studentId: 'joana', time: '11:30' }, 'conflict')
    refused({ ...free, time: '10:30' }, 'conflict')
    create({ ...free, studentId: 'joana', time: '12:00' })
    create({ ...free, time: '10:00' })
  })

  it('considera a virada da meia-noite nos dois sentidos', async () => {
    await setup()
    create({ ...free, time: '23:00', durationMinutes: 120 })
    refused({ ...free, studentId: 'joana', date: '2026-12-23', time: '00:30' }, 'conflict')
    create({ ...free, studentId: 'joana', date: '2026-12-23', time: '01:00' })
  })

  it('recusa ocorrências da programação ainda não geradas, além de 90 dias, sem gerar nada', async () => {
    const data = await setup()
    const monday = nextWeekday('2027-06-01', 1)
    const total = data.allLessons.length
    expect(data.allLessons.some((l) => l.start.getTime() > spDate(2027, 5, 1, 0, 0).getTime())).toBe(false)
    refused({ ...free, date: monday, time: '09:30' }, 'conflict') // própria programação
    refused({ ...free, studentId: 'pedro', date: monday, time: '08:30' }, 'conflict') // de outro aluno
    expect(data.allLessons).toHaveLength(total)
    create({ ...free, date: monday, time: '10:00' }) // consecutiva à ocorrência futura
    expect(data.allLessons).toHaveLength(total + 1)
  })

  it('aula cancelada libera o horário', async () => {
    const data = await setup()
    const lesson = create()
    data.cancelLesson(lesson.id, { reason: 'Viagem', by: 'student' })
    create({ ...free, studentId: 'joana' })
  })
})

describe('ações existentes', () => {
  it('editar não cria origem nem regra, mantém o valor e não altera a recorrência', async () => {
    const data = await setup()
    const lesson = create()
    const recurring = () => JSON.stringify(data.allLessons.filter((l) => l.ruleId !== undefined))
    const before = { recurring: recurring(), students: JSON.stringify(data.students) }
    expect(data.changeLesson(lesson.id, { date: '2026-12-23', time: '15:00', durationMinutes: 90 }).ok).toBe(true)
    const changed = get(lesson.id)
    expect(changed).toEqual({ ...lesson, movedFrom: lesson.start, start: spDate(2026, 11, 23, 15, 0), durationMinutes: 90 })
    expect('origin' in changed || 'ruleId' in changed).toBe(false)
    expect(recurring()).toBe(before.recurring)
    expect(JSON.stringify(data.students)).toBe(before.students)
  })

  it('não é recriada nem alterada quando a programação do aluno muda', async () => {
    const data = await setup()
    const id = data.saveStudent(draft()).student.id
    const lesson = create({ ...free, studentId: id })
    expect(data.saveStudent(draft({ slots: [{ weekday: 3, startTime: '16:00', durationMinutes: 30 }] }), { id }).ok).toBe(true)
    expect(data.allLessons.filter((l) => l.id === lesson.id)).toEqual([lesson])
  })

  it('cancela, ganha reposição gratuita e a original continua sem origem', async () => {
    const data = await setup()
    const lesson = create()
    expect(data.cancelLesson(lesson.id, { reason: 'Viagem', by: 'student' }).ok).toBe(true)
    const makeup = data.scheduleMakeup(lesson.id, { date: '2026-12-23', time: '12:00', durationMinutes: 60 })
    expect(makeup).toMatchObject({ ok: true, makeup: { kind: 'makeup', priceCents: 0, makeupForId: lesson.id } })
    expect(get(lesson.id)).toMatchObject({ status: 'cancelled', resolution: 'makeup_scheduled', priceCents: 8000 })
  })

  it('remove e desfaz; com o horário ocupado depois, continua removida', async () => {
    const data = await setup()
    const lesson = create()
    expect(data.removeLessonFromAgenda(lesson.id).ok).toBe(true)
    expect(data.lessons.some((l) => l.id === lesson.id)).toBe(false)
    expect(data.restoreLessonToAgenda(lesson.id).ok).toBe(true)
    expect(get(lesson.id)).toEqual(lesson)
    data.removeLessonFromAgenda(lesson.id)
    const other = create()
    expect(other.id).not.toBe(lesson.id)
    expect(data.restoreLessonToAgenda(lesson.id)).toMatchObject({ ok: false, error: 'conflict' })
  })

  it('registra conclusão e falta, com correção', async () => {
    const data = await setup()
    const lesson = create()
    vi.setSystemTime(new Date(spDate(2026, 11, 22, 13, 0).getTime()))
    expect(data.setLessonOutcome(lesson.id, 'completed')).toBe(true)
    expect(data.setLessonOutcome(lesson.id, 'student_absence')).toBe(true)
    expect(get(lesson.id).status).toBe('student_absence')
  })
})

describe('formulário', () => {
  it('pré-preenche aluno e data futura, não sugere data passada e não envia duas vezes', async () => {
    const data = await setup()
    const form = effectScope().run(() => useOneOffLesson())!
    form.start({ studentId: 'maria', date: spDate(2026, 11, 10, 0, 0) })
    expect(form.form).toMatchObject({ studentId: 'maria', date: '' })
    form.start({ studentId: 'maria', date: spDate(2026, 11, 22, 0, 0) })
    expect(form.form.date).toBe('2026-12-22')
    form.form.time = '11:00'
    const total = data.allLessons.length
    expect(form.submit()).toEqual(spDate(2026, 11, 22, 11, 0))
    expect(form.submit()).toBeUndefined()
    expect(data.allLessons).toHaveLength(total + 1)
  })
})
