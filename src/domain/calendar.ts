import {
  addDays, addMinutes, differenceInCalendarDays, endOfMonth, endOfWeek, startOfDay as dfStartOfDay, startOfMonth, startOfWeek,
} from 'date-fns'
import { dayKey, toSP } from './time'
import type { Lesson } from './types'

export const SLOT_MINUTES = 30
export const SLOTS_PER_DAY = 48
/** A semana começa na segunda-feira (docs/PRODUCT_SPEC.md). */
const WEEK = { weekStartsOn: 1 } as const

export function weekDays(date: Date): Date[] {
  const first = startOfWeek(toSP(date), WEEK)
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}

/** Dias exibidos no calendário mensal, em semanas completas (segunda a domingo). */
export function monthGrid(month: Date): Date[][] {
  const first = startOfWeek(startOfMonth(toSP(month)), WEEK)
  const last = endOfWeek(endOfMonth(toSP(month)), WEEK)
  const total = differenceInCalendarDays(last, first) + 1
  const days = Array.from({ length: total }, (_, i) => addDays(first, i))
  const weeks: Date[][] = []
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
  return weeks
}

export function lessonEnd(lesson: Pick<Lesson, 'start' | 'durationMinutes'>): Date {
  return addMinutes(toSP(lesson.start), lesson.durationMinutes)
}

/**
 * Filtro direto, O(n) sobre a lista inteira. Serve a testes e a usos pontuais fora de renderização.
 * Em componentes use `indexLessonsByDay` + `lessonsForDay` (um teste proíbe `lessonsOnDay` em `.vue`).
 */
export function lessonsOnDay(lessons: Lesson[], day: Date): Lesson[] {
  const key = dayKey(day)
  return lessons.filter((l) => dayKey(l.start) === key).sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** Aulas agrupadas por dia (chave AAAA-MM-DD de São Paulo), cada grupo em ordem de horário. */
export type LessonIndex = Map<string, Lesson[]>
const NO_LESSONS: Lesson[] = []

/** Constrói o índice em uma passada: custo proporcional ao número de aulas, não ao de células. */
export function indexLessonsByDay(lessons: readonly Lesson[]): LessonIndex {
  const index: LessonIndex = new Map()
  for (const l of lessons) {
    const key = dayKey(l.start)
    const list = index.get(key)
    if (list) list.push(l)
    else index.set(key, [l])
  }
  for (const list of index.values()) list.sort((a, b) => a.start.getTime() - b.start.getTime())
  return index
}

/** Consulta direta ao índice; devolve sempre a mesma lista vazia quando não há aulas. */
export function lessonsForDay(index: LessonIndex, day: Date): Lesson[] {
  return index.get(dayKey(day)) ?? NO_LESSONS
}

export { dayKey }

/** Rótulo de cada um dos 48 intervalos: 0 → "00:00", 1 → "00:30", 47 → "23:30". */
export function slotLabel(index: number): string {
  const minutes = index * SLOT_MINUTES
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export interface Placement {
  /** Posição inicial em intervalos de 30 min desde 00:00 (pode ser fracionária). */
  startSlot: number
  /** Quantos intervalos o bloco ocupa (60 min → 2; 90 min → 3). Limitado ao fim do dia. */
  spanSlots: number
}

export function placement(lesson: Pick<Lesson, 'start' | 'durationMinutes'>): Placement {
  const minutes = minutesSinceMidnight(lesson.start)
  const startSlot = minutes / SLOT_MINUTES
  const spanSlots = Math.min(lesson.durationMinutes / SLOT_MINUTES, SLOTS_PER_DAY - startSlot)
  return { startSlot, spanSlots }
}

const DAY_MINUTES = SLOTS_PER_DAY * SLOT_MINUTES

/** Termina depois da meia-noite (terminar exatamente às 00:00 não conta). */
export const crossesMidnight = (lesson: Pick<Lesson, 'start' | 'durationMinutes'>): boolean =>
  minutesSinceMidnight(lesson.start) + lesson.durationMinutes > DAY_MINUTES

/** Aulas da véspera que ainda ocupam o começo deste dia. São as mesmas aulas, não novas ocorrências. */
export function continuationsForDay(index: LessonIndex, day: Date): Lesson[] {
  return lessonsForDay(index, addDays(toSP(day), -1)).filter(crossesMidnight)
}

/** Posição, no dia seguinte, do trecho que passou da meia-noite. */
export function continuationPlacement(lesson: Pick<Lesson, 'start' | 'durationMinutes'>): Placement {
  return { startSlot: 0, spanSlots: (minutesSinceMidnight(lesson.start) + lesson.durationMinutes - DAY_MINUTES) / SLOT_MINUTES }
}

/** Hora local como "HH:mm". */
export function clock(date: Date): string {
  const d = toSP(date)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function minutesSinceMidnight(date: Date): number {
  const d = toSP(date)
  return d.getHours() * 60 + d.getMinutes()
}

/** Mesmo dia no calendário de São Paulo. */
export const isSameDay = (a: Date, b: Date): boolean => dayKey(a) === dayKey(b)
/** Início do dia (00:00) em São Paulo. */
export const startOfDay = (date: Date): Date => dfStartOfDay(toSP(date))

/** Filtro por aluno: `null` mostra todos. */
export function filterByStudent(lessons: Lesson[], studentId: string | null): Lesson[] {
  return studentId ? lessons.filter((l) => l.studentId === studentId) : lessons
}
