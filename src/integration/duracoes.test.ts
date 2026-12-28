// 4E: durações de 15 a 120 min em todos os fluxos, preservando registros históricos.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey } from '@/domain/calendar'
import { DURATIONS, isValidDuration, refusedDurations } from '@/domain/schedule'
import { emptyForm, formFromStudent, validateForm } from '@/domain/studentForm'
import { planSaveStudent, applyStudentPlan } from '@/domain/studentPlan'
import { spDate } from '@/domain/time'
import { durationChoices } from '@/features/calendar/useLessonChange'
import { useDataStore } from '@/stores/data'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

const slot = (durationMinutes: number, over = {}) => ({ weekday: 1, startTime: '14:00', durationMinutes, ...over })

/** Aluno com uma recorrência histórica de 180 min, como existia antes da 4E. */
function legacy() {
  const ctx = ctxOf([], [])
  const plan = planSaveStudent(ctx, draft({ slots: [slot(60)] }))
  const made = applyStudentPlan(ctx.students, ctx.lessons, plan)
  const student = { ...made.students[0]!, schedule: { ...made.students[0]!.schedule, slots: made.students[0]!.schedule.slots.map((s) => ({ ...s, durationMinutes: 180 })) } }
  return ctxOf([student], made.lessons.map((l) => ({ ...l, durationMinutes: 180 })))
}

describe('novas durações', () => {
  it.each(DURATIONS)('%i min é aceita na recorrência, na criação avulsa, na alteração e na reposição', async (minutes) => {
    expect(planSaveStudent(ctxOf([], []), draft({ slots: [slot(minutes)] })).ok).toBe(true)
    const data = useDataStore()
    const loading = data.load()
    await vi.advanceTimersByTimeAsync(0)
    await loading
    const free = { date: '2027-05-09', time: '06:00' } // domingo sem aulas
    expect(data.previewOneOff({ studentId: 'maria', ...free, durationMinutes: minutes }).ok).toBe(true)
    const lesson = data.lessons.find((l) => l.studentId === 'maria' && l.start > NOW)!
    expect(data.previewLessonChange(lesson.id, { ...free, durationMinutes: minutes }).ok).toBe(true)
    expect(data.cancelLesson(lesson.id, { reason: 'Teste', by: 'student' }).ok).toBe(true)
    expect(data.scheduleMakeup(lesson.id, { ...free, durationMinutes: minutes }).ok).toBe(true)
  })

  it('fora da lista é recusada, inclusive por chamada direta ao plano', () => {
    for (const m of [0, 20, 135, 180, 480]) expect(isValidDuration(m)).toBe(false)
    expect(() => planSaveStudent(ctxOf([], []), draft({ slots: [slot(180)] }))).toThrow('15 a 120')
  })
})

describe('durações históricas', () => {
  it('editar o nome ou o horário mantém 180 min e não muda as aulas passadas', () => {
    const ctx = legacy()
    const id = ctx.students[0]!.id
    const past = lessonAt('antiga', id, spDate(2026, 11, 14, 14), { durationMinutes: 240, status: 'completed' })
    const withPast = ctxOf(ctx.students, [past, ...ctx.lessons])
    const renamed = planSaveStudent(withPast, draft({ name: 'Outro nome', slots: [slot(180)] }), { id })
    expect([renamed.ok, renamed.toCreate.length, renamed.toRemove.length]).toEqual([true, 0, 0])
    const moved = planSaveStudent(withPast, draft({ slots: [slot(180, { startTime: '15:00' })] }), { id })
    expect(moved.ok).toBe(true)
    expect(moved.toCreate.every((l) => l.durationMinutes === 180)).toBe(true)
    expect(applyStudentPlan(withPast.students, withPast.lessons, moved).lessons).toContain(past)
  })

  it('a duração histórica não serve para um horário a mais', () => {
    expect([...refusedDurations([slot(180), slot(180, { weekday: 2 })], [slot(180)])]).toEqual([1])
    const student = legacy().students[0]!
    const form = formFromStudent(student, dayKey(NOW))
    expect(validateForm(form, [student.colorKey], student, dayKey(NOW)).errors.slots).toBeUndefined()
    form.slots.push(slot(180, { weekday: 3 }))
    expect(Object.keys(validateForm(form, [student.colorKey], student, dayKey(NOW)).errors.slots!)).toEqual(['1'])
    expect(emptyForm(dayKey(NOW)).slots).toEqual([])
  })

  it('alterar data de uma aula de 180 min mantém a duração; outra duração precisa estar na lista', async () => {
    const data = useDataStore()
    const loading = data.load()
    await vi.advanceTimersByTimeAsync(0)
    await loading
    data.allLessons = [lessonAt('longa', 'maria', spDate(2027, 4, 2, 6), { durationMinutes: 180 })]
    const move = { date: '2027-05-09', time: '06:00' }
    expect(data.previewLessonChange('longa', { ...move, durationMinutes: 150 })).toMatchObject({ ok: false, error: 'invalid_duration' })
    expect(data.changeLesson('longa', { ...move, durationMinutes: 180 }).ok).toBe(true)
    expect(data.lessons.find((l) => l.id === 'longa')!.durationMinutes).toBe(180)
    expect(durationChoices(180).at(-1)).toEqual({ value: '180', label: '180 min (atual)' })
  })
})
