// Resolução de um cancelamento (Etapa 4B): reposição ou aula perdida. Regras puras: devolvem listas novas com a aula
// original, a reposição e a tarefa já coerentes entre si; recusado, nada muda. A programação semanal nunca é tocada.
import { dayKey, indexLessonsByDay } from './calendar'
import { activeMakeup } from './cancellation'
import { detectConflicts, type Conflict } from './conflicts'
import { isValidKey, parseKey, type DateKey } from './dateKey'
import { pendingOccurrences } from './lessonChange'
import { isArchivedFor, overlapsPause } from './pauses'
import { isValidDuration, isValidTime } from './schedule'
import { spDate } from './time'
import type { Lesson, Student, Task } from './types'

export interface MakeupInput {
  date: DateKey
  /** "HH:mm", em São Paulo. */
  time: string
  durationMinutes: number
  /** Outras aulas originais atendidas pela mesma reposição, além da principal. */
  otherOriginIds?: string[]
}

/** Por que um cancelamento não pode (mais) ser resolvido. */
export type ResolutionBlock = 'not_found' | 'not_cancelled' | 'not_original' | 'has_makeup' | 'already_lost'
export type MakeupError = ResolutionBlock | 'invalid_date' | 'invalid_time' | 'invalid_duration' | 'past' | 'paused' | 'archived' | 'conflict' | 'duplicate_origin' | 'invalid_origin'

export type MakeupResult =
  | { ok: false; error: MakeupError; conflicts: Conflict[]; candidate?: Lesson }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; makeup: Lesson; completedTaskIds: string[] }

export type LostResult =
  | { ok: false; error: ResolutionBlock }
  | { ok: true; lessons: Lesson[]; tasks: Task[]; completedTaskIds: string[] }

/** Só uma aula original cancelada, ainda pendente e sem reposição ativa, pode ser resolvida. */
export function resolutionBlock(lessons: readonly Lesson[], id: string): ResolutionBlock | null {
  const target = lessons.find((l) => l.id === id)
  if (!target || target.agendaRemoval) return 'not_found'
  if (target.makeupForId) return 'not_original'
  if (target.status !== 'cancelled') return 'not_cancelled'
  if (target.resolution === 'lost') return 'already_lost'
  if (target.resolution === 'makeup_scheduled' || activeMakeup(lessons, id)) return 'has_makeup'
  return null
}

/** Conclui a "Resolver cancelamento" pendente da aula original. */
function completeResolution(tasks: readonly Task[], originalId: string, now: Date) {
  const completedTaskIds: string[] = []
  const next = tasks.map((t): Task => {
    if (t.type !== 'resolve_cancellation' || t.lessonId !== originalId || t.status !== 'pending') return t
    completedTaskIds.push(t.id)
    return { ...t, status: 'done', completedAt: now }
  })
  return { tasks: next, completedTaskIds }
}

/** Id novo e estável: conta as reposições anteriores, que nunca são apagadas. */
function makeupId(lessons: readonly Lesson[], originalId: string): string {
  const ids = new Set(lessons.map((l) => l.id))
  let n = 1
  while (ids.has(`makeup:${originalId}:${n}`)) n++
  return `makeup:${originalId}:${n}`
}

export function planMakeup(
  state: { lessons: readonly Lesson[]; tasks: readonly Task[]; students: readonly Student[] },
  originalId: string,
  input: MakeupInput,
  now: Date,
): MakeupResult {
  const { lessons, tasks, students } = state
  const refuse = (error: MakeupError, candidate?: Lesson, conflicts: Conflict[] = []): MakeupResult => ({ ok: false, error, candidate, conflicts })
  const block = resolutionBlock(lessons, originalId)
  if (block) return refuse(block)
  if (!isValidKey(input.date)) return refuse('invalid_date')
  if (!isValidTime(input.time)) return refuse('invalid_time')
  if (!isValidDuration(input.durationMinutes)) return refuse('invalid_duration')

  const original = lessons.find((l) => l.id === originalId)!
  const [y, m, d] = parseKey(input.date)
  const [hour, minute] = input.time.split(':').map(Number)
  const others = input.otherOriginIds ?? []
  const ids = [originalId, ...others]
  if (new Set(ids).size !== ids.length) return refuse('duplicate_origin')
  // Só originais canceladas, pendentes e livres, do mesmo aluno. Reposição nunca é origem (não há ciclo).
  if (others.some((o) => resolutionBlock(lessons, o) !== null || lessons.find((l) => l.id === o)!.studentId !== original.studentId)) return refuse('invalid_origin')
  const makeup: Lesson = {
    id: makeupId(lessons, originalId), studentId: original.studentId, start: spDate(y, m - 1, d, hour!, minute!),
    durationMinutes: input.durationMinutes, kind: 'makeup', status: 'scheduled', priceCents: 0, makeupForId: originalId,
    ...(others.length ? { makeupForIds: ids } : {}),
  }
  if (makeup.start.getTime() <= now.getTime()) return refuse('past', makeup)
  const student = students.find((s) => s.id === original.studentId)
  if (student && isArchivedFor(student, makeup)) return refuse('archived', makeup)
  if (overlapsPause(makeup, student?.pauses ?? [])) return refuse('paused', makeup)

  // A professora é uma só: conflita com qualquer aluno. Entram as aulas existentes (também além dos 90 dias) e as
  // ocorrências das programações ainda não geradas em volta da data.
  const agenda = [
    ...lessons.filter((l) => l.status !== 'cancelled' && !l.agendaRemoval),
    ...pendingOccurrences(students, lessons, dayKey(makeup.start), now),
  ]
  const conflicts = detectConflicts([makeup], indexLessonsByDay(agenda))
  if (conflicts.length) return refuse('conflict', makeup, conflicts)

  const next = lessons.map((l): Lesson => (ids.includes(l.id) ? { ...l, resolution: 'makeup_scheduled' } : l))
  let resolved = { tasks: [...tasks], completedTaskIds: [] as string[] }
  for (const o of ids) {
    const step = completeResolution(resolved.tasks, o, now)
    resolved = { tasks: step.tasks, completedTaskIds: [...resolved.completedTaskIds, ...step.completedTaskIds] }
  }
  return {
    ok: true, makeup,
    lessons: [...next, makeup].sort((a, b) => a.start.getTime() - b.start.getTime()),
    ...resolved,
  }
}

export function planLost(state: { lessons: readonly Lesson[]; tasks: readonly Task[] }, originalId: string, now: Date): LostResult {
  const error = resolutionBlock(state.lessons, originalId)
  if (error) return { ok: false, error }
  return {
    ok: true,
    lessons: state.lessons.map((l): Lesson => (l.id === originalId ? { ...l, resolution: 'lost' } : l)),
    ...completeResolution(state.tasks, originalId, now),
  }
}
