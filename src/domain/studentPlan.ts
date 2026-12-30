import { dayKey, indexLessonsByDay, type LessonIndex } from './calendar'
import { planAgendaRestore } from './agendaRemoval'
import { detectConflicts, splitByConflict, type Conflict } from './conflicts'
import { addDaysKey, isValidKey, maxKey, type DateKey } from './dateKey'
import { farConflicts } from './horizon'
import { blockedPeriods, overlapsPause } from './pauses'
import { changePrice, isHourly, lessonPrice, periodOn, priceOn } from './price'
import { setBilling } from './billing'
import { applyPlan, heldInstants, HORIZON_DAYS, isEditableFuture, makeupOrigins, planReconcile, planReprice, type ReconcilePlan } from './reconcile'
import { applyScheduleChange, DURATION_ERROR, generateOccurrences, openSlots, refusedDurations, slotKey } from './schedule'
import type { StudentDraft } from './studentValidation'
import type { Lesson, Student, Task } from './types'

export interface PlanContext {
  students: readonly Student[]
  lessons: readonly Lesson[]
  /** Índice por dia das aulas NÃO canceladas (cancelada não bloqueia horário). Reutilizado entre chamadas. */
  activeIndex: LessonIndex
  now: Date
}

export type ScheduleApply = { mode: 'from_now' } | { mode: 'from_date'; date: DateKey }

/** Motivo pelo qual uma pausa ou reativação não pode ser feita agora. */
export type PlanBlock = 'already_paused' | 'already_active' | 'before_return' | 'invalid_date' | 'lessons_in_pause' | 'archived' | 'not_archived'

export interface StudentPlan extends ReconcilePlan {
  student: Student
  conflicts: Conflict[]
  /** Conflitos que já existiam, numa edição que não mexe na programação: não impedem salvar, mas a aula fica de fora. */
  unscheduled: Conflict[]
  /** Aulas já geradas que mudam de valor (cópias com o valor novo). */
  toReprice: Lesson[]
  /** Data a partir da qual o novo valor vale; ausente quando o valor não muda. */
  priceFrom?: DateKey
  /** Sem conflitos: pode ser aplicado. */
  ok: boolean
  isNew: boolean
  scheduleChanged: boolean
  /** Data a partir da qual a mudança vale. */
  effectiveFrom: DateKey
  /** Preenchido quando a ação não se aplica à situação atual do aluno (então `ok` é falso e nada muda). */
  blocked?: PlanBlock
  /** Pausa recusada: aulas agendadas no período, que precisam ser resolvidas antes. */
  pauseLessons?: Lesson[]
  /** Restauração de arquivado: aulas retiradas pelo arquivamento que voltam, e as tarefas com elas. */
  restored?: Lesson[]
  tasks?: Task[]
}

const blockedPlan = (student: Student, blocked: PlanBlock, effectiveFrom: DateKey): StudentPlan =>
  ({ toCreate: [], toRemove: [], preserved: [], skippedByMakeup: [], toReprice: [], unscheduled: [], student, conflicts: [], ok: false, isNew: false, scheduleChanged: false, effectiveFrom, blocked })

function findStudent(ctx: PlanContext, id: string): Student {
  const found = ctx.students.find((s) => s.id === id)
  if (!found) throw new Error(`Aluno não encontrado: ${id}`)
  return found
}

/** Gera um índice de aulas ativas a partir de uma lista (para a store e para testes). */
export const activeIndexOf = (lessons: readonly Lesson[]): LessonIndex => indexLessonsByDay(lessons.filter((l) => l.status !== 'cancelled' && !l.agendaRemoval))

export function nextStudentId(students: readonly Student[]): string {
  const max = students.reduce((n, s) => Math.max(n, Number(/^student-(\d+)$/.exec(s.id)?.[1] ?? 0)), 0)
  return `student-${max + 1}`
}

type Extra = Pick<StudentPlan, 'isNew' | 'scheduleChanged' | 'effectiveFrom'>

/**
 * Aulas já conhecidas depois da janela (reposições e ocorrências alteradas individualmente, de qualquer aluno) contra a
 * programação deste aluno nas datas em volta delas. Não gera nada além dos dias consultados.
 */
function knownFarConflicts(ctx: PlanContext, student: Student, removing: ReadonlySet<string>): Conflict[] {
  const limit = addDaysKey(dayKey(ctx.now), HORIZON_DAYS)
  const ids = new Set(ctx.lessons.map((l) => l.id))
  const held = new Set(ctx.lessons.filter((l) => l.studentId === student.id && !removing.has(l.id)).flatMap(heldInstants))
  return ctx.lessons
    .filter((l) => l.status !== 'cancelled' && !l.agendaRemoval && !removing.has(l.id) && dayKey(l.start) >= limit)
    .flatMap((l) => {
      const key = dayKey(l.start)
      const pending = generateOccurrences(student.id, student.schedule, { from: addDaysKey(key, -1), to: addDaysKey(key, 1) }, blockedPeriods(student))
        .filter((o) => dayKey(o.start) > limit && !ids.has(o.id) && !held.has(o.start.getTime()))
        .map((o): Lesson => ({ ...o, ...lessonPrice(student, dayKey(o.start), o.durationMinutes) }))
      return detectConflicts(pending, indexLessonsByDay([l]))
    })
}

/** Conflitos dentro da janela (aulas) e depois dela (aulas conhecidas e programações). Qualquer um impede salvar. */
const withConflicts = (ctx: PlanContext, student: Student, plan: ReconcilePlan, extra: Extra): StudentPlan => {
  const removing = new Set(plan.toRemove.map((l) => l.id))
  const near = detectConflicts(plan.toCreate, ctx.activeIndex, removing)
  // Um par de horários já apontado dentro da janela não é repetido com a data de depois dela.
  const reported = new Set(near.map((c) => `${c.candidate.ruleId}|${c.other.studentId}`))
  const known = knownFarConflicts(ctx, student, removing)
  for (const c of near) reported.add(`${c.candidate.ruleId}|${c.other.studentId}`)
  const exact = known.filter((c) => !reported.has(`${c.candidate.ruleId}|${c.other.studentId}`))
  for (const c of exact) reported.add(`${c.candidate.ruleId}|${c.other.studentId}`)
  const conflicts = [...near, ...exact, ...farConflicts(student, ctx.students, ctx.now).filter((c) => !reported.has(`${c.candidate.ruleId}|${c.other.studentId}`))]
  return { ...plan, ...extra, student, conflicts, unscheduled: [], toReprice: [], ok: conflicts.length === 0 }
}

function assertDate(key: string) {
  if (!isValidKey(key)) throw new Error(`Data inválida: ${key}`)
}

/** Plano de cadastro ou edição. Puro: não altera nada; serve à prévia e ao salvamento. */
export function planSaveStudent(ctx: PlanContext, draft: StudentDraft, opts: { id?: string; apply?: ScheduleApply; priceFrom?: DateKey } = {}): StudentPlan {
  const todayKey = dayKey(ctx.now)
  if (opts.apply?.mode === 'from_date') assertDate(opts.apply.date)
  if (opts.priceFrom !== undefined) assertDate(opts.priceFrom)
  // Um id que não existe é erro: nunca vira um cadastro novo em silêncio.
  const old = opts.id !== undefined ? findStudent(ctx, opts.id) : undefined
  const id = old?.id ?? nextStudentId(ctx.students)
  if (old?.archive) return blockedPlan(old, 'archived', todayKey)
  const wanted = draft.slots.map((s) => ({ ...s }))
  const oldSlots = old ? openSlots(old.schedule) : []
  if (refusedDurations(wanted, oldSlots).size) throw new Error(DURATION_ERROR)
  const sameSlots = !!old && oldSlots.length === wanted.length && [...oldSlots.map(slotKey)].sort().join() === [...wanted.map(slotKey)].sort().join()
  const chosen = opts.apply?.mode === 'from_date' ? maxKey(opts.apply.date, todayKey) : undefined
  // Mesmos horários só contam como mudança se a data escolhida antecipa algo que ainda ia começar ou terminar.
  const anticipates = chosen !== undefined && !!old?.schedule.slots.some((s) => (s.validUntil ? s.validUntil >= chosen : !!s.validFrom && s.validFrom > chosen))
  const changed = !!old && (!sameSlots || anticipates)
  const effectiveFrom = changed ? (chosen ?? todayKey) : todayKey
  const slots = !old
    ? wanted.map((s, i) => ({ ...s, id: `slot-${i + 1}` }))
    : !changed ? old.schedule.slots : applyScheduleChange(old.schedule, wanted, effectiveFrom)
  // O valor muda se o número é outro ou se a data escolhida antecipa uma mudança já programada.
  const priceDate = maxKey(opts.priceFrom ?? todayKey, todayKey)
  // Cadastro antigo sem modelo continua sem modelo enquanto for fixo.
  const priceModel = old && !old.priceModel && draft.priceModel === 'fixed' ? undefined : draft.priceModel ?? old?.priceModel
  const priceChanged = !!old && (draft.priceCents !== old.priceCents || isHourly(priceModel) !== isHourly(old.priceModel)
    || (opts.priceFrom !== undefined && (priceOn(old, priceDate) !== draft.priceCents || isHourly(periodOn(old, priceDate).model) !== isHourly(priceModel))))
  // Aluno novo fora do controle fica fora desde sempre; na edição, a partir de agora.
  const billingOff = draft.billing === undefined ? old?.billingOff : setBilling(old?.billingOff, draft.billing, old ? ctx.now.getTime() : 0)
  const student: Student = {
    priceHistory: priceChanged ? changePrice(old, draft.priceCents, priceDate, priceModel) : old?.priceHistory,
    id, name: draft.name, level: draft.level, age: draft.age, objective: draft.objective, notes: draft.notes, colorKey: draft.colorKey,
    priceCents: draft.priceCents, priceModel, billingOff, meetUrl: draft.meetUrl, driveUrl: draft.driveUrl, absencePolicy: draft.absencePolicy,
    status: old?.status ?? 'active', pauses: old?.pauses ?? [], archivedPeriods: old?.archivedPeriods, schedule: { startDate: draft.startDate, endDate: draft.endDate, slots },
  }
  // A data escolhida vale para os horários. Se o período também mudou, as aulas são revistas desde hoje; senão,
  // as anteriores a essa data ficariam fora do novo período. A vigência dos horários preserva o que valia antes.
  const periodChanged = !!old && (old.schedule.startDate !== draft.startDate || old.schedule.endDate !== draft.endDate)
  const plan = planReconcile({ student, lessons: ctx.lessons, now: ctx.now, effectiveFrom: periodChanged ? todayKey : effectiveFrom })
  const removed = new Set(plan.toRemove.map((l) => l.id))
  const toReprice = priceChanged ? planReprice(student, ctx.lessons, ctx.now, priceDate).filter((l) => !removed.has(l.id)) : []
  const price = { toReprice, priceFrom: priceChanged ? priceDate : undefined }
  const base = { isNew: !old, scheduleChanged: changed, effectiveFrom }
  if (!old || changed || periodChanged) return { ...withConflicts(ctx, student, plan, base), ...price }
  // Editar nome, valor ou links não pode ficar preso a um conflito que já existia.
  const split = splitByConflict(plan.toCreate, ctx.activeIndex, new Set(plan.toRemove.map((l) => l.id)))
  return { ...plan, ...base, ...price, toCreate: split.free, student, conflicts: [], unscheduled: split.conflicts, ok: true }
}

export interface PauseOptions { withdrawRegular?: boolean }

/** Retorno ainda por vir (dia seguinte ao fim da pausa mais distante). Uma nova pausa não pode começar antes dele. */
export function scheduledReturn(student: Student, today: DateKey): DateKey | undefined {
  const end = student.pauses.flatMap((p) => (p.to !== undefined && p.to >= today ? [p.to] : [])).sort().at(-1)
  return end && addDaysKey(end, 1)
}

/**
 * Pausa a partir de `fromKey`. Nada é cancelado, removido ou movido automaticamente: enquanto houver aula agendada
 * que ainda não começou e toque o período, a pausa é recusada (`pauseLessons`).
 * `withdrawRegular` é o pedido explícito de retirar as ocorrências regulares ainda intocadas (não são recuperadas dentro do período pausado; a reativação só gera a partir do retorno);
 * reposições, aulas alteradas individualmente e com relatório continuam impedindo.
 */
export function planPause(ctx: PlanContext, id: string, fromKey: DateKey, opts: PauseOptions = {}): StudentPlan {
  const old = findStudent(ctx, id)
  if (!isValidKey(fromKey)) return blockedPlan(old, 'invalid_date', dayKey(ctx.now))
  const from = maxKey(fromKey, dayKey(ctx.now))
  if (old.archive) return blockedPlan(old, 'archived', from)
  if (old.status === 'paused') return blockedPlan(old, 'already_paused', from)
  const returnsOn = scheduledReturn(old, dayKey(ctx.now))
  if (returnsOn && from < returnsOn) return blockedPlan(old, 'before_return', from)
  const pauseLessons = ctx.lessons
    .filter((l) => l.studentId === id && l.status === 'scheduled' && !l.agendaRemoval && l.start.getTime() > ctx.now.getTime() && overlapsPause(l, [{ from }]))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  const origins = makeupOrigins(ctx.lessons)
  const withdrawn = opts.withdrawRegular ? pauseLessons.filter((l) => isEditableFuture(l, ctx.now, origins)) : []
  const blocking = pauseLessons.filter((l) => !withdrawn.includes(l))
  if (blocking.length) return { ...blockedPlan(old, 'lessons_in_pause', from), pauseLessons: blocking }
  const student: Student = { ...old, status: 'paused', pauses: [...old.pauses, { from }] }
  const plan = planReconcile({ student, lessons: ctx.lessons, now: ctx.now, effectiveFrom: from })
  // Pausar só retira aulas: nunca há conflito a verificar.
  return { ...plan, toCreate: [], toRemove: withdrawn, skippedByMakeup: [], toReprice: [], unscheduled: [], student, conflicts: [], ok: true, isNew: false, scheduleChanged: false, effectiveFrom: from }
}

/** Reativa a partir de `returnKey`: usa a programação cadastrada e verifica conflitos antes de confirmar. */
export function planResume(ctx: PlanContext, id: string, returnKey: DateKey): StudentPlan {
  const old = findStudent(ctx, id)
  if (!isValidKey(returnKey)) return blockedPlan(old, 'invalid_date', dayKey(ctx.now))
  const back = maxKey(returnKey, dayKey(ctx.now))
  if (old.archive) return blockedPlan(old, 'archived', back)
  if (old.status === 'active') return blockedPlan(old, 'already_active', back)
  const pauses = old.pauses.flatMap((p) => {
    if (p.to !== undefined) return [p]
    return p.from >= back ? [] : [{ from: p.from, to: addDaysKey(back, -1) }]
  })
  const student: Student = { ...old, status: 'active', pauses }
  const plan = planReconcile({ student, lessons: ctx.lessons, now: ctx.now, effectiveFrom: back })
  return withConflicts(ctx, student, plan, { isNew: false, scheduleChanged: false, effectiveFrom: back })
}

/**
 * Restaura um arquivado com a situação que tinha (ativo ou pausado; pausas preservadas). Para quem estava ativo, voltam
 * à agenda as aulas retiradas pelo arquivamento que ainda não começaram e são da data de retorno em diante, e a
 * recorrência completa o que faltar. As anteriores e as remoções manuais continuam removidas. Pausado: nada volta.
 * Uma aula que voltaria em conflito impede a restauração inteira.
 */
export function planRestoreStudent(ctx: PlanContext, id: string, returnKey: DateKey, tasks: readonly Task[] = []): StudentPlan {
  const old = findStudent(ctx, id)
  const today = dayKey(ctx.now)
  if (!old.archive) return blockedPlan(old, 'not_archived', today)
  if (!isValidKey(returnKey)) return blockedPlan(old, 'invalid_date', today)
  const status = old.archive.previousStatus
  // Quem estava pausado volta já: quem decide quando as aulas voltam é a pausa.
  const back = status === 'paused' ? today : maxKey(returnKey, today)
  const eve = addDaysKey(back, -1)
  const archivedPeriods = (old.archivedPeriods ?? []).flatMap((p) => (p.from >= back ? [] : [{ from: p.from, to: p.to !== undefined && p.to < eve ? p.to : eve }]))
  const student: Student = { ...old, status, archivedPeriods }
  delete student.archive

  const students = ctx.students.map((s) => (s.id === id ? student : s))
  const candidates = status === 'paused' ? [] : ctx.lessons.filter((l) => l.studentId === id && l.agendaRemoval?.byArchive && l.start.getTime() > ctx.now.getTime() && dayKey(l.start) >= back)
  let lessons = ctx.lessons
  let nextTasks = [...tasks]
  const restored: Lesson[] = []
  const restoreConflicts: Conflict[] = []
  for (const candidate of candidates) {
    // Mesmas regras de desfazer uma remoção: pausa, programação e conflitos.
    const result = planAgendaRestore({ lessons, tasks: nextTasks, students }, candidate.id, ctx.now)
    if (result.ok) {
      lessons = result.lessons
      nextTasks = result.tasks
      restored.push(result.lesson)
    } else restoreConflicts.push(...result.conflicts) // pausa: continua removida, sem conflito
  }

  const restoredCtx: PlanContext = { ...ctx, students, lessons, activeIndex: activeIndexOf(lessons) }
  const reconciled = planReconcile({ student, lessons, now: ctx.now, effectiveFrom: back })
  const plan = withConflicts(restoredCtx, student, status === 'paused' ? { ...reconciled, toCreate: [] } : reconciled, { isNew: false, scheduleChanged: false, effectiveFrom: back })
  const conflicts = [...restoreConflicts, ...plan.conflicts]
  return { ...plan, conflicts, ok: conflicts.length === 0, restored, tasks: nextTasks }
}

/** Resultado final do plano aplicado às listas (novos arrays; nunca altera os originais). */
export function applyStudentPlan(students: readonly Student[], lessons: readonly Lesson[], plan: StudentPlan): { students: Student[]; lessons: Lesson[] } {
  const exists = students.some((s) => s.id === plan.student.id)
  const restored = new Map((plan.restored ?? []).map((l) => [l.id, l]))
  const current = restored.size ? lessons.map((l) => restored.get(l.id) ?? l) : lessons
  return { students: exists ? students.map((s) => (s.id === plan.student.id ? plan.student : s)) : [...students, plan.student], lessons: applyPlan(current, plan) }
}
