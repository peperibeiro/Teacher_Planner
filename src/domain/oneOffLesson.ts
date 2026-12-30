// Aula avulsa (Etapa 4C): uma aula normal, fora da programação semanal. Regras puras; a prévia e a confirmação usam a
// mesma função. Recusado, nada muda. Não cria tarefas nem ocorrências futuras.
import { dayKey, indexLessonsByDay } from './calendar'
import { detectConflicts, type Conflict } from './conflicts'
import { isValidKey, parseKey, type DateKey } from './dateKey'
import { pendingOccurrences } from './lessonChange'
import { isArchivedFor, overlapsPause } from './pauses'
import { lessonPrice } from './price'
import { isValidDuration, isValidTime } from './schedule'
import { spDate } from './time'
import type { Lesson, Student } from './types'

export interface OneOffInput {
  studentId: string
  date: DateKey
  /** "HH:mm", em São Paulo. */
  time: string
  durationMinutes: number
}

export type OneOffError = 'student_required' | 'archived' | 'inactive' | 'invalid_date' | 'invalid_time' | 'invalid_duration' | 'past' | 'paused' | 'conflict'

export type OneOffResult =
  | { ok: false; error: OneOffError; conflicts: Conflict[]; candidate?: Lesson }
  | { ok: true; lessons: Lesson[]; lesson: Lesson }

/** Id novo: conta as anteriores do mesmo aluno e início, que nunca são apagadas. */
function oneOffId(lessons: readonly Lesson[], input: OneOffInput): string {
  const ids = new Set(lessons.map((l) => l.id))
  const base = `single:${input.studentId}:${input.date}:${input.time.replace(':', '')}`
  let n = 1
  while (ids.has(`${base}:${n}`)) n++
  return `${base}:${n}`
}

export function planOneOffLesson(state: { lessons: readonly Lesson[]; students: readonly Student[] }, input: OneOffInput, now: Date): OneOffResult {
  const { lessons, students } = state
  const refuse = (error: OneOffError, candidate?: Lesson, conflicts: Conflict[] = []): OneOffResult => ({ ok: false, error, candidate, conflicts })
  const student = students.find((s) => s.id === input.studentId)
  if (!student) return refuse('student_required')
  if (student.archive) return refuse('archived')
  if (student.status !== 'active') return refuse('inactive')
  if (!isValidKey(input.date)) return refuse('invalid_date')
  if (!isValidTime(input.time)) return refuse('invalid_time')
  if (!isValidDuration(input.durationMinutes)) return refuse('invalid_duration')

  const [y, m, d] = parseKey(input.date)
  const [hour, minute] = input.time.split(':').map(Number)
  const lesson: Lesson = {
    id: oneOffId(lessons, input), studentId: student.id, start: spDate(y, m - 1, d, hour!, minute!),
    durationMinutes: input.durationMinutes, kind: 'normal', status: 'scheduled', ...lessonPrice(student, input.date, input.durationMinutes),
  }
  if (lesson.start.getTime() <= now.getTime()) return refuse('past', lesson)
  if (isArchivedFor(student, lesson)) return refuse('archived', lesson)
  if (overlapsPause(lesson, student.pauses)) return refuse('paused', lesson)

  // Aulas existentes (de qualquer aluno, também além dos 90 dias) e ocorrências das programações ainda não geradas.
  const agenda = [
    ...lessons.filter((l) => l.status !== 'cancelled' && !l.agendaRemoval),
    ...pendingOccurrences(students, lessons, dayKey(lesson.start), now),
  ]
  const conflicts = detectConflicts([lesson], indexLessonsByDay(agenda))
  if (conflicts.length) return refuse('conflict', lesson, conflicts)

  return { ok: true, lesson, lessons: [...lessons, lesson].sort((a, b) => a.start.getTime() - b.start.getTime()) }
}
