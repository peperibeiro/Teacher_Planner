// Registro de resultado: store e interface. Sem DOM: a tela é testada por SSR e o fluxo pelo composable.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { lessonsForDay } from '@/domain/calendar'
import { lessonStats } from '@/domain/studentStats'
import { spDate } from '@/domain/time'
import type { Lesson } from '@/domain/types'
import { useStudentCalendar } from '@/features/students/useStudentCalendar'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import LessonOutcomeActions from './LessonOutcomeActions.vue'
import { useLessonOutcome } from './useLessonOutcome'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

// Relógio em 21/12/2026, 10:00. 07:00 já terminou; 11:00 é futura; 09:45 está em andamento.
const past = lessonAt('past', 'maria', spDate(2026, 11, 21, 7, 0), { priceCents: 1234 })
const running = lessonAt('running', 'maria', spDate(2026, 11, 21, 9, 45))
const future = lessonAt('future', 'maria', spDate(2026, 11, 21, 11, 0))

async function setup(...extra: Lesson[]) {
  const data = useDataStore()
  await data.load()
  data.allLessons = [...data.lessons, ...(extra.length ? extra : [past, running, future])]
  return data
}
const flow = (id: string) => {
  const data = useDataStore()
  return effectScope().run(() => useLessonOutcome(() => data.lessons.find((l) => l.id === id)!))!
}
const render = async (lesson: Lesson) =>
  (await renderToString(createSSRApp({ render: () => h(LessonOutcomeActions, { lesson }) }).use(pinia))).replace(/<!--.*?-->/g, '')

describe('store', () => {
  it.each(['completed', 'student_absence', 'teacher_absence'] as const)('registra %s preservando o restante', async (outcome) => {
    const data = await setup()
    const before = data.lessons
    const schedules = data.students
    const tasks = data.allTasks
    const count = lessonStats(before)
    expect(data.setLessonOutcome('past', outcome)).toBe(true)
    expect(data.lessons).not.toBe(before)
    expect(data.lessons).toHaveLength(before.length)
    expect(data.lessons.find((l) => l.id === 'past')).toEqual({ ...past, status: outcome })
    expect(data.lessons.filter((l, i) => l !== before[i])).toHaveLength(1)
    expect(data.students).toBe(schedules)
    // Só a aula concluída passa a ter avaliação pendente; as outras tarefas não mudam.
    if (outcome === 'completed') expect(data.allTasks).toEqual([...tasks, expect.objectContaining({ id: 'review_lesson:past', status: 'pending' })])
    else expect(data.allTasks).toBe(tasks)
    expect(lessonStats(data.lessons).scheduled).toBe(count.scheduled - 1)
    expect(lessonsForDay(data.activeIndex, past.start).find((l) => l.id === 'past')?.status).toBe(outcome)
    const own = effectScope().run(() => useStudentCalendar(() => data.lessons.filter((l) => l.studentId === 'maria')))!
    expect(lessonsForDay(own.lessonsByDay.value, past.start).find((l) => l.id === 'past')?.status).toBe(outcome)
  })

  it('bloqueia futura, em andamento e cancelada', async () => {
    const data = await setup(running, future, { ...past, status: 'cancelled' })
    const before = data.lessons
    for (const id of ['running', 'future', 'past']) expect(data.setLessonOutcome(id, 'completed')).toBe(false)
    expect(data.lessons).toBe(before)
  })

  it('não conclui sozinha quando o horário passa', async () => {
    const data = await setup()
    vi.setSystemTime(new Date(spDate(2026, 11, 21, 12, 0).getTime()))
    data.refreshNow()
    expect(data.lessons.find((l) => l.id === 'future')?.status).toBe('scheduled')
  })
})

describe('fluxo da interface', () => {
  it('primeiro registro salva direto e mostra o aviso', async () => {
    const data = await setup()
    const f = flow('past')
    f.choose('student_absence')
    expect(f.pending.value).toBeNull()
    expect(f.feedback.value).toBe('Resultado salvo: Falta do aluno.')
    expect(data.lessons.find((l) => l.id === 'past')?.status).toBe('student_absence')
  })

  it.each([
    ['completed', 'student_absence'],
    ['student_absence', 'completed'],
    ['teacher_absence', 'completed'],
  ] as const)('corrigir %s para %s exige confirmação', async (from, to) => {
    const data = await setup({ ...past, status: from })
    const status = () => data.lessons.find((l) => l.id === 'past')?.status
    const f = flow('past')
    f.choose(to)
    expect([f.pending.value, status()]).toEqual([to, from])
    f.cancel()
    expect([f.pending.value, status()]).toEqual([null, from])
    f.choose(to)
    f.confirm()
    expect(status()).toBe(to)
  })
})

describe('tela', () => {
  const LABELS = ['Marcar como concluída', 'Registrar falta do aluno', 'Registrar falta da professora']

  it('aula terminada e agendada mostra as três ações', async () => {
    await setup()
    const html = await render(past)
    for (const label of LABELS) expect(html).toContain(label)
  })

  it('futura ou em andamento só explica quando libera', async () => {
    await setup()
    for (const lesson of [running, future]) {
      const html = await render(lesson)
      expect(html).toContain('após o término')
      expect(html).not.toContain('<button')
    }
  })

  it('com resultado oferece apenas corrigir; cancelada não oferece nada', async () => {
    await setup()
    const done = await render({ ...past, status: 'completed' })
    expect(done).toContain('Corrigir resultado')
    for (const label of LABELS) expect(done).not.toContain(label)
    expect(await render({ ...past, status: 'cancelled' })).not.toContain('<button')
  })
})
