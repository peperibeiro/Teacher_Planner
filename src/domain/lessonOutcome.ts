// Resultado de uma aula que já terminou: conclusão ou falta. Regras puras, sem efeitos financeiros.
import type { Lesson } from './types'

export const LESSON_OUTCOMES = ['completed', 'student_absence', 'teacher_absence'] as const
export type LessonOutcome = (typeof LESSON_OUTCOMES)[number]

/** Compara instantes, então não depende do fuso do aparelho. No minuto exato do término a aula já terminou. */
export function hasEnded(lesson: Pick<Lesson, 'start' | 'durationMinutes'>, now: Date): boolean {
  return lesson.start.getTime() + lesson.durationMinutes * 60_000 <= now.getTime()
}

/** Resultados que podem ser registrados agora. Cancelada ou não terminada: nenhum. */
export function availableOutcomes(lesson: Lesson, now: Date): LessonOutcome[] {
  if (lesson.status === 'cancelled' || !hasEnded(lesson, now)) return []
  return LESSON_OUTCOMES.filter((o) => o !== lesson.status)
}

/** Substituir um resultado já registrado exige confirmação. */
export const isCorrection = (lesson: Pick<Lesson, 'status'>): boolean => lesson.status !== 'scheduled'

/**
 * Devolve uma lista nova com o estado trocado só nesta ocorrência (ID, preço, vínculo e demais dados preservados).
 * Se a mudança não é permitida, devolve a própria lista recebida.
 */
export function applyOutcome(lessons: Lesson[], id: string, outcome: LessonOutcome, now: Date): Lesson[] {
  const target = lessons.find((l) => l.id === id)
  if (!target || target.agendaRemoval || !availableOutcomes(target, now).includes(outcome)) return lessons
  return lessons.map((l) => (l === target ? { ...l, status: outcome } : l))
}
