// Arquivamento de aluno (Etapa 4D). Nada é apagado: as aulas regulares retiradas a pedido usam a remoção de agenda
// do 4A.4. A restauração fica em `studentPlan.ts` (`planRestoreStudent`), junto da verificação de conflitos.
import { planAgendaRemoval } from './agendaRemoval'
import { dayKey } from './calendar'
import { isOneOff } from './oneOff'
import { isEditableFuture, makeupOrigins } from './reconcile'
import type { Lesson, Student, Task } from './types'

export type ArchiveBlockReason = 'makeup' | 'one_off' | 'report' | 'altered' | 'other'
export type ArchiveError = 'not_found' | 'already_archived' | 'lessons_pending'

export interface ArchivePlan {
  /** Aulas regulares futuras que só saem com o pedido explícito. */
  regular: Lesson[]
  /** Aulas futuras que impedem o arquivamento de qualquer forma. */
  blocking: { lesson: Lesson; reason: ArchiveBlockReason }[]
}

export type ArchiveResult = ArchivePlan & (
  | { ok: false; error: ArchiveError }
  | { ok: true; student: Student; students: Student[]; lessons: Lesson[]; tasks: Task[]; removed: Lesson[] }
)

const blockReason = (l: Lesson): ArchiveBlockReason =>
  l.kind === 'makeup' ? 'makeup' : isOneOff(l) ? 'one_off' : l.hasReport ? 'report' : l.origin ? 'altered' : 'other'

export function planArchive(
  state: { students: readonly Student[]; lessons: readonly Lesson[]; tasks: readonly Task[] },
  id: string,
  opts: { withdrawRegular?: boolean },
  now: Date,
): ArchiveResult {
  const old = state.students.find((s) => s.id === id)
  if (!old || old.archive) return { ok: false, error: old ? 'already_archived' : 'not_found', regular: [], blocking: [] }

  const origins = makeupOrigins(state.lessons)
  const future = state.lessons
    .filter((l) => l.studentId === id && l.status === 'scheduled' && !l.agendaRemoval && l.start.getTime() > now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime())
  const regular = future.filter((l) => isEditableFuture(l, now, origins))
  const blocking = future.filter((l) => !regular.includes(l)).map((lesson) => ({ lesson, reason: blockReason(lesson) }))
  if (blocking.length || (regular.length && !opts.withdrawRegular)) return { ok: false, error: 'lessons_pending', regular, blocking }

  let lessons = [...state.lessons]
  let tasks = [...state.tasks]
  for (const l of regular) {
    const removal = planAgendaRemoval({ lessons, tasks }, l.id, now)
    if (!removal.ok) return { ok: false, error: 'lessons_pending', regular, blocking: [{ lesson: l, reason: 'other' }] }
    tasks = removal.tasks
    lessons = removal.lessons.map((x) => (x === removal.lesson ? { ...x, agendaRemoval: { ...x.agendaRemoval!, byArchive: true as const } } : x))
  }
  const student: Student = {
    ...old,
    archive: { archivedAt: now, previousStatus: old.status },
    archivedPeriods: [...(old.archivedPeriods ?? []), { from: dayKey(now) }],
  }
  return { ok: true, regular, blocking, student, lessons, tasks, removed: regular, students: state.students.map((s) => (s.id === id ? student : s)) }
}
