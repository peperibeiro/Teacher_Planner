// Regressões dos achados de ETAPA_03_AUDIT.md (Tarefa 11).
import { readFileSync } from 'node:fs'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { CLOCK_INTERVAL_MS, startClock } from '@/app/clock'
import { linkEditTarget } from '@/app/linkTarget'
import { closePanelsOnNavigation } from '@/app/panels'
import { routes } from '@/app/routes'
import { FOCUSABLE } from '@/components/focusable'
import { continuationPlacement, continuationsForDay, crossesMidnight, dayKey, indexLessonsByDay, placement } from '@/domain/calendar'
import { farConflicts, planHorizon } from '@/domain/horizon'
import { changePrice, priceOn } from '@/domain/price'
import { weeklyTotal } from '@/domain/studentList'
import { planPause, planResume, planSaveStudent, applyStudentPlan, type PlanContext, type StudentPlan } from '@/domain/studentPlan'
import { pausedPreviewText } from '@/domain/studentStatus'
import { studentFinance } from '@/domain/studentStats'
import { summarize } from '@/domain/summary'
import type { StudentDraft } from '@/domain/studentValidation'
import { clock } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import type { Lesson, Student } from '@/domain/types'
import { timeRange } from '@/features/calendar/labels'
import LessonDetailDrawer from '@/features/calendar/LessonDetailDrawer.vue'
import StudentPreview from '@/features/students/StudentPreview.vue'
import { useStudentForm } from '@/features/students/useStudentForm'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { ctxOf, draft, lessonAt, NOW } from '@/test/helpers'

// NOW = segunda, 21/12/2026, 10:00 em São Paulo.
const setClock = (d: Date) => vi.setSystemTime(new Date(d.getTime()))
beforeEach(() => {
  vi.useFakeTimers()
  setClock(NOW)
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

async function loaded() {
  const data = useDataStore()
  const promise = data.load()
  await vi.advanceTimersByTimeAsync(0)
  await promise
  return data
}

const run = (ctx: PlanContext, plan: StudentPlan): PlanContext => {
  expect(plan.ok).toBe(true)
  const next = applyStudentPlan(ctx.students, ctx.lessons, plan)
  return ctxOf(next.students, next.lessons, ctx.now)
}
const mondays = (over: Partial<StudentDraft> = {}) => draft({ slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 60 }], ...over })
const slot = (startTime: string, durationMinutes = 60, weekday = 1) => ({ slots: [{ weekday, startTime, durationMinutes }] })
/** Um aluno com aulas às segundas, 09:00 (a primeira em 28/12, pois a de hoje já passou). */
const base = () => run(ctxOf([], []), planSaveStudent(ctxOf([], []), mondays()))
const on = (ctx: PlanContext, key: string, studentId = 'student-1') => ctx.lessons.filter((l) => l.studentId === studentId && dayKey(l.start) === key)
const patch = (ctx: PlanContext, key: string, over: Partial<Lesson>) =>
  ctxOf(ctx.students, ctx.lessons.map((l) => (dayKey(l.start) === key ? { ...l, ...over } : l)), ctx.now)
const edit = (ctx: PlanContext, over: Partial<StudentDraft>, opts: { priceFrom?: string } = {}) =>
  planSaveStudent(ctx, mondays(over), { id: 'student-1', ...opts })

function render(component: object, props: Record<string, unknown>) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const app = createSSRApp({ render: () => h(component, props) })
  app.use(router)
  const context: { teleports?: Record<string, string> } = {}
  return renderToString(app, context).then((html) => html + Object.values(context.teleports ?? {}).join(''))
}

describe('A-02: relógio atual', () => {
  const mariaToday = (data: ReturnType<typeof useDataStore>) => data.lessons.find((l) => l.studentId === 'maria' && dayKey(l.start) === '2026-12-21')

  it('pausar depois que a aula começou não a remove, mesmo sem o relógio reativo ter andado', async () => {
    setClock(spDate(2026, 11, 21, 8, 0))
    const data = await loaded()
    const lesson = mariaToday(data)!
    expect(data.previewPause('maria', '2026-12-21', { withdrawRegular: true }).toRemove).toContain(lesson)
    setClock(spDate(2026, 11, 21, 11, 0))
    expect(data.previewPause('maria', '2026-12-21', { withdrawRegular: true }).toRemove).not.toContain(lesson)
    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    expect(mariaToday(data)).toBe(lesson)
    expect(clock(data.now)).toBe('11:00')
  })

  it('mudar o horário e reativar também usam a hora da operação', async () => {
    setClock(spDate(2026, 11, 21, 8, 0))
    const data = await loaded()
    const lesson = mariaToday(data)!
    setClock(spDate(2026, 11, 21, 11, 0))
    const m = data.studentsById.maria!
    data.saveStudent(draft({ name: m.name, startDate: m.schedule.startDate, ...slot('08:30') }), { id: 'maria' })
    expect(mariaToday(data)).toBe(lesson)
    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    data.resumeStudent('maria', '2026-12-21')
    expect(data.lessons.filter((l) => l.studentId === 'maria' && dayKey(l.start) === '2026-12-21')).toEqual([lesson])
  })

  it('na virada do dia, "hoje" e a janela de 90 dias avançam; a prévia antiga é descartada', async () => {
    setClock(spDate(2026, 11, 21, 23, 59))
    const data = await loaded()
    const agenda = useAgendaStore()
    const scope = effectScope()
    const form = scope.run(() => useStudentForm(data.studentsById.maria!))!
    form.preview()
    const last = () => dayKey(data.lessons.at(-1)!.start)
    const before = last()
    setClock(spDate(2026, 11, 28, 0, 1))
    expect(form.save()).toBeNull()
    expect(form.dayChanged.value).toBe(true)
    expect(dayKey(data.now)).toBe('2026-12-28')
    expect(dayKey(agenda.selected)).toBe('2026-12-28')
    expect(last() > before).toBe(true)
    scope.stop()
  })

  it('o relógio atualiza por intervalo, foco e visibilidade, sem duplicar, e é encerrado', () => {
    const win = new EventTarget()
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' })
    const tick = vi.fn()
    startClock(tick, { win, doc })
    const stop = startClock(tick, { win, doc }) // reinício: não soma timers nem listeners
    tick.mockClear()
    vi.advanceTimersByTime(CLOCK_INTERVAL_MS)
    expect(tick).toHaveBeenCalledTimes(1)
    win.dispatchEvent(new Event('focus'))
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(tick).toHaveBeenCalledTimes(3)
    doc.visibilityState = 'hidden'
    doc.dispatchEvent(new Event('visibilitychange'))
    expect(tick).toHaveBeenCalledTimes(3)
    stop()
    vi.advanceTimersByTime(CLOCK_INTERVAL_MS * 3)
    win.dispatchEvent(new Event('focus'))
    expect(tick).toHaveBeenCalledTimes(3)
  })
})

describe('A-01: cancelada protege aluno + data + hora de início', () => {
  const cancelled = () => patch(base(), '2026-12-28', { status: 'cancelled' })

  it('mudar só a duração não recria a aula', () => {
    const ctx = run(cancelled(), edit(cancelled(), slot('09:00', 90)))
    expect(on(ctx, '2026-12-28').map((l) => [l.status, l.durationMinutes])).toEqual([['cancelled', 60]])
    expect(on(ctx, '2027-01-04')[0]!.durationMinutes).toBe(90)
  })

  it('outro horário gera nova aula; voltar às 09:00 mantém a proteção', () => {
    const moved = run(cancelled(), edit(cancelled(), slot('15:00')))
    expect(on(moved, '2026-12-28').map((l) => [clock(l.start), l.status])).toEqual([['09:00', 'cancelled'], ['15:00', 'scheduled']])
    const back = run(moved, edit(moved, slot('09:00', 30)))
    expect(on(back, '2026-12-28').map((l) => [clock(l.start), l.status])).toEqual([['09:00', 'cancelled']])
  })

  it('não bloqueia outro aluno no mesmo instante', () => {
    const ctx = patch(run(ctxOf([], []), planSaveStudent(ctxOf([], []), mondays({ endDate: '2026-12-28' }))), '2026-12-28', { status: 'cancelled' })
    const other = run(ctx, planSaveStudent(ctx, mondays({ name: 'Outro' })))
    expect(on(other, '2026-12-28', 'student-2')).toHaveLength(1)
  })
})

describe('A-03: valor congelado por aula', () => {
  const prices = (ctx: PlanContext) => ctx.lessons.slice(0, 3).map((l) => l.priceCents)

  it('vigência hoje altera só as futuras agendadas e sem histórico', () => {
    let ctx = base()
    ctx = patch(ctx, '2026-12-28', { status: 'cancelled' })
    ctx = patch(ctx, '2027-01-04', { hasReport: true })
    ctx = patch(ctx, '2027-01-11', { status: 'student_absence' })
    ctx = ctxOf(ctx.students, [lessonAt('old', 'student-1', spDate(2026, 11, 14, 9), { status: 'completed' }), lessonAt('mk', 'student-1', spDate(2027, 0, 5, 9), { kind: 'makeup', makeupForId: 'old', priceCents: 0 }), ...ctx.lessons])
    const next = run(ctx, edit(ctx, { priceCents: 10_000 }))
    for (const key of ['2026-12-14', '2026-12-28', '2027-01-04', '2027-01-11']) expect(on(next, key)[0]!.priceCents).toBe(8000)
    expect(on(next, '2027-01-05')[0]!.priceCents).toBe(0)
    expect(on(next, '2027-01-18')[0]!.priceCents).toBe(10_000)
  })

  it('vigência futura mantém o valor até a data, inclusive em aulas geradas depois', () => {
    const next = run(base(), edit(base(), { priceCents: 10_000 }, { priceFrom: '2027-01-04' }))
    expect(prices(next)).toEqual([8000, 10_000, 10_000])
    const student = next.students[0]!
    expect([priceOn(student, '2026-12-28'), priceOn(student, '2027-01-04')]).toEqual([8000, 10_000])
    // Regerar as aulas (pausa e retorno) consulta o valor vigente em cada data.
    const paused = run(next, planPause(next, 'student-1', '2026-12-21', { withdrawRegular: true }))
    expect(prices(run(paused, planResume(paused, 'student-1', '2026-12-21')))).toEqual([8000, 10_000, 10_000])
  })

  it('editar outra coisa não antecipa a mudança programada; escolher hoje antecipa', () => {
    const next = run(base(), edit(base(), { priceCents: 10_000 }, { priceFrom: '2027-01-04' }))
    const renamed = run(next, edit(next, { name: 'Outro nome', priceCents: 10_000 }))
    expect(prices(renamed)).toEqual([8000, 10_000, 10_000])
    expect(prices(run(next, edit(next, { priceCents: 10_000 }, { priceFrom: '2026-12-21' })))).toEqual([10_000, 10_000, 10_000])
    expect(prices(run(next, edit(next, { priceCents: 8000 })))).toEqual([8000, 8000, 8000])
  })

  it('mudar horário e valor juntos só conta como reprecificada a aula que continua', () => {
    const plan = edit(base(), { priceCents: 10_000, ...slot('15:00') })
    expect(plan.toReprice).toEqual([])
    expect(plan.toCreate.every((l) => l.priceCents === 10_000)).toBe(true)
  })

  it('previsto da Home e do perfil usam o valor de cada aula; reposição não soma', () => {
    const student = base().students[0]!
    const list = [
      lessonAt('p', 'student-1', spDate(2026, 11, 7, 9), { status: 'completed', priceCents: 8000 }),
      lessonAt('f', 'student-1', spDate(2026, 11, 28, 9), { priceCents: 10_000 }),
      lessonAt('r', 'student-1', spDate(2026, 11, 29, 9), { kind: 'makeup', priceCents: 0 }),
    ]
    expect(summarize({ lessons: list, tasks: [], now: NOW }).forecast).toBe(180)
    expect(studentFinance({ ...student, priceCents: 99_999 }, list, NOW).monthEstimateCents).toBe(10_000)
  })

  it('o histórico de vigências descarta mudanças posteriores e repetições', () => {
    const history = changePrice({ priceCents: 8000 }, 10_000, '2027-02-01')
    expect(changePrice({ priceCents: 10_000, priceHistory: history }, 9000, '2027-01-01').map((p) => p.priceCents)).toEqual([8000, 9000])
    expect(changePrice({ priceCents: 10_000, priceHistory: history }, 8000, '2026-12-21')).toHaveLength(1)
  })
})

describe('M-01: reposição no instante da aula regular', () => {
  const withMakeup = () => {
    const ctx = base()
    return ctxOf(ctx.students, [...ctx.lessons, lessonAt('mk', 'student-1', spDate(2026, 11, 29, 9), { kind: 'makeup', priceCents: 0 })])
  }

  it('mantém a reposição, não duplica, salva e avisa na prévia', async () => {
    const ctx = withMakeup()
    const plan = edit(ctx, slot('09:00', 60, 2))
    expect(plan.ok).toBe(true)
    expect(plan.skippedByMakeup.map((l) => dayKey(l.start))).toEqual(['2026-12-29'])
    const next = run(ctx, plan)
    expect(on(next, '2026-12-29').map((l) => l.id)).toEqual(['mk'])
    const html = await render(StudentPreview, { plan, studentsById: {}, today: '2026-12-21' })
    expect(html).toContain('A aula regular não foi criada porque já existe uma reposição neste horário.')
  })

  it('sobreposição parcial continua bloqueando', () => {
    expect(edit(withMakeup(), slot('08:30', 60, 2)).ok).toBe(false)
  })
})

describe('M-02: horizonte parcial e conflitos além de 90 dias', () => {
  const late = (name: string) => mondays({ name, startDate: '2027-06-07' })

  it('recorrências que só começam depois da janela já são conferidas no cadastro', () => {
    const first = run(ctxOf([], []), planSaveStudent(ctxOf([], []), late('A')))
    expect(first.lessons).toEqual([])
    const plan = planSaveStudent(first, late('B'))
    expect(plan.ok).toBe(false)
    expect(plan.conflicts.map((c) => dayKey(c.candidate.start))).toEqual(['2027-06-07'])
  })

  it('dois horários do mesmo aluno que só se sobrepõem depois da janela também bloqueiam', () => {
    const plan = planSaveStudent(ctxOf([], []), late('A'))
    expect(plan.ok).toBe(true)
    const two = planSaveStudent(ctxOf([], []), draft({ startDate: '2027-06-07', slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 60 }, { weekday: 1, startTime: '09:30', durationMinutes: 30 }] }))
    expect(two.ok).toBe(false)
    expect(two.conflicts).toHaveLength(1)
  })

  it('não acusa recorrências que não se encontram no tempo nem aluno pausado', () => {
    const a = run(ctxOf([], []), planSaveStudent(ctxOf([], []), mondays({ name: 'A', endDate: '2027-05-31' }))).students[0]!
    const b: Student = { ...planSaveStudent(ctxOf([], []), late('B')).student, id: 'b' }
    expect(farConflicts(b, [a], NOW)).toEqual([])
    const paused: Student = { ...a, schedule: { ...a.schedule, endDate: undefined }, status: 'paused', pauses: [{ from: '2027-01-01' }] }
    expect(farConflicts(b, [paused], NOW)).toEqual([])
  })

  it('cria o que não conflita e informa cada ocorrência recusada', () => {
    const student = base().students[0]!
    const blocker = lessonAt('x', 'outro', spDate(2026, 11, 28, 9), { durationMinutes: 60 })
    const result = planHorizon([student], [blocker], NOW)
    expect(result.conflicts.map((c) => dayKey(c.candidate.start))).toEqual(['2026-12-28'])
    expect(result.lessons.filter((l) => l.studentId === 'student-1')).toHaveLength(11)
    expect(planHorizon([student], result.lessons, NOW).lessons).toBe(result.lessons)
  })

  it('a store expõe os conflitos e os limpa quando o horário é liberado', async () => {
    const data = await loaded()
    const blocker = lessonAt('x', 'outro', spDate(2026, 11, 24, 9), { durationMinutes: 60 })
    data.allLessons = [...data.lessons.filter((l) => !(l.studentId === 'maria' && dayKey(l.start) === '2026-12-24')), blocker]
    data.extendHorizon()
    expect(data.horizonConflicts).toHaveLength(1)
    data.allLessons = data.lessons.filter((l) => l !== blocker)
    data.extendHorizon()
    expect(data.horizonConflicts).toEqual([])
    expect(data.lessons.some((l) => l.studentId === 'maria' && dayKey(l.start) === '2026-12-24')).toBe(true)
  })

  it('conflito antigo não impede salvar o nome', () => {
    const ctx = base()
    const lessons = [...ctx.lessons.filter((l) => dayKey(l.start) !== '2026-12-28'), lessonAt('x', 'outro', spDate(2026, 11, 28, 9))]
    const plan = edit(ctxOf(ctx.students, lessons), { name: 'Novo nome' })
    expect(plan).toMatchObject({ ok: true, toCreate: [] })
    expect(plan.unscheduled).toHaveLength(1)
  })
})

describe('M-03: painéis fecham ao navegar', () => {
  it('fecha na navegação interna e no Voltar', async () => {
    vi.useRealTimers()
    const router = createRouter({ history: createMemoryHistory(), routes })
    const ui = useUiStore()
    closePanelsOnNavigation(router, ui.closePanels)
    const open = () => { ui.openLessonId = 'a'; ui.openTaskId = 'b'; ui.notificationsOpen = true }
    const closed = () => expect([ui.openLessonId, ui.openTaskId, ui.notificationsOpen]).toEqual([null, null, false])
    await router.push('/')
    await router.push('/alunos')
    open()
    await router.push('/calendario')
    closed()
    open()
    const done = new Promise<void>((resolve) => { const off = router.afterEach(() => { off(); resolve() }) })
    router.back()
    await done
    expect(router.currentRoute.value.path).toBe('/alunos')
    closed()
  })
})

describe('ajustes de interface e validação', () => {
  it('B-01: o erro da data da mudança é entregue ao próprio campo', () => {
    const source = readFileSync(new URL('../features/students/StudentForm.vue', import.meta.url), 'utf8')
    expect(source).toContain('label="Data da mudança" :error="errors.applyDate"')
  })

  it('B-02: o detalhe da aula oferece "Cadastrar link" para o campo certo', async () => {
    const student = base().students[0]!
    const html = await render(LessonDetailDrawer, { lesson: lessonAt('x', student.id, NOW), student })
    expect(html).toContain('/alunos/student-1/editar?origem=perfil&amp;campo=meet')
    expect(html).toContain('/alunos/student-1/editar?origem=perfil&amp;campo=drive')
    expect(linkEditTarget('a', 'drive').query.campo).toBe('drive')
  })

  it('B-03: o texto distingue pausa futura de pausa em vigor', () => {
    const student = base().students[0]!
    const paused = (from: string): Student => ({ ...student, status: 'paused', pauses: [{ from }] })
    expect(pausedPreviewText(paused('2027-01-04'), '2026-12-21')).toContain('anteriores a essa data já são verificados agora')
    expect(pausedPreviewText(paused('2026-12-01'), '2026-12-21')).toContain('verificados na reativação')
  })

  it('B-04: aula que cruza a meia-noite continua no dia seguinte, sem virar outra aula', () => {
    const night = lessonAt('n', 'a', spDate(2026, 11, 27, 23, 30), { durationMinutes: 90 }) // domingo
    const index = indexLessonsByDay([night])
    expect(crossesMidnight(night)).toBe(true)
    expect(timeRange(night)).toBe('23:30–01:00 (+1 dia)')
    expect(placement(night)).toEqual({ startSlot: 47, spanSlots: 1 })
    expect(continuationsForDay(index, spDate(2026, 11, 28))).toEqual([night])
    expect(continuationPlacement(night)).toEqual({ startSlot: 0, spanSlots: 2 })
    expect(index.has('2026-12-28')).toBe(false)
    expect(crossesMidnight(lessonAt('m', 'a', spDate(2026, 11, 27, 23, 0), { durationMinutes: 60 }))).toBe(false)
  })

  it('B-05: resumo semanal', () => {
    expect(weeklyTotal(Array(4).fill({ durationMinutes: 30 }))).toBe('4 encontros por semana, 120 min')
    expect(weeklyTotal([])).toBe('')
  })

  it('B-06: id inexistente e datas inválidas não alteram nada', () => {
    const ctx = base()
    expect(() => planSaveStudent(ctx, mondays(), { id: 'nao-existe' })).toThrow('Aluno não encontrado')
    expect(() => edit(ctx, {}, { priceFrom: '2026-02-30' })).toThrow('Data inválida')
    expect(planPause(ctx, 'student-1', 'ontem', { withdrawRegular: true })).toMatchObject({ ok: false, blocked: 'invalid_date' })
    expect(planResume(ctx, 'student-1', '')).toMatchObject({ ok: false, blocked: 'invalid_date' })
    expect(FOCUSABLE).toContain('select:not([disabled])')
    expect(FOCUSABLE).toContain('textarea:not([disabled])')
  })
})
