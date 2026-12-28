// Duplo clique num dia do calendário mensal. Sem DOM.
import { lessonsForDay, type LessonIndex } from '@/domain/calendar'

export type DayActivation = { kind: 'lesson'; lessonId: string } | { kind: 'list' }

/** Uma aula que começa no dia: abrir os detalhes. Nenhuma ou várias: ir para a lista do dia. */
export function dayActivation(index: LessonIndex, day: Date): DayActivation {
  const [only, ...others] = lessonsForDay(index, day)
  return only && others.length === 0 ? { kind: 'lesson', lessonId: only.id } : { kind: 'list' }
}

/**
 * Guarda o dia do PRIMEIRO clique. Num dia de outro mês, esse clique já troca a grade, e o segundo cai sobre outra
 * data; o duplo clique vale para a data que a pessoa escolheu.
 */
export function createClickMemory() {
  let first: Date | undefined
  return {
    /** `detail` é o contador de cliques do evento (0 no teclado). */
    click(detail: number, day: Date) { if (detail <= 1) first = detail === 1 ? day : undefined },
    take(): Date | undefined {
      const day = first
      first = undefined
      return day
    },
  }
}
