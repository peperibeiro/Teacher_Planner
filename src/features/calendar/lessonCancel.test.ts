// Cancelamento (Tarefa 4A.2): regra, store, tarefas, notificações, recorrência e interface (sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { originalLessonId } from '@/domain/cancellation'
import { dayKey } from '@/domain/calendar'
import { addDaysKey } from '@/domain/dateKey'
import { spDate } from '@/domain/time'
import type { Lesson, LessonStatus, Task, TaskType } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { draft, lessonAt, NOW } from '@/test/helpers'
import LessonCancelActions from './LessonCancelActions.vue'
import { useLessonCancel } from './useLessonCancel'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

const input = { reason: 'Viagem', by: 'student' as const }
const past = lessonAt('past', 'maria', spDate(2026, 11, 21, 7, 0), { priceCents: 1234, hasReport: true })
const future = lessonAt('future', 'maria', spDate(2026, 11, 21, 11, 0))

async function setup(...extra: Lesson[]) {
  const data = useDataStore()
  await data.load()
  data.allLessons = [...data.lessons, ...(extra.length ? extra : [past, future])]
  return data
}
const get = (id: string) => useDataStore().lessons.find((l) => l.id === id)!
const resolveTasks = (id: string) => useDataStore().allTasks.filter((t) => t.type === 'resolve_cancellation' && t.lessonId === id)
const task = (type: TaskType, lessonId: string, status: Task['status'] = 'pending'): Task =>
  ({ id: `${type}:${lessonId}`, type, studentId: 'maria', lessonId, title: type, description: '', createdAt: NOW, dueAt: NOW, status })
const snapshot = () => {
  const d = useDataStore()
  return JSON.stringify([d.lessons, d.allTasks, d.allNotifications])
}

describe('cancelar', () => {
  it('registra motivo, responsável, momento e situação anterior sem mudar o resto', async () => {
    const data = await setup()
    expect(data.cancelLesson('future', { reason: '  Viagem  ', by: 'teacher' }).ok).toBe(true)
    expect(get('future')).toEqual({ ...future, status: 'cancelled', cancellation: { reason: 'Viagem', by: 'teacher', cancelledAt: expect.any(Date), previousStatus: 'scheduled' }, resolution: 'pending' })
  })

  it('a resolução da aula e o estado da tarefa são informações separadas', async () => {
    const data = await setup()
    data.cancelLesson('future', input)
    const [created] = resolveTasks('future')
    expect([get('future').resolution, created!.status]).toEqual(['pending', 'pending'])
    expect(created).not.toHaveProperty('resolution')
    data.allTasks = data.allTasks.map((t) => (t.id === created!.id ? { ...t, status: 'done' } : t))
    expect(get('future').resolution).toBe('pending')
  })

  it('só a aula cancelada recebe resolução; as outras e o histórico não mudam', async () => {
    const data = await setup()
    const others = data.lessons.filter((l) => l.id !== 'future')
    data.cancelLesson('future', input)
    data.lessons.filter((l) => l.id !== 'future').forEach((l, i) => expect(l).toBe(others[i]))
    expect(data.lessons.filter((l) => l.status !== 'cancelled' && l.resolution !== undefined)).toEqual([])
  })

  it('cria uma única tarefa pendente, com notificação não lida e prazo no momento do cancelamento', async () => {
    const data = await setup()
    data.cancelLesson('future', input)
    const [created, ...others] = resolveTasks('future')
    expect(others).toEqual([])
    expect(created).toMatchObject({ studentId: 'maria', status: 'pending' })
    expect(created!.dueAt.getTime()).toBe(NOW.getTime())
    expect(created!.description).toContain('Maria Clara')
    expect(data.notifications.filter((n) => n.taskId === created!.id)).toMatchObject([{ read: false }])
    const before = snapshot()
    expect(data.cancelLesson('future', input)).toEqual({ ok: false, error: 'already_cancelled' })
    expect(snapshot()).toBe(before)
  })

  it.each([
    [{ reason: '   ', by: 'student' as const }, 'reason_required'],
    [{ reason: 'x', by: '' as const }, 'responsible_required'],
  ])('recusa dados incompletos sem alterar nada: %o', async (bad, error) => {
    const data = await setup()
    const before = snapshot()
    expect(data.cancelLesson('future', bad)).toEqual({ ok: false, error })
    expect(snapshot()).toBe(before)
  })

  it.each<LessonStatus>(['completed', 'student_absence', 'teacher_absence'])('%s exige confirmação e guarda o estado anterior', async (status) => {
    const data = await setup({ ...past, status })
    expect(data.cancelLesson('past', input)).toEqual({ ok: false, error: 'confirmation_required' })
    expect(get('past').status).toBe(status)
    expect(data.cancelLesson('past', { ...input, confirmCorrection: true }).ok).toBe(true)
    expect(get('past')).toMatchObject({ status: 'cancelled', hasReport: true, priceCents: 1234, cancellation: { previousStatus: status } })
    expect(data.setLessonOutcome('past', 'completed')).toBe(false)
  })

  it('cancela retroativamente uma aula agendada sem confirmação extra', async () => {
    const data = await setup()
    expect(data.cancelLesson('past', input).ok).toBe(true)
  })
})

describe('tarefas', () => {
  it('cancela plano e avaliação pendentes, preserva concluídas e esconde a notificação', async () => {
    const data = await setup()
    data.allTasks = [...data.allTasks, task('prepare_plan', 'past', 'done'), task('review_lesson', 'past'), task('prepare_plan', 'future')]
    data.allNotifications = [...data.allNotifications, { id: 'n:x', taskId: 'prepare_plan:future', createdAt: NOW, read: false }]
    data.cancelLesson('past', input)
    data.cancelLesson('future', input)
    expect(data.tasksById['prepare_plan:past']!.status).toBe('done')
    expect(data.tasksById['review_lesson:past']!.status).toBe('cancelled')
    expect(data.tasksById['prepare_plan:future']!.status).toBe('cancelled')
    expect(data.notifications.some((n) => n.id === 'n:x')).toBe(false)
    expect(data.allNotifications.some((n) => n.id === 'n:x')).toBe(true)
  })

  it('"Resolver cancelamento" não é concluída pelo mecanismo genérico', async () => {
    const data = await setup()
    data.cancelLesson('future', input)
    const id = resolveTasks('future')[0]!.id
    const before = snapshot()
    data.complete(id)
    expect(snapshot()).toBe(before)
  })
})

describe('alerta de falta', () => {
  const absent = lessonAt('falta', 'maria', spDate(2026, 11, 14, 9, 0), { status: 'student_absence' })
  const confirmed = { ...input, confirmCorrection: true }
  const note = { id: 'n:alerta', taskId: 'absence_alert:falta', createdAt: NOW, read: false }

  it('cancela o alerta pendente da aula corrigida, sem apagar a notificação nem criar outra', async () => {
    const data = await setup(absent)
    data.allTasks = [...data.allTasks, task('absence_alert', 'falta')]
    data.allNotifications = [...data.allNotifications, note]
    const count = data.allNotifications.length
    data.cancelLesson('falta', confirmed)
    expect(data.tasksById['absence_alert:falta']!.status).toBe('cancelled')
    expect(data.notifications.some((n) => n.id === note.id)).toBe(false)
    expect(data.allNotifications).toContainEqual(note)
    expect(data.allNotifications).toHaveLength(count + 1) // só a da tarefa de resolução
    expect(get('falta').cancellation!.previousStatus).toBe('student_absence')
  })

  it('preserva o alerta já concluído (comunicação feita) e a notificação dele', async () => {
    const data = await setup(absent)
    const done = { ...task('absence_alert', 'falta', 'done'), completedAt: NOW }
    data.allTasks = [...data.allTasks, done]
    data.allNotifications = [...data.allNotifications, { ...note, read: true }]
    data.cancelLesson('falta', confirmed)
    expect(data.tasksById[done.id]).toEqual(done)
    expect(data.notifications.some((n) => n.id === note.id)).toBe(true)
  })

  it('não toca alertas de outras aulas ou alunos', async () => {
    const data = await setup(absent)
    const others = data.allTasks.filter((t) => t.type === 'absence_alert')
    expect(others.length).toBeGreaterThan(0) // alerta de Beatriz nos dados de exemplo
    const sameStudent = task('absence_alert', 'outra-aula')
    data.allTasks = [...data.allTasks, task('absence_alert', 'falta'), sameStudent]
    data.cancelLesson('falta', confirmed)
    for (const t of [...others, sameStudent]) expect(data.allTasks).toContain(t)
  })

  it.each<LessonStatus>(['scheduled', 'completed', 'teacher_absence'])('cancelar a partir de %s encerra o alerta pendente: não houve aula', async (status) => {
    const data = await setup({ ...absent, status })
    const alert = task('absence_alert', 'falta')
    data.allTasks = [...data.allTasks, alert]
    expect(data.cancelLesson('falta', confirmed).ok).toBe(true)
    expect(data.allTasks.find((t) => t.id === alert.id)!.status).toBe('cancelled')
  })
})

describe('dados de exemplo', () => {
  it('toda aula cancelada tem registro completo, reposição marcada e tarefa no momento do cancelamento', async () => {
    const data = useDataStore()
    await data.load()
    const cancelled = data.lessons.filter((l) => l.status === 'cancelled')
    expect(cancelled.length).toBeGreaterThan(0)
    for (const l of cancelled) {
      expect(l).toMatchObject({ resolution: 'makeup_scheduled', cancellation: { by: expect.any(String), previousStatus: 'scheduled' } })
      expect(l.cancellation!.reason).not.toBe('')
      expect(l.cancellation!.cancelledAt.getTime()).toBeLessThan(NOW.getTime())
      expect(resolveTasks(l.id).map((t) => t.dueAt.getTime())).toEqual([l.cancellation!.cancelledAt.getTime()])
    }
    expect(data.lessons.filter((l) => l.status !== 'cancelled' && (l.resolution || l.cancellation))).toEqual([])
  })
})

describe('reposições', () => {
  const original = lessonAt('orig', 'maria', spDate(2026, 11, 14, 9, 0), { status: 'cancelled' })
  const makeup = lessonAt('mk', 'maria', spDate(2026, 11, 22, 16, 0), { kind: 'makeup', makeupForId: 'orig', priceCents: 0 })

  it.each<Task['status']>(['pending', 'done'])('não duplica a tarefa %s da original: ela volta a ficar pendente', async (status) => {
    const data = await setup(original, makeup)
    data.allTasks = [...data.allTasks, task('resolve_cancellation', 'orig', status)]
    const result = data.cancelLesson('mk', input)
    expect(result).toMatchObject({ ok: true, createdTask: undefined })
    expect(resolveTasks('orig')).toEqual([expect.objectContaining({ id: 'resolve_cancellation:orig', status: 'pending' })])
    expect(resolveTasks('mk')).toEqual([])
    expect(get('mk').makeupForId).toBe('orig')
  })

  it('sem tarefa anterior, cria uma ligada à original', async () => {
    const data = await setup(original, makeup)
    data.cancelLesson('mk', input)
    expect(resolveTasks('orig')).toHaveLength(1)
    expect(resolveTasks('mk')).toEqual([])
  })

  it('segue a cadeia até a primeira aula', () => {
    const second = { ...makeup, id: 'mk2', makeupForId: 'mk' }
    expect(originalLessonId([original, makeup, second], second)).toBe('orig')
  })
})

describe('recorrência', () => {
  const nextMaria = () => useDataStore().lessons.find((l) => l.studentId === 'maria' && l.status === 'scheduled' && l.start.getTime() > NOW.getTime())!
  const atSameStart = (l: Lesson) => useDataStore().lessons.filter((x) => x.studentId === l.studentId && x.start.getTime() === l.start.getTime())

  it('não recria a aula cancelada ao estender a janela, pausar ou reativar', async () => {
    const data = useDataStore()
    await data.load()
    const lesson = nextMaria()
    data.cancelLesson(lesson.id, input)
    const today = dayKey(data.now)
    data.extendHorizon()
    data.pauseStudent('maria', today, { withdrawRegular: true })
    data.resumeStudent('maria', today)
    expect(atSameStart(lesson)).toEqual([expect.objectContaining({ status: 'cancelled' })])
    expect(data.lessons.some((l) => l.studentId === 'maria' && l.status === 'scheduled' && dayKey(l.start) > addDaysKey(today, 7))).toBe(true)
  })

  it('libera o horário para outro aluno', async () => {
    const data = useDataStore()
    await data.load()
    const lesson = nextMaria()
    const key = dayKey(lesson.start)
    const other = draft({ startDate: key, endDate: key, slots: [{ weekday: ((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7) + 1, startTime: '09:00', durationMinutes: 60 }] })
    expect(data.previewStudent(other).ok).toBe(false)
    data.cancelLesson(lesson.id, input)
    expect(data.previewStudent(other).ok).toBe(true)
  })
})

describe('interface', () => {
  const flow = (id: string) => effectScope().run(() => useLessonCancel(() => get(id)))!
  const render = async (lesson: Lesson) =>
    (await renderToString(createSSRApp({ render: () => h(LessonCancelActions, { lesson }) }).use(pinia))).replace(/<!--.*?-->/g, '')

  it('mostra o erro, mantém o formulário e conclui quando completo', async () => {
    await setup()
    const f = flow('future')
    f.start()
    f.submit()
    expect([f.open.value, f.error.value]).toEqual([true, 'reason_required'])
    Object.assign(f.form, input)
    f.submit()
    expect([f.open.value, f.available.value]).toEqual([false, false])
    expect(f.feedback.value).toContain('criada')
  })

  it('explica as consequências antes de confirmar', async () => {
    const data = await setup()
    const f = flow('future')
    expect(f.consequences.value.join(' ')).toMatch(/histórico como cancelada.*será criada.*remarcar.*perdida/)
    data.allTasks = [...data.allTasks, task('resolve_cancellation', 'future')]
    expect(f.consequences.value[1]).toContain('já existe')
  })

  it('oferece cancelar e, depois, mostra o registro', async () => {
    const data = await setup()
    expect(await render(future)).toContain('Cancelar aula')
    data.cancelLesson('future', input)
    const html = await render(get('future'))
    for (const text of ['Viagem', 'Aluno', 'Agendada', 'Resolução', 'Pendente']) expect(html).toContain(text)
    expect(html).not.toContain('Não registrado')
    expect(html).not.toContain('Cancelar aula')
  })
})
