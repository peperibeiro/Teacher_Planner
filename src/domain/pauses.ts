// Nenhuma aula acontece durante a pausa do aluno. A pausa vai do início de `from` ao fim de `to` (São Paulo).
import { addDaysKey, parseKey, type DateKey } from './dateKey'
import { spDate } from './time'
import type { Lesson, PauseInterval } from './types'

const startOfKey = (key: DateKey) => { const [y, m, d] = parseKey(key); return spDate(y, m - 1, d, 0, 0).getTime() }

/** Qualquer sobreposição conta, inclusive a aula que atravessa a meia-noite. Terminar ou começar no limite não conta. */
export function overlapsPause(lesson: Pick<Lesson, 'start' | 'durationMinutes'>, pauses: readonly PauseInterval[]): boolean {
  const from = lesson.start.getTime()
  const to = from + lesson.durationMinutes * 60_000
  return pauses.some((p) => to > startOfKey(p.from) && (p.to === undefined || from < startOfKey(addDaysKey(p.to, 1))))
}
