import { describe, expect, it } from 'vitest'
import { completeTask, isUrgent, sortPending, taskTag } from './tasks'
import { spDate } from './time'
import type { Task } from './types'

const now = spDate(2026, 11, 21, 10, 0)
const task = (id: string, dueAt: Date, status: Task['status'] = 'pending'): Task => ({
  id, type: 'prepare_plan', studentId: 's', title: id, description: '', createdAt: spDate(2026, 11, 1), dueAt, status,
})

describe('tarefas', () => {
  it('urgência vem do prazo, não do estado', () => {
    expect(isUrgent(task('a', spDate(2026, 11, 21, 9, 0)), now)).toBe(true) // vencida
    expect(isUrgent(task('b', spDate(2026, 11, 22, 9, 0)), now)).toBe(true) // vence em 23 h
    expect(isUrgent(task('c', spDate(2026, 11, 22, 11, 0)), now)).toBe(false) // vence em 25 h
    expect(isUrgent(task('d', spDate(2026, 11, 20), 'done'), now)).toBe(false)
  })

  it('uma tarefa pode ser pendente e urgente ao mesmo tempo', () => {
    const t = task('a', spDate(2026, 11, 21, 9, 0))
    expect(t.status).toBe('pending')
    expect(taskTag(t, now)).toBe('urgent')
  })

  it('tem etiquetas distintas para normal, urgente, concluída e cancelada', () => {
    const tags = [
      taskTag(task('n', spDate(2026, 11, 30)), now),
      taskTag(task('u', spDate(2026, 11, 21, 11, 0)), now),
      taskTag(task('d', spDate(2026, 11, 21), 'done'), now),
      taskTag(task('c', spDate(2026, 11, 21), 'cancelled'), now),
    ]
    expect(tags).toEqual(['normal', 'urgent', 'done', 'cancelled'])
  })

  it('ordena urgentes primeiro e depois pelo prazo, ignorando concluídas', () => {
    const list = [task('late', spDate(2026, 12, 5)), task('soon', spDate(2026, 11, 28)), task('urgent', spDate(2026, 11, 21, 8)), task('x', spDate(2026, 11, 1), 'done')]
    expect(sortPending(list, now).map((t) => t.id)).toEqual(['urgent', 'soon', 'late'])
  })

  it('conclui sem duplicar e sem mutar a lista original', () => {
    const list = [task('a', spDate(2026, 11, 22)), task('b', spDate(2026, 11, 23))]
    const next = completeTask(list, 'a', now)
    expect(next).toHaveLength(2)
    expect(next[0]!.status).toBe('done')
    expect(next[0]!.completedAt).toBe(now)
    expect(list[0]!.status).toBe('pending')
    expect(completeTask(next, 'a', spDate(2027, 0, 1))[0]!.completedAt).toBe(now) // concluir de novo não altera
  })
})
