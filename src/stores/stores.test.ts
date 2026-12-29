import { NOW } from '@/test/helpers'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { lessonsOnDay } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import { useAgendaStore } from './agenda'
import { useDataStore } from './data'

beforeEach(() => setActivePinia(createPinia()))

describe('store de dados (mocks)', () => {
  it('carrega alunos, aulas, tarefas e notificações', async () => {
    const data = useDataStore()
    expect(data.status).toBe('idle')
    await data.load()
    expect(data.status).toBe('ready')
    expect(data.students.length).toBeGreaterThan(3)
    expect(data.lessons.length).toBeGreaterThan(20)
    expect(data.tasks.length).toBeGreaterThan(3)
    expect(data.notifications.length).toBeGreaterThan(0)
  })

  it('as tarefas simuladas cobrem os quatro tipos, estados e urgência, sem duplicar', async () => {
    const data = useDataStore()
    await data.load()
    expect(new Set(data.tasks.map((t) => t.id)).size).toBe(data.tasks.length)
    expect(new Set(data.tasks.map((t) => t.type)).size).toBe(4)
    expect(new Set(data.tasks.map((t) => t.status))).toEqual(new Set(['pending', 'done', 'cancelled']))
    expect(data.summary.urgentTasks).toBeGreaterThan(0)
    expect(data.notifications.some((n) => n.read)).toBe(true)
    expect(data.notifications.some((n) => !n.read)).toBe(true)
  })

  it('concluir uma tarefa atualiza a contagem e as notificações', async () => {
    const data = useDataStore()
    await data.load()
    const before = data.summary.pendingTasks
    const target = data.tasks.find((t) => t.status === 'pending')!
    data.complete(target.id)
    expect(data.tasks.find((t) => t.id === target.id)!.status).toBe('done')
    expect(data.summary.pendingTasks).toBe(before - 1)
    expect(data.notifications.filter((n) => n.taskId === target.id).every((n) => n.read)).toBe(true)
    data.complete(target.id)
    expect(data.summary.pendingTasks).toBe(before - 1)
  })

  it('marca notificações como visualizadas', async () => {
    const data = useDataStore()
    await data.load()
    const first = data.notifications.find((n) => !n.read)!
    const unread = data.unread
    data.markNotificationRead(first.id)
    expect(data.unread).toBe(unread - 1)
    data.markAllNotificationsRead()
    expect(data.unread).toBe(0)
  })

  it('os dados cobrem durações de 30 e 60 min, reposição e dias sem aulas', async () => {
    // Relógio fixo: os mocks são relativos a "hoje" e, num domingo, haveria aula no domingo.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(NOW.getTime()))
    const data = useDataStore()
    await data.load()
    const durations = new Set(data.lessons.map((l) => l.durationMinutes))
    expect(durations.has(30) && durations.has(60)).toBe(true)
    expect(data.lessons.some((l) => l.kind === 'makeup')).toBe(true)
    const sunday = data.lessons.find((l) => l.start.getDay() === 0)
    expect(sunday).toBeUndefined()
    vi.useRealTimers()
  })
})

describe('store da agenda', () => {
  it('começa selecionando o dia atual', () => {
    const agenda = useAgendaStore()
    expect(agenda.selected.getTime()).toBe(agenda.today.getTime())
  })

  it('navega por semanas e dias atravessando meses e anos, e volta para hoje', () => {
    const agenda = useAgendaStore()
    agenda.select(spDate(2026, 11, 28, 15, 0))
    expect(agenda.selected.getHours()).toBe(0)
    agenda.shiftDays(7)
    expect([agenda.selected.getFullYear(), agenda.selected.getMonth(), agenda.selected.getDate()]).toEqual([2027, 0, 4])
    agenda.shiftDays(-1)
    expect(agenda.selected.getDate()).toBe(3)
    agenda.goToday()
    expect(agenda.selected.getTime()).toBe(agenda.today.getTime())
  })

  it('o filtro por aluno vale para todas as visualizações', async () => {
    const data = useDataStore()
    await data.load()
    const agenda = useAgendaStore()
    const all = agenda.visibleLessons.length
    agenda.setFilter('maria')
    expect(agenda.visibleLessons.length).toBeLessThan(all)
    expect(agenda.visibleLessons.every((l) => l.studentId === 'maria')).toBe(true)
    const someDay = agenda.visibleLessons[0]!.start
    expect(lessonsOnDay(agenda.visibleLessons, someDay).every((l) => l.studentId === 'maria')).toBe(true)
    agenda.setFilter(null)
    expect(agenda.visibleLessons.length).toBe(all)
  })
})

describe('tarefas 5D na store', () => {
  it('gera preparações sem duplicar, respeita a antecedência e mantém tarefas manuais independentes', async () => {
    const data = useDataStore()
    await data.load()
    const preps = () => data.tasks.filter((t) => t.type === 'prepare_plan' && t.status === 'pending')
    data.setPrepLeadDays(30)
    await nextTick()
    const many = preps().length
    data.syncPreparation()
    expect(preps()).toHaveLength(many)
    expect(new Set(preps().map((t) => t.lessonId)).size).toBe(many)
    data.setPrepLeadDays(0)
    await nextTick()
    expect(preps().length).toBeLessThan(many)
    data.setPrepLeadDays(30)
    await nextTick()
    expect(preps()).toHaveLength(many)
    expect(data.setPrepLeadDays(-1)).toBe(false)

    const made = data.saveManualTask({ title: 'Livre', description: '', date: '2027-03-01', deadline: '', category: '', studentId: '', lessonId: '' })
    if (!made.ok) throw new Error('recusada')
    expect(data.tasksById[made.task.id]).toBeDefined()
    data.complete(made.task.id)
    data.reopenTask(made.task.id)
    expect(data.tasksById[made.task.id]!.status).toBe('pending')
    data.deleteTask(made.task.id)
    expect(data.tasksById[made.task.id]).toBeUndefined()
  })
})
