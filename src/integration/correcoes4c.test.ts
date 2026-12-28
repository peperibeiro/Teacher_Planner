// 4C.1: preço da aula avulsa no formulário e conflito da programação semanal com avulsa (sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { dayKey } from '@/domain/calendar'
import { describeConflict } from '@/domain/conflicts'
import { addDaysKey } from '@/domain/dateKey'
import { spDate } from '@/domain/time'
import { useOneOffLesson } from '@/features/calendar/useOneOffLesson'
import StudentPreview from '@/features/students/StudentPreview.vue'
import { useDataStore } from '@/stores/data'
import { draft, NOW } from '@/test/helpers'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

// NOW = segunda, 21/12/2026. O aluno de teste começa só com segunda às 14:00; 22/12 é terça.
const TUESDAY = { weekday: 2, startTime: '11:00', durationMinutes: 60 }
const MONDAY = { weekday: 1, startTime: '14:00', durationMinutes: 30 }

async function setup() {
  const data = useDataStore()
  await data.load()
  const id = data.saveStudent(draft()).student.id
  return { data, id }
}
function oneOff(studentId: string, date = '2026-12-22', time = '11:00', durationMinutes = 60) {
  const result = useDataStore().createOneOff({ studentId, date, time, durationMinutes })
  if (!result.ok) throw new Error(result.error)
  return result.lesson
}
const snapshot = () => {
  const d = useDataStore()
  return JSON.stringify([d.allLessons, d.allTasks, d.students])
}
/** Prévia e confirmação recusam, apontando a avulsa, e nada muda. */
function refused(id: string, slot: typeof TUESDAY, lessonId: string) {
  const data = useDataStore()
  const before = snapshot()
  const wanted = draft({ slots: [MONDAY, slot] })
  for (const plan of [data.previewStudent(wanted, { id }), data.saveStudent(wanted, { id })]) {
    expect(plan.ok).toBe(false)
    expect(plan.conflicts.map((c) => c.other.id)).toContain(lessonId)
  }
  expect(snapshot()).toBe(before)
  return data.previewStudent(wanted, { id })
}

describe('preço no formulário', () => {
  it('mostra o valor vigente na data, atualiza com data e aluno e fica congelado', async () => {
    const { data, id } = await setup()
    data.students = data.students.map((s) => (s.id === id ? { ...s, priceHistory: [{ from: '2026-12-01', priceCents: 8000 }, { from: '2027-01-01', priceCents: 9900 }] } : s))
    const form = effectScope().run(() => useOneOffLesson())!
    form.start({ studentId: id })
    const price = () => form.price.value.replace(/\s/g, ' ')
    expect(price()).toBe('')
    form.form.date = '2026-12-22'
    expect(price()).toBe('R$ 80,00')
    form.form.date = '2027-01-05'
    expect(price()).toBe('R$ 99,00')
    form.form.studentId = 'pedro'
    expect(price()).toBe('R$ 50,00')
    form.form.studentId = id
    form.form.time = '11:00'
    form.submit()
    const made = data.allLessons.find((l) => l.studentId === id && dayKey(l.start) === '2027-01-05' && !l.ruleId)!
    expect(made.priceCents).toBe(9900)
    expect(data.saveStudent(draft({ priceCents: 15000 }), { id }).ok).toBe(true)
    expect(data.allLessons.find((l) => l.id === made.id)!.priceCents).toBe(9900)
  })
})

describe('programação semanal x aula avulsa', () => {
  it('mesmo início: recusa e identifica data e horário na tela', async () => {
    const { data, id } = await setup()
    const lesson = oneOff(id)
    const plan = refused(id, TUESDAY, lesson.id)
    const text = describeConflict(plan.conflicts[0]!, () => 'Aluno Teste')
    expect(text).toMatchObject({ oneOffDate: expect.stringContaining('22 de dez'), other: { range: '11:00–12:00' } })
    const html = await renderToString(createSSRApp({ render: () => h(StudentPreview, { plan, studentsById: data.studentsById, today: dayKey(NOW) }) }))
    const plain = html.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ')
    expect(plain).toMatch(/a aula avulsa de Aluno Teste em terça, 22 de dez, 11:00–12:00/)
  })

  it('sobreposição pela duração e pela meia-noite é recusada', async () => {
    const { id } = await setup()
    const lesson = oneOff(id, '2026-12-22', '23:00', 120)
    refused(id, { weekday: 3, startTime: '00:30', durationMinutes: 30 }, lesson.id)
    refused(id, { weekday: 2, startTime: '22:30', durationMinutes: 60 }, lesson.id)
  })

  it('aulas consecutivas são permitidas e a avulsa não muda', async () => {
    const { data, id } = await setup()
    const lesson = oneOff(id)
    const slots = [MONDAY, { ...TUESDAY, startTime: '10:00' }, { ...TUESDAY, startTime: '12:00' }]
    expect(data.saveStudent(draft({ slots }), { id }).ok).toBe(true)
    expect(data.allLessons.filter((l) => l.id === lesson.id)).toEqual([lesson])
  })

  it('além de 90 dias, inclusive na borda da janela pela meia-noite', async () => {
    const { data, id } = await setup()
    const nextOn = (from: string, weekday: number) => {
      let key = from
      while (new Date(`${key}T12:00:00Z`).getUTCDay() !== weekday) key = addDaysKey(key, 1)
      return key
    }
    const far = oneOff(id, nextOn('2027-06-01', 2))
    refused(id, TUESDAY, far.id)
    // 90º dia: 21/03/2027 (domingo), às 23:30, até 00:30 de segunda.
    const edge = oneOff(id, addDaysKey(dayKey(NOW), 90), '23:30')
    expect(edge.start).toEqual(spDate(2027, 2, 21, 23, 30))
    refused(id, { weekday: 1, startTime: '00:00', durationMinutes: 30 }, edge.id)
    expect(data.allLessons.some((l) => l.id === far.id)).toBe(true)
  })

  it('avulsa cancelada continua protegendo o instante, sem conflito', async () => {
    const { data, id } = await setup()
    const lesson = oneOff(id)
    data.cancelLesson(lesson.id, { reason: 'Viagem', by: 'student' })
    expect(data.saveStudent(draft({ slots: [MONDAY, TUESDAY] }), { id }).ok).toBe(true)
    expect(data.allLessons.filter((l) => l.studentId === id && l.start.getTime() === lesson.start.getTime())).toHaveLength(1)
  })
})
