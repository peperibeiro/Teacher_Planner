import {
  addDays, addMinutes, differenceInCalendarDays, endOfMonth, endOfWeek, isSameDay, startOfDay, startOfMonth, startOfWeek,
} from 'date-fns'
import type { Lesson } from './types'

export const SLOT_MINUTES = 30
export const SLOTS_PER_DAY = 48
/** A semana começa na segunda-feira (docs/PRODUCT_SPEC.md). */
const WEEK = { weekStartsOn: 1 } as const

export function weekDays(date: Date): Date[] {
  const first = startOfWeek(date, WEEK)
  return Array.from({ length: 7 }, (_, i) => addDays(first, i))
}

/** Dias exibidos no calendário mensal, em semanas completas (segunda a domingo). */
export function monthGrid(month: Date): Date[][] {
  const first = startOfWeek(startOfMonth(month), WEEK)
  const last = endOfWeek(endOfMonth(month), WEEK)
  const total = differenceInCalendarDays(last, first) + 1
  const days = Array.from({ length: total }, (_, i) => addDays(first, i))
  const weeks: Date[][] = []
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7))
  return weeks
}

export function lessonEnd(lesson: Pick<Lesson, 'start' | 'durationMinutes'>): Date {
  return addMinutes(lesson.start, lesson.durationMinutes)
}

export function lessonsOnDay(lessons: Lesson[], day: Date): Lesson[] {
  return lessons.filter((l) => isSameDay(l.start, day)).sort((a, b) => a.start.getTime() - b.start.getTime())
}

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
  const minutes = lesson.start.getHours() * 60 + lesson.start.getMinutes()
  const startSlot = minutes / SLOT_MINUTES
  const spanSlots = Math.min(lesson.durationMinutes / SLOT_MINUTES, SLOTS_PER_DAY - startSlot)
  return { startSlot, spanSlots }
}

/** Hora local como "HH:mm". */
export function clock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function minutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes()
}

export { isSameDay, startOfDay }
