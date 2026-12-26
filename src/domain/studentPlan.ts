import { dayKey, indexLessonsByDay, type LessonIndex } from './calendar'
import { detectConflicts, splitByConflict, type Conflict } from './conflicts'
import { addDaysKey, isValidKey, maxKey, type DateKey } from './dateKey'
import { farConflicts } from './horizon'
import { changePrice, priceOn } from './price'
import { applyPlan, planReconcile, planReprice, type ReconcilePlan } from './reconcile'
import { applyScheduleChange, openSlots, slotKey } from './schedule'
import type { StudentDraft } from './studentValidation'
import type { Lesson, Student } from './types'

export interface PlanContext {
  students: readonly Student[]
  lessons: readonly Lesson[]
  /** Índice por dia das aulas NÃO canceladas (cancelada não bloqueia horário). Reutilizado entre chamadas. */
  activeIndex: LessonIndex
  now: Date
}

export type ScheduleApply = { mode: 'from_now' } | { mode: 'from_date'; date: DateKey }

/** Motivo pelo qual uma pausa ou reativação não pode ser feita agora. */
export type PlanBlock = 'already_paused' | 'already_active' | 'before_return' | 'invalid_date'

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

/** Conflitos dentro da janela (aulas) e depois dela (programações). Qualquer um impede salvar. */
const withConflicts = (ctx: PlanContext, student: Student, plan: ReconcilePlan, extra: Extra): StudentPlan => {
  const near = detectConflicts(plan.toCreate, ctx.activeIndex, new Set(plan.toRemove.map((l) => l.id)))
  // Um par de horários já apontado dentro da janela não é repetido com a data de depois dela.
  const reported = new Set(near.map((c) => `${c.candidate.ruleId}|${c.other.studentId}`))
  const conflicts = [...near, ...farConflicts(student, ctx.students, ctx.now).filter((c) => !reported.has(`${c.candidate.ruleId}|${c.other.studentId}`))]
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
  const wanted = draft.slots.map((s) => ({ ...s }))
  const oldSlots = old ? openSlots(old.schedule) : []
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
  const priceChanged = !!old && (draft.priceCents !== old.priceCents || (opts.priceFrom !== undefined && priceOn(old, priceDate) !== draft.priceCents))
  const student: Student = {
    priceHistory: priceChanged ? changePrice(old, draft.priceCents, priceDate) : old?.priceHistory,
    id, name: draft.name, level: draft.level, age: draft.age, objective: draft.objective, notes: draft.notes, colorKey: draft.colorKey,
    priceCents: draft.priceCents, meetUrl: draft.meetUrl, driveUrl: draft.driveUrl, absencePolicy: draft.absencePolicy,
    status: old?.status ?? 'active', pauses: old?.pauses ?? [], schedule: { startDate: draft.startDate, endDate: draft.endDate, slots },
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

/** Retorno ainda por vir (dia seguinte ao fim da pausa mais distante). Uma nova pausa não pode começar antes dele. */
export function scheduledReturn(student: Student, today: DateKey): DateKey | undefined {
  const end = student.pauses.flatMap((p) => (p.to !== undefined && p.to >= today ? [p.to] : [])).sort().at(-1)
  return end && addDaysKey(end, 1)
}

/** Pausa a partir de `fromKey`: remove só aulas futuras elegíveis; o restante do histórico é preservado. */
export function planPause(ctx: PlanContext, id: string, fromKey: DateKey): StudentPlan {
  const old = findStudent(ctx, id)
  if (!isValidKey(fromKey)) return blockedPlan(old, 'invalid_date', dayKey(ctx.now))
  const from = maxKey(fromKey, dayKey(ctx.now))
  if (old.status === 'paused') return blockedPlan(old, 'already_paused', from)
  const returnsOn = scheduledReturn(old, dayKey(ctx.now))
  if (returnsOn && from < returnsOn) return blockedPlan(old, 'before_return', from)
  const student: Student = { ...old, status: 'paused', pauses: [...old.pauses, { from }] }
  const plan = planReconcile({ student, lessons: ctx.lessons, now: ctx.now, effectiveFrom: from })
  // Pausar só retira aulas: nunca há conflito a verificar.
  return { ...plan, toCreate: [], skippedByMakeup: [], toReprice: [], unscheduled: [], student, conflicts: [], ok: true, isNew: false, scheduleChanged: false, effectiveFrom: from }
}

/** Reativa a partir de `returnKey`: usa a programação cadastrada e verifica conflitos antes de confirmar. */
export function planResume(ctx: PlanContext, id: string, returnKey: DateKey): StudentPlan {
  const old = findStudent(ctx, id)
  if (!isValidKey(returnKey)) return blockedPlan(old, 'invalid_date', dayKey(ctx.now))
  const back = maxKey(returnKey, dayKey(ctx.now))
  if (old.status === 'active') return blockedPlan(old, 'already_active', back)
  const pauses = old.pauses.flatMap((p) => {
    if (p.to !== undefined) return [p]
    return p.from >= back ? [] : [{ from: p.from, to: addDaysKey(back, -1) }]
  })
  const student: Student = { ...old, status: 'active', pauses }
  const plan = planReconcile({ student, lessons: ctx.lessons, now: ctx.now, effectiveFrom: back })
  return withConflicts(ctx, student, plan, { isNew: false, scheduleChanged: false, effectiveFrom: back })
}

/** Resultado final do plano aplicado às listas (novos arrays; nunca altera os originais). */
export function applyStudentPlan(students: readonly Student[], lessons: readonly Lesson[], plan: StudentPlan): { students: Student[]; lessons: Lesson[] } {
  const exists = students.some((s) => s.id === plan.student.id)
  return { students: exists ? students.map((s) => (s.id === plan.student.id ? plan.student : s)) : [...students, plan.student], lessons: applyPlan(lessons, plan) }
}
