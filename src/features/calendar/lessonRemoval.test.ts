import { useFinanceStore } from '@/stores/finance'
import { nextTick } from 'vue'
// Remover da agenda e desfazer (Tarefa 4A.4): store, recorrência, tarefas, aviso temporário e interface (sem DOM).
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { clock, dayKey, indexLessonsByDay, lessonsForDay } from '@/domain/calendar'
import { addDaysKey } from '@/domain/dateKey'
import { lessonStats } from '@/domain/studentStats'
import type { StudentDraft } from '@/domain/studentValidation'
import { spDate } from '@/domain/time'
import type { Lesson, Student, Task, TaskType } from '@/domain/types'
import ToastHost from '@/components/ToastHost.vue'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { TOAST_MS, useToastStore } from '@/stores/toast'
import { useUiStore } from '@/stores/ui'
import { lessonAt, NOW } from '@/test/helpers'
import LessonRemoveActions from './LessonRemoveActions.vue'
import { removalBlockMessage, removeWithUndo, undoRemoval } from './lessonRemoval'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers() // Date e temporizadores: o aviso some sozinho
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

// NOW = segunda 21/12/2026, 10:00. Maria Clara: segundas e quintas, 09:00, 60 min.
const TODAY = '2026-12-21'
const MONDAY = '2026-12-28'
const TUESDAY = '2026-12-29'

async function setup(...extra: Lesson[]) {
  const data = useDataStore()
  await data.load()
  if (extra.length) data.allLessons = [...data.allLessons, ...extra]
  return data
}
const all = () => useDataStore().allLessons
const visible = () => useDataStore().lessons
const pick = (id: string) => all().find((l) => l.id === id)!
const mariaOn = (key: string) => visible().filter((l) => l.studentId === 'maria' && dayKey(l.start) === key)
const mondayId = () => all().find((l) => l.studentId === 'maria' && dayKey(l.start) === MONDAY)!.id
const task = (id: string, type: TaskType, lessonId: string, status: Task['status'] = 'pending'): Task =>
  ({ id, type, studentId: 'maria', lessonId, title: type, description: '', createdAt: NOW, dueAt: NOW, status })
const draftOf = (s: Student, slots: StudentDraft['slots']): StudentDraft => ({
  name: s.name, level: s.level, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents,
  absencePolicy: s.absencePolicy, startDate: s.schedule.startDate, slots,
})
const snapshot = () => { const d = useDataStore(); return JSON.stringify([d.allLessons, d.allTasks, d.allNotifications, d.students]) }

describe('remoção na store', () => {
  it('remove aula futura sem tocar no estado e a tira das visões operacionais', async () => {
    const data = await setup()
    const agenda = useAgendaStore()
    const id = mondayId()
    const original = pick(id)
    const before = visible().length
    expect(lessonsForDay(agenda.lessonsByDay, original.start).map((l) => l.id)).toContain(id)
    expect(data.removeLessonFromAgenda(id).ok).toBe(true)
    expect(visible()).toHaveLength(before - 1)
    expect(visible().some((l) => l.id === id)).toBe(false)
    expect(lessonsForDay(agenda.lessonsByDay, original.start).map((l) => l.id)).not.toContain(id)
    expect(agenda.visibleLessons.some((l) => l.id === id)).toBe(false)
    expect(pick(id)).toEqual({ ...original, agendaRemoval: { removedAt: expect.any(Date), previousStatus: 'scheduled', taskIds: expect.any(Array) } })
    expect(pick(id).status).toBe('scheduled')
  })

  it('remove aula anterior que ficou agendada e não aconteceu', async () => {
    const data = await setup()
    const past = mariaOn(TODAY)[0]!
    expect(past.start.getTime()).toBeLessThan(NOW.getTime())
    expect(past.status).toBe('scheduled')
    expect(data.removeLessonFromAgenda(past.id).ok).toBe(true)
    expect(mariaOn(TODAY)).toEqual([])
  })

  it('não vira cancelamento, falta, reposição nem tarefa de resolução', async () => {
    const data = await setup()
    const stats = lessonStats(visible().filter((l) => l.studentId === 'maria'))
    const makeups = all().filter((l) => l.kind === 'makeup').length
    const tasksBefore = data.allTasks.length
    expect(data.removeLessonFromAgenda(mondayId()).ok).toBe(true)
    const after = lessonStats(visible().filter((l) => l.studentId === 'maria'))
    expect(after).toEqual({ ...stats, scheduled: stats.scheduled - 1 })
    expect(all().filter((l) => l.kind === 'makeup')).toHaveLength(makeups)
    expect(data.allTasks).toHaveLength(tasksBefore)
    expect(data.allTasks.some((t) => t.type === 'resolve_cancellation' && t.lessonId === mondayId())).toBe(false)
    expect(all().filter((l) => l.status === 'cancelled').map((l) => l.id)).not.toContain(mondayId())
  })

  it('bloqueia concluídas, canceladas, faltas, relatório e reposição ligada a cancelamento, sem alterar nada', async () => {
    const data = await setup()
    const maria = mariaOn(MONDAY)[0]!
    data.allLessons = all().map((l) => (l.id === maria.id ? { ...l, hasReport: true } : l))
    const thursday = mariaOn('2026-12-31')[0]!
    data.allLessons = all().map((l) => (l.id === thursday.id ? { ...l, status: 'teacher_absence' as const } : l))
    const cases: [string, string | undefined, string][] = [
      ['concluída', all().find((l) => l.status === 'completed')?.id, 'not_scheduled'],
      ['cancelada', all().find((l) => l.status === 'cancelled')?.id, 'not_scheduled'],
      ['falta do aluno', all().find((l) => l.status === 'student_absence')?.id, 'not_scheduled'],
      ['falta da professora', thursday.id, 'not_scheduled'],
      ['com relatório', maria.id, 'has_report'],
      ['reposição de cancelamento', 'pedro-makeup', 'makeup_of_cancelled'],
    ]
    for (const [, id, error] of cases) {
      expect(id).toBeDefined()
      const before = snapshot()
      expect(data.removeLessonFromAgenda(id!)).toEqual({ ok: false, error })
      expect(snapshot()).toBe(before)
    }
    expect(Object.keys(removalBlockMessage).sort()).toEqual(['already_removed', 'has_report', 'makeup_of_cancelled', 'not_found', 'not_scheduled'])
  })

  it('preserva cancelamentos, faltas, conclusões e reposições existentes', async () => {
    const data = await setup()
    const untouched = () => JSON.stringify(all().filter((l) => l.status !== 'scheduled' || l.kind === 'makeup'))
    const before = untouched()
    data.removeLessonFromAgenda(mondayId())
    expect(untouched()).toBe(before)
  })

  it('atualiza resumo do dia, estatísticas e estimativa do aluno', async () => {
    const data = await setup()
    const maria = data.studentsById.maria!
    const finance = useFinanceStore().overview(undefined, maria.id).horizon
    const today = data.summary.lessonsToday
    data.removeLessonFromAgenda(mariaOn(TODAY)[0]!.id)
    expect(data.summary.lessonsToday).toBe(today - 1)
    data.removeLessonFromAgenda(mondayId())
    const next = useFinanceStore().overview(undefined, maria.id).horizon
    expect(next.lessons).toBe(finance.lessons - 1)
    expect(next.cents).toBe(finance.cents - pick(mondayId()).priceCents)
  })

  it('segue sem valor alterado: o preço congelado da aula não muda', async () => {
    const data = await setup()
    const id = mondayId()
    const price = pick(id).priceCents
    data.removeLessonFromAgenda(id)
    data.restoreLessonToAgenda(id)
    expect(pick(id).priceCents).toBe(price)
  })

  it('aulas removidas não aceitam cancelar, alterar nem registrar resultado', async () => {
    const data = await setup()
    const id = mondayId()
    data.removeLessonFromAgenda(id)
    const before = snapshot()
    expect(data.cancelLesson(id, { reason: 'x', by: 'student' } as never)).toMatchObject({ ok: false, error: 'not_found' })
    expect(data.changeLesson(id, { date: TUESDAY, time: '16:30', durationMinutes: 60 })).toMatchObject({ ok: false, error: 'not_found' })
    expect(data.setLessonOutcome(id, 'completed')).toBe(false)
    expect(snapshot()).toBe(before)
  })

  it('não bloqueia horários: outro aluno pode ocupar o instante da aula removida', async () => {
    const data = await setup()
    const slot = [{ weekday: 1, startTime: '09:00', durationMinutes: 60 }]
    const novo = (): StudentDraft => ({ ...draftOf(data.studentsById.maria!, slot), name: 'Novo Aluno', startDate: MONDAY })
    expect(data.previewStudent(novo()).conflicts.some((c) => c.other.id === mondayId())).toBe(true)
    data.removeLessonFromAgenda(mondayId())
    expect(data.previewStudent(novo()).conflicts.some((c) => c.other.id === mondayId())).toBe(false)
  })

  it('aula avulsa existente também é removida e continua removida', async () => {
    const avulsa = lessonAt('avulsa', 'maria', spDate(2026, 11, 30, 15, 0), { durationMinutes: 60 })
    const data = await setup(avulsa)
    expect(data.removeLessonFromAgenda('avulsa').ok).toBe(true)
    data.extendHorizon()
    expect(visible().some((l) => l.id === 'avulsa')).toBe(false)
    expect(pick('avulsa').agendaRemoval).toBeDefined()
  })
})

describe('recorrência', () => {
  it('não recria a ocorrência removida, nem em reconciliações repetidas', async () => {
    const data = await setup()
    const id = mondayId()
    const instants = pick(id).start.getTime()
    data.removeLessonFromAgenda(id)
    const total = all().length
    for (let i = 0; i < 3; i++) data.extendHorizon()
    expect(all()).toHaveLength(total)
    expect(all().filter((l) => l.studentId === 'maria' && l.start.getTime() === instants)).toHaveLength(1)
    expect(mariaOn(MONDAY)).toEqual([])
  })

  it('só remove a escolhida: as outras ocorrências do aluno ficam como estavam', async () => {
    const data = await setup()
    const others = () => JSON.stringify(visible().filter((l) => l.studentId === 'maria' && l.id !== mondayId()))
    const before = others()
    data.removeLessonFromAgenda(mondayId())
    expect(others()).toBe(before)
  })

  it('segue removida quando a janela de 90 dias avança', async () => {
    const data = await setup()
    const id = mondayId()
    data.removeLessonFromAgenda(id)
    vi.setSystemTime(new Date(NOW.getTime() + 30 * 86_400_000))
    data.extendHorizon()
    expect(all().filter((l) => l.studentId === 'maria' && l.ruleId === pick(id).ruleId && dayKey(l.start) === MONDAY)).toHaveLength(1)
    expect(mariaOn(MONDAY)).toEqual([])
    const ids = all().map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('segue removida depois de mudar a duração ou o horário da programação semanal', async () => {
    const data = await setup()
    data.removeLessonFromAgenda(mondayId())
    const maria = data.studentsById.maria!
    const slot = (startTime: string, durationMinutes: number) => [{ weekday: 1, startTime, durationMinutes }, { weekday: 4, startTime: '09:00', durationMinutes: 60 }]
    expect(data.saveStudent(draftOf(maria, slot('09:00', 90)), { id: 'maria' }).ok).toBe(true) // nova duração
    expect(mariaOn(MONDAY).filter((l) => clock(l.start) === '09:00')).toEqual([])
    expect(data.saveStudent(draftOf(data.studentsById.maria!, slot('10:00', 60)), { id: 'maria' }).ok).toBe(true) // novo horário
    expect(pick(mondayId()).agendaRemoval).toBeDefined()
    expect(mariaOn(MONDAY).filter((l) => clock(l.start) === '09:00')).toEqual([])
    expect(mariaOn(MONDAY).map((l) => clock(l.start))).toEqual(['10:00']) // o dia ganha a aula do novo horário, não a antiga
  })

  it('aula movida pela 4A.3 e depois removida não reaparece na data original nem na nova', async () => {
    const data = await setup()
    const id = mondayId()
    const originalStart = pick(id).start.getTime()
    expect(data.changeLesson(id, { date: TUESDAY, time: '16:30', durationMinutes: 60 }).ok).toBe(true)
    expect(mariaOn(TUESDAY).map((l) => clock(l.start))).toEqual(['16:30'])
    const before = visible().filter((l) => l.studentId === 'maria' && l.id !== id).length
    expect(data.removeLessonFromAgenda(id).ok).toBe(true)
    for (let i = 0; i < 2; i++) data.extendHorizon()
    expect(mariaOn(MONDAY)).toEqual([])
    expect(mariaOn(TUESDAY)).toEqual([])
    expect(visible().filter((l) => l.studentId === 'maria').length).toBe(before)
    expect(all().filter((l) => l.studentId === 'maria' && l.start.getTime() === originalStart)).toHaveLength(0) // a moved está na nova data
    expect(pick(id).origin).toEqual({ start: expect.any(Date), durationMinutes: 60 })
    // desfazer devolve a mesma aula, ainda na nova data
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    expect(mariaOn(TUESDAY).map((l) => l.id)).toEqual([id])
    expect(mariaOn(MONDAY)).toEqual([])
  })
})

describe('tarefas e notificações', () => {
  async function withTasks() {
    const data = await setup()
    const id = mondayId()
    const other = mariaOn('2027-01-04')[0]!.id
    data.setPrepLeadDays(60) // as aulas do cenário estão a mais de 3 dias
    await nextTick()
    data.allTasks = [...data.allTasks.filter((t) => t.lessonId !== id), task('t-prep', 'prepare_plan', id), task('t-rev', 'review_lesson', id), task('t-feita', 'review_lesson', id, 'done'), task('t-antiga', 'prepare_plan', id, 'cancelled'), task('t-outra', 'prepare_plan', other)]
    data.allNotifications = [...data.allNotifications, ...['t-prep', 't-rev', 't-outra'].map((t) => ({ id: `n:${t}`, taskId: t, createdAt: NOW, read: false }))]
    return { data, id }
  }
  const status = () => Object.fromEntries(useDataStore().allTasks.filter((t) => t.id.startsWith('t-')).map((t) => [t.id, t.status]))
  const notified = () => useDataStore().notifications.map((n) => n.taskId).filter((t) => t.startsWith('t-')).sort()

  it('cancela as pendentes, mantém as demais e esconde as notificações', async () => {
    const { data, id } = await withTasks()
    expect(notified()).toEqual(['t-outra', 't-prep', 't-rev'])
    const total = data.allTasks.length
    data.removeLessonFromAgenda(id)
    expect(status()).toEqual({ 't-prep': 'cancelled', 't-rev': 'cancelled', 't-feita': 'done', 't-antiga': 'cancelled', 't-outra': 'pending' })
    expect(data.allTasks).toHaveLength(total)
    expect(notified()).toEqual(['t-outra'])
    expect(data.allTasks.filter((t) => t.lessonId === id && t.type === 'resolve_cancellation')).toEqual([])
  })

  it('desfazer reativa só as tarefas canceladas pela remoção, sem duplicar nada', async () => {
    const { data, id } = await withTasks()
    const total = data.allTasks.length
    const notifications = data.allNotifications.length
    data.removeLessonFromAgenda(id)
    data.restoreLessonToAgenda(id)
    expect(status()).toEqual({ 't-prep': 'pending', 't-rev': 'pending', 't-feita': 'done', 't-antiga': 'cancelled', 't-outra': 'pending' })
    expect(data.allTasks).toHaveLength(total)
    expect(new Set(data.allTasks.map((t) => t.id)).size).toBe(total)
    expect(data.allNotifications).toHaveLength(notifications)
    expect(notified()).toEqual(['t-outra', 't-prep', 't-rev'])
    expect(data.allTasks.find((t) => t.id === 't-prep')).toMatchObject({ lessonId: id, type: 'prepare_plan', dueAt: NOW })
  })

  it('remover e desfazer várias vezes nunca duplica tarefas nem notificações', async () => {
    const { data, id } = await withTasks()
    const total = data.allTasks.length
    for (let i = 0; i < 3; i++) { data.removeLessonFromAgenda(id); data.restoreLessonToAgenda(id) }
    expect(data.allTasks).toHaveLength(total)
    expect(status()['t-prep']).toBe('pending')
  })
})

describe('desfazer na store', () => {
  it('restaura exatamente a mesma ocorrência e atualiza o calendário', async () => {
    const data = await setup()
    const agenda = useAgendaStore()
    const id = mondayId()
    const original = JSON.stringify(pick(id))
    data.removeLessonFromAgenda(id)
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    expect(JSON.stringify(pick(id))).toBe(original)
    expect('agendaRemoval' in pick(id)).toBe(false)
    expect(visible().filter((l) => l.id === id)).toHaveLength(1)
    expect(lessonsForDay(agenda.lessonsByDay, pick(id).start).map((l) => l.id)).toContain(id)
  })

  it('não desfaz duas vezes', async () => {
    const data = await setup()
    const id = mondayId()
    data.removeLessonFromAgenda(id)
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
    const before = snapshot()
    expect(data.restoreLessonToAgenda(id)).toMatchObject({ ok: false, error: 'not_removed' })
    expect(snapshot()).toBe(before)
  })

  it('conflito surgido depois da remoção: a aula continua removida e nada muda', async () => {
    const data = await setup()
    const id = mondayId()
    data.removeLessonFromAgenda(id)
    data.allLessons = [...all(), lessonAt('ocupa', 'joana', pick(id).start, { durationMinutes: 60 })]
    const before = snapshot()
    const result = data.restoreLessonToAgenda(id)
    expect(result).toMatchObject({ ok: false, error: 'conflict' })
    expect(snapshot()).toBe(before)
    expect(pick(id).agendaRemoval).toBeDefined()
  })

  it('usa a mesma instância de armazenamento: o índice do calendário vem da lista substituída', async () => {
    const data = await setup()
    const agenda = useAgendaStore()
    const before = agenda.lessonsByDay
    data.removeLessonFromAgenda(mondayId())
    expect(agenda.lessonsByDay).not.toBe(before)
    expect(indexLessonsByDay(visible()).size).toBe(agenda.lessonsByDay.size)
  })
})

describe('aviso temporário com Desfazer', () => {
  it('remove, fecha o painel e mostra "Aula removida da agenda." com a ação Desfazer', async () => {
    await setup()
    const ui = useUiStore()
    const toast = useToastStore()
    ui.openLessonId = mondayId()
    expect(removeWithUndo(mondayId())).toBe(true)
    expect(ui.openLessonId).toBeNull()
    expect(toast.current).toMatchObject({ message: 'Aula removida da agenda.', tone: 'info', action: { label: 'Desfazer' } })
  })

  it('desfazer pelo aviso restaura a aula sem depender de nenhum componente', async () => {
    const data = await setup()
    const toast = useToastStore()
    const id = mondayId()
    removeWithUndo(id)
    toast.runAction() // nenhum painel montado: só as stores
    expect(visible().some((l) => l.id === id)).toBe(true)
    expect(data.allLessons.find((l) => l.id === id)?.agendaRemoval).toBeUndefined()
    expect(toast.current).toMatchObject({ message: 'Aula restaurada na agenda.' })
    expect(toast.current?.action).toBeUndefined()
  })

  it('clique repetido em Desfazer executa uma só vez', async () => {
    const data = await setup()
    const toast = useToastStore()
    const id = mondayId()
    removeWithUndo(id)
    toast.runAction()
    const before = snapshot()
    toast.runAction()
    toast.runAction()
    expect(snapshot()).toBe(before)
    expect(visible().filter((l) => l.id === id)).toHaveLength(1)
    expect(data.allTasks.length).toBeGreaterThan(0)
  })

  it('o aviso some sozinho e a remoção continua registrada, sem restauração automática', async () => {
    const data = await setup()
    const toast = useToastStore()
    const id = mondayId()
    removeWithUndo(id)
    vi.advanceTimersByTime(TOAST_MS - 1)
    expect(toast.current).not.toBeNull()
    vi.advanceTimersByTime(2)
    expect(toast.current).toBeNull()
    expect(pick(id).agendaRemoval).toMatchObject({ previousStatus: 'scheduled' })
    expect(visible().some((l) => l.id === id)).toBe(false)
    const before = snapshot()
    toast.runAction() // já não há ação
    expect(snapshot()).toBe(before)
    data.extendHorizon()
    expect(pick(id).agendaRemoval).toBeDefined()
  })

  it('conflito ao desfazer: avisa o motivo e a aula continua removida', async () => {
    const data = await setup()
    const toast = useToastStore()
    const id = mondayId()
    removeWithUndo(id)
    data.allLessons = [...all(), lessonAt('ocupa', 'joana', pick(id).start, { durationMinutes: 60 })]
    toast.runAction()
    expect(toast.current?.tone).toBe('error')
    expect(toast.current?.message).toMatch(/Não foi possível desfazer: .*conflita com Joana Lima .*A aula continua removida da agenda\./)
    expect(pick(id).agendaRemoval).toBeDefined()
    expect(undoRemoval(id)).toBe(false)
  })

  it('remoção recusada mostra o motivo e não deixa ação de desfazer', async () => {
    await setup()
    const toast = useToastStore()
    expect(removeWithUndo('pedro-makeup')).toBe(false)
    expect(toast.current).toMatchObject({ tone: 'error', message: removalBlockMessage.makeup_of_cancelled })
    expect(toast.current?.action).toBeUndefined()
  })

  it('pausar mantém o aviso; novo aviso substitui o anterior; fechar um aviso antigo não fecha o novo', () => {
    const toast = useToastStore()
    const first = toast.show({ message: 'um' })
    vi.advanceTimersByTime(TOAST_MS - 1000)
    toast.pause()
    vi.advanceTimersByTime(60_000)
    expect(toast.current?.message).toBe('um')
    toast.resume()
    vi.advanceTimersByTime(TOAST_MS)
    expect(toast.current).toBeNull()
    const a = toast.show({ message: 'a' })
    const b = toast.show({ message: 'b' })
    toast.dismiss(a)
    expect(toast.current?.message).toBe('b')
    expect(first).toBeLessThan(a)
    toast.dismiss(b)
    expect(toast.current).toBeNull()
  })
})

describe('interface (renderização sem DOM)', () => {
  const html = async (component: object, props: object) => (await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia))).replace(/<!--.*?-->/g, '')

  it('mostra Remover da agenda só para aula agendada sem resultado', async () => {
    const data = await setup()
    const ok = await html(LessonRemoveActions, { lesson: pick(mondayId()) })
    expect(ok).toContain('Remover da agenda')
    expect(ok).toMatch(/sem virar cancelamento nem falta/)
    for (const l of [all().find((x) => x.status === 'completed')!, all().find((x) => x.status === 'cancelled')!, all().find((x) => x.status === 'student_absence')!]) {
      expect(await html(LessonRemoveActions, { lesson: l })).not.toContain('Remover da agenda')
    }
    data.allLessons = all().map((l) => (l.id === mondayId() ? { ...l, hasReport: true } : l))
    expect(await html(LessonRemoveActions, { lesson: pick(mondayId()) })).not.toContain('Remover da agenda')
  })

  it('reposição ligada a cancelamento mostra o motivo no lugar do botão', async () => {
    await setup()
    const out = await html(LessonRemoveActions, { lesson: pick('pedro-makeup') })
    expect(out).toContain('ligada a uma aula cancelada')
    expect(out).toContain('cancele-a')
    expect(out).not.toMatch(/<button[^>]*>\s*Remover da agenda/)
  })

  it('o aviso exibe a mensagem e o botão Desfazer', async () => {
    await setup()
    useToastStore().show({ message: 'Aula removida da agenda.', action: { label: 'Desfazer', run: () => {} } })
    const out = await html(ToastHost, {})
    expect(out).toContain('Aula removida da agenda.')
    expect(out).toContain('Desfazer')
    expect(out).toContain('role="status"')
    expect(out).toContain('aria-label="Fechar aviso"')
  })

  it('o aviso de erro é anunciado como alerta', async () => {
    await setup()
    useToastStore().show({ message: 'Falhou', tone: 'error' })
    expect(await html(ToastHost, {})).toContain('role="alert"')
  })
})

describe('histórico e regressão', () => {
  it('aulas anteriores e a janela futura continuam as mesmas após remover e desfazer', async () => {
    const data = await setup()
    const before = JSON.stringify(all())
    data.removeLessonFromAgenda(mondayId())
    data.restoreLessonToAgenda(mondayId())
    expect(JSON.stringify(all())).toBe(before)
    expect(addDaysKey(TODAY, 7)).toBe(MONDAY)
  })
})
