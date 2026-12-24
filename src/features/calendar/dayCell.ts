// Conteúdo de um dia do calendário mensal. Funções puras, chamadas no `computed` das células.
import type { Lesson, Student } from '@/domain/types'
import { initials } from '@/utils/format'

/** Indicadores visíveis por dia abaixo de 1024 px; o restante vira "+N". */
export const MAX_MARKS = 2

export interface DayMark { id: string; initials: string; colorKey: string; cancelled: boolean }

type Students = Record<string, Student>

export function dayMarks(lessons: readonly Lesson[], students: Students): { marks: DayMark[]; extra: number } {
  const marks = lessons.slice(0, MAX_MARKS).map((l): DayMark => {
    const student = students[l.studentId]
    return { id: l.id, initials: initials(student?.name ?? ''), colorKey: student?.colorKey ?? '', cancelled: l.status === 'cancelled' }
  })
  return { marks, extra: Math.max(0, lessons.length - MAX_MARKS) }
}

/** Texto lido pelo leitor de tela: data, quantidade e nome de todos os alunos do dia (canceladas à parte). */
export function dayLabel(date: string, lessons: readonly Lesson[], students: Students): string {
  const names = (list: readonly Lesson[]) => list.map((l) => students[l.studentId]?.name ?? 'aluno não encontrado').join(', ')
  const active = lessons.filter((l) => l.status !== 'cancelled')
  const cancelled = lessons.filter((l) => l.status === 'cancelled')
  const count = active.length === 0 ? 'sem aulas' : active.length === 1 ? '1 aula' : `${active.length} aulas`
  let label = `${date}, ${count}`
  if (active.length > 0) label += `: ${names(active)}`
  if (cancelled.length > 0) label += `; ${cancelled.length === 1 ? '1 cancelada' : `${cancelled.length} canceladas`}: ${names(cancelled)}`
  return label
}
