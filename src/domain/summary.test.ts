import { describe, expect, it } from 'vitest'
import { filterByStudent } from './calendar'
import { summarize } from './summary'
import { spDate } from './time'
import type { Lesson, Student, Task } from './types'

const now = spDate(2026, 11, 21, 10, 0)
const mk = (id: string, priceCents: number): Student => ({ id, name: id.toUpperCase(), level: '', objective: '', notes: '', colorKey: 'violet', priceCents, status: 'active', schedule: { startDate: '2026-01-01', slots: [] }, pauses: [], absencePolicy: 'unset' })
const students: Student[] = [mk('a', 10000), mk('b', 5000)]
const lesson = (id: string, studentId: string, start: Date, kind: Lesson['kind'] = 'normal', status: Lesson['status'] = 'scheduled'): Lesson =>
  ({ id, studentId, start, durationMinutes: 60, kind, status, priceCents: students.find((s) => s.id === studentId)?.priceCents ?? 0 })

describe('resumo da Home', () => {
  const lessons = [
    lesson('1', 'a', spDate(2026, 11, 21, 9)), lesson('2', 'b', spDate(2026, 11, 21, 15)),
    lesson('3', 'a', spDate(2026, 11, 21, 17), 'makeup'), lesson('4', 'a', spDate(2026, 11, 21, 18), 'normal', 'cancelled'),
    lesson('5', 'a', spDate(2026, 11, 28, 9)), lesson('6', 'b', spDate(2027, 0, 4, 9)),
  ]
  const task = (id: string, status: Task['status'], due: Date): Task => ({ id, type: 'review_lesson', studentId: 'a', title: id, description: '', createdAt: now, dueAt: due, status })
  const tasks = [task('t1', 'pending', spDate(2026, 11, 21, 8)), task('t2', 'pending', spDate(2026, 11, 30)), task('t3', 'done', spDate(2026, 11, 20))]

  it('deriva os números dos dados', () => {
    const s = summarize({ lessons, tasks, now })
    expect(s.lessonsToday).toBe(3) // cancelada não conta
    expect(s.pendingTasks).toBe(2)
    expect(s.urgentTasks).toBe(1)
  })

  it('previsto = aulas normais do mês × valor; reposição e outros meses ficam de fora', () => {
    const s = summarize({ lessons, tasks, now })
    expect(s.forecastLessons).toBe(4) // 1, 2, 4 e 5 (a 3 é reposição; a 6 é de janeiro)
    expect(s.forecast).toBe(100 + 50 + 100 + 100)
  })

  it('acompanha a conclusão de tarefas', () => {
    const done = tasks.map((t) => (t.id === 't1' ? { ...t, status: 'done' as const } : t))
    const s = summarize({ lessons, tasks: done, now })
    expect([s.pendingTasks, s.urgentTasks]).toEqual([1, 0])
  })

  it('sem dados, os indicadores são zero', () => {
    expect(summarize({ lessons: [], tasks: [], now })).toEqual({ lessonsToday: 0, pendingTasks: 0, urgentTasks: 0, forecast: 0, forecastLessons: 0 })
  })

  it('filtra por aluno ou mostra todos', () => {
    expect(filterByStudent(lessons, null)).toHaveLength(6)
    expect(filterByStudent(lessons, 'b').map((l) => l.id)).toEqual(['2', '6'])
    expect(filterByStudent(lessons, 'zzz')).toHaveLength(0)
  })
})
