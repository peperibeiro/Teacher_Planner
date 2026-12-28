// Regras da listagem de alunos: busca, filtro, ordenação e resumo da programação. Funções puras.
import { addDaysKey, type DateKey } from './dateKey'
import { openSlots, slotKey, summarizeSlots } from './schedule'
import type { ScheduleSlot, Student, StudentStatus } from './types'

/** `all`, `active` e `paused` não incluem arquivados. */
export type StatusFilter = 'all' | StudentStatus | 'archived'
export type NameOrder = 'asc' | 'desc'
export interface StudentListOptions { query: string; status: StatusFilter; order: NameOrder }

/** Minúsculas, sem acentos e com espaços simples, só para comparação. */
export const normalizeName = (text: string): string =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

/** Devolve uma nova lista; nomes equivalentes mantêm a ordem original nos dois sentidos. */
export function listStudents(students: readonly Student[], { query, status, order }: StudentListOptions): Student[] {
  const wanted = normalizeName(query)
  const sign = order === 'asc' ? 1 : -1
  return students
    .filter((s) => (status === 'archived' ? !!s.archive : !s.archive && (status === 'all' || s.status === status)) && normalizeName(s.name).includes(wanted))
    .sort((a, b) => sign * collator.compare(a.name.trim(), b.name.trim()))
}

const brDate = (key: DateKey) => key.split('-').reverse().join('/')
const inForce = (s: ScheduleSlot, day: DateKey) => (!s.validFrom || s.validFrom <= day) && (!s.validUntil || s.validUntil >= day)
const signature = (slots: readonly ScheduleSlot[]) => slots.map(slotKey).sort().join()

/** Avisos de pausa e retorno que ainda não aconteceram. */
export function pauseNotes(student: Student, today: DateKey): string[] {
  // Pausa e retorno só valem a partir de uma data: a lista mostra a data enquanto ainda não chegou.
  const events: { date: DateKey; pause: boolean }[] = []
  const open = student.pauses.find((p) => p.to === undefined)
  if (student.status === 'paused' && open && open.from > today) events.push({ date: open.from, pause: true })
  for (const p of student.pauses) {
    if (p.to === undefined || p.to < today) continue
    if (p.from > today) events.push({ date: p.from, pause: true })
    events.push({ date: addDaysKey(p.to, 1), pause: false })
  }
  // Ordem cronológica; no mesmo dia, o retorno vem antes da nova pausa.
  events.sort((a, b) => a.date.localeCompare(b.date) || Number(a.pause) - Number(b.pause))
  return events.map((e) => `${e.pause ? 'Pausa programada' : 'Retorno programado'} para ${brDate(e.date)}`)
}

/** "4 encontros por semana, 120 min" (total de minutos da semana); vazio sem horários. */
export function weeklyTotal(slots: readonly Pick<ScheduleSlot, 'durationMinutes'>[]): string {
  if (slots.length === 0) return ''
  const minutes = slots.reduce((sum, s) => sum + s.durationMinutes, 0)
  return `${slots.length} ${slots.length === 1 ? 'encontro' : 'encontros'} por semana, ${minutes} min`
}

/** Horários que valem hoje (ou no início, se ainda não começou), mais avisos de mudança, início, fim e pausa. */
export function weeklyPlan(student: Student, today: DateKey): { total: string; lines: string[]; notes: string[] } {
  const { startDate, endDate, slots } = student.schedule
  const notes = pauseNotes(student, today)

  if (endDate && endDate < today) return { total: '', lines: [], notes: [...notes, `Programação encerrada em ${brDate(endDate)}`] }

  const day = startDate > today ? startDate : today
  if (startDate > today) notes.push(`Começa em ${brDate(startDate)}`)
  if (endDate) notes.push(`Termina em ${brDate(endDate)}`)

  const current = slots.filter((s) => inForce(s, day))
  if (signature(current) !== signature(openSlots(student.schedule))) {
    const changes = [
      ...slots.flatMap((s) => (s.validFrom && s.validFrom > day ? [s.validFrom] : [])),
      ...current.flatMap((s) => (s.validUntil ? [addDaysKey(s.validUntil, 1)] : [])),
    ].sort()
    if (changes[0]) notes.push(`Horários mudam em ${brDate(changes[0])}`)
  }
  return { total: weeklyTotal(current), lines: current.length ? summarizeSlots(current).split(' | ') : [], notes }
}
