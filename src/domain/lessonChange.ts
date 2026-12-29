// Alteração individual de data, horário e duração de UMA ocorrência. Regras puras: a programação semanal não muda.
// A identidade (`id` e `origin`) permanece; recusado, nada muda.
import { clock, dayKey, indexLessonsByDay } from './calendar'
import { detectConflicts, endMs, type Conflict } from './conflicts'
import { isOneOff } from './oneOff'
import { blockedPeriods, isArchivedFor, overlapsPause } from './pauses'
import { addDaysKey, isValidKey, parseKey, type DateKey } from './dateKey'
import { hourlyAmount, lessonPrice } from './price'
import { heldInstants } from './reconcile'
import { generateOccurrences, isValidDuration, isValidTime } from './schedule'
import { lessonTaskDescription, lessonTaskDueAt } from './tasks'
import { spDate } from './time'
import type { Lesson, Student, Task } from './types'

export interface LessonChangeInput {
  date: DateKey
  /** "HH:mm", em São Paulo. */
  time: string
  durationMinutes: number
  /** Exigido para corrigir uma aula concluída ou com falta. */
  confirmCorrection?: boolean
  /** Novo preço só desta aula (por hora se ela é por hora; senão, o valor da aula). Ausente = mantém. */
  priceCents?: number
}

export type LessonChangeError =
  | 'not_found' | 'cancelled' | 'invalid_date' | 'invalid_time' | 'invalid_duration' | 'unchanged' | 'not_ended' | 'past' | 'paused' | 'archived' | 'conflict' | 'confirmation_required' | 'invalid_price'

export type LessonChangeResult =
  | { ok: false; error: LessonChangeError; conflicts: Conflict[]; candidate?: Lesson }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; candidate: Lesson }

export const isChangeCorrection = (lesson: Pick<Lesson, 'status'>): boolean => lesson.status !== 'scheduled' && lesson.status !== 'cancelled'

/** O valor atual como campos do formulário. */
export const changeInputOf = (lesson: Lesson): LessonChangeInput => ({ date: dayKey(lesson.start), time: clock(lesson.start), durationMinutes: lesson.durationMinutes })

/**
 * Usada também ao desfazer uma remoção da agenda (sem `changed`: a aula restaurada já ocupa os próprios instantes).
 * Ocorrências das programações que ainda não viraram aula em volta da data (por exemplo, depois dos 90 dias).
 * Segue a regra do reconciliador sobre o que ele ainda criaria, com uma exceção: o horário NOVO da própria aula
 * não esconde a ocorrência regular que cai nele (senão a mudança faria essa aula sumir sem aviso).
 */
export function pendingOccurrences(students: readonly Student[], lessons: readonly Lesson[], date: DateKey, now: Date, changed?: Lesson): Lesson[] {
  const ids = new Set(lessons.map((l) => l.id))
  return students.flatMap((s) => {
    const held = new Set(lessons.filter((l) => l.studentId === s.id && l.id !== changed?.id).flatMap(heldInstants))
    // O horário de origem da própria aula continua ocupado por ela: ali não nasce outra.
    if (changed && changed.studentId === s.id && changed.ruleId !== undefined && changed.origin) held.add(changed.origin.start.getTime())
    return generateOccurrences(s.id, s.schedule, { from: addDaysKey(date, -1), to: addDaysKey(date, 1) }, blockedPeriods(s))
      .filter((o) => !ids.has(o.id) && o.start.getTime() > now.getTime() && !held.has(o.start.getTime()))
      .map((o): Lesson => ({ ...o, ...lessonPrice(s, dayKey(o.start), o.durationMinutes) }))
  })
}

export function planLessonChange(
  state: { lessons: Lesson[]; tasks: Task[]; students: readonly Student[] },
  id: string,
  input: LessonChangeInput,
  now: Date,
): LessonChangeResult {
  const { lessons, tasks, students } = state
  const refuse = (error: LessonChangeError, candidate?: Lesson, conflicts: Conflict[] = []): LessonChangeResult => ({ ok: false, error, candidate, conflicts })
  const target = lessons.find((l) => l.id === id)
  if (!target || target.agendaRemoval) return refuse('not_found') // removida da agenda: tratada como inexistente
  if (target.status === 'cancelled') return refuse('cancelled')
  if (!isValidKey(input.date)) return refuse('invalid_date')
  if (!isValidTime(input.time)) return refuse('invalid_time')
  // Manter a duração histórica da própria aula é permitido; só uma duração nova precisa estar na lista.
  if (input.durationMinutes !== target.durationMinutes && !isValidDuration(input.durationMinutes)) return refuse('invalid_duration')

  const [y, m, d] = parseKey(input.date)
  const [hour, minute] = input.time.split(':').map(Number)
  const start = spDate(y, m - 1, d, hour!, minute!)
  const newPrice = target.kind === 'makeup' || input.priceCents === (target.hourlyCents ?? target.priceCents) ? undefined : input.priceCents
  if (newPrice !== undefined && !(Number.isSafeInteger(newPrice) && newPrice > 0)) return refuse('invalid_price')
  if (start.getTime() === target.start.getTime() && input.durationMinutes === target.durationMinutes && newPrice === undefined) return refuse('unchanged')
  const candidate: Lesson = {
    ...target, start, durationMinutes: input.durationMinutes,
    // Preço por hora: a nova duração usa o mesmo valor por hora já registrado na aula.
    ...(target.hourlyCents !== undefined && target.kind !== 'makeup' ? { priceCents: hourlyAmount(target.hourlyCents, input.durationMinutes) } : {}),
  }
  if (newPrice !== undefined) {
    const value = target.hourlyCents === undefined ? { priceCents: newPrice } : { priceCents: hourlyAmount(newPrice, input.durationMinutes), hourlyCents: newPrice }
    Object.assign(candidate, value)
    candidate.priceChanges = [...(target.priceChanges ?? []), { at: now, from: { priceCents: target.priceCents, hourlyCents: target.hourlyCents }, to: value }]
  }
  // Aula avulsa não é exceção de nenhuma programação: não guarda origem.
  if (!isOneOff(target)) candidate.origin = target.origin ?? { start: target.start, durationMinutes: target.durationMinutes }
  else if (start.getTime() !== target.start.getTime()) candidate.movedFrom = target.movedFrom ?? target.start
  // Concluída e falta só existem em aula que já terminou (4A.1): a correção não pode levá-la para o futuro.
  if (isChangeCorrection(target) && endMs(candidate) > now.getTime()) return refuse('not_ended', candidate)

  // Aula agendada não ganha um início que já passou. Mudar só a duração de uma aula passada continua permitido.
  if (target.status === 'scheduled' && start.getTime() !== target.start.getTime() && start.getTime() <= now.getTime()) return refuse('past', candidate)
  const student = students.find((s) => s.id === target.studentId)
  if (target.status === 'scheduled' && start.getTime() > now.getTime() && student && isArchivedFor(student, candidate)) return refuse('archived', candidate)
  const pauses = student?.pauses ?? []
  if (target.status === 'scheduled' && start.getTime() > now.getTime() && overlapsPause(candidate, pauses)) return refuse('paused', candidate)

  const next = lessons.map((l) => (l === target ? candidate : l))
  // A própria ocorrência é ignorada pelo id; canceladas não bloqueiam.
  const agenda = [...next.filter((l) => l.status !== 'cancelled' && !l.agendaRemoval), ...pendingOccurrences(students, next, input.date, now, candidate)]
  const conflicts = detectConflicts([candidate], indexLessonsByDay(agenda))
  if (conflicts.length) return refuse('conflict', candidate, conflicts)
  if (isChangeCorrection(target) && !input.confirmCorrection) return refuse('confirmation_required', candidate)

  const name = students.find((s) => s.id === target.studentId)?.name ?? 'aluno'
  // Só tarefas pendentes desta aula. Concluídas e canceladas são histórico; "Resolver cancelamento" não muda.
  const nextTasks = tasks.map((t): Task => {
    if (t.lessonId !== id || t.status !== 'pending' || t.type === 'resolve_cancellation' || t.type === 'manual') return t
    return { ...t, description: lessonTaskDescription(t.type, name, start), dueAt: lessonTaskDueAt(t.type, candidate) ?? t.dueAt }
  })
  return { ok: true, candidate, tasks: nextTasks, lessons: next.sort((a, b) => a.start.getTime() - b.start.getTime()) }
}
