import { addDaysKey, maxKey, minKey, parseKey, weekdayOfKey, type DateKey } from './dateKey'
import { spDate } from './time'
import type { Lesson, PauseInterval, Schedule, ScheduleSlot } from './types'

export const MIN_DURATION = 30
export const MAX_DURATION = 480
export const WEEKDAYS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']
export const weekdayShort = (iso: number) => WEEKDAYS[iso - 1]!.slice(0, 3)

export const isValidDuration = (m: number) => Number.isInteger(m) && m >= MIN_DURATION && m <= MAX_DURATION && m % 30 === 0
export const isValidTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)

export const slotKey = (s: Pick<ScheduleSlot, 'weekday' | 'startTime' | 'durationMinutes'>) => `${s.weekday}|${s.startTime}|${s.durationMinutes}`

/** Identificação estável da ocorrência: aluno + horário recorrente + data + hora inicial. */
export function occurrenceId(studentId: string, slotId: string, date: DateKey, startTime: string): string {
  return `${studentId}:${slotId}:${date}:${startTime.replace(':', '')}`
}

const inPause = (key: DateKey, pauses: PauseInterval[]) => pauses.some((p) => key >= p.from && (p.to === undefined || key <= p.to))

/** Ocorrência de um horário, ainda sem valor: quem a transforma em aula aplica o valor vigente (`priceOn`). */
export type Occurrence = Omit<Lesson, 'priceCents'>

/**
 * Gera as ocorrências de uma programação semanal entre duas datas (inclusive). Função pura e determinística:
 * não lê o relógio nem o fuso do navegador; cada horário local é convertido em São Paulo.
 */
export function generateOccurrences(studentId: string, schedule: Schedule, window: { from: DateKey; to: DateKey }, pauses: PauseInterval[] = []): Occurrence[] {
  const out: Occurrence[] = []
  const first = maxKey(window.from, schedule.startDate)
  const last = schedule.endDate ? minKey(window.to, schedule.endDate) : window.to
  for (let key = first; key <= last; key = addDaysKey(key, 1)) {
    if (inPause(key, pauses)) continue
    const wd = weekdayOfKey(key)
    for (const slot of schedule.slots) {
      if (slot.weekday !== wd) continue
      if ((slot.validFrom && key < slot.validFrom) || (slot.validUntil && key > slot.validUntil)) continue
      const [y, m, d] = parseKey(key)
      const [h, min] = slot.startTime.split(':').map(Number)
      out.push({ id: occurrenceId(studentId, slot.id, key, slot.startTime), studentId, ruleId: slot.id, start: spDate(y, m - 1, d, h!, min!), durationMinutes: slot.durationMinutes, kind: 'normal', status: 'scheduled' })
    }
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime())
}

/**
 * Aplica uma nova lista de horários a partir de `effectiveFrom`, substituindo tudo o que estava programado dali em diante
 * (inclusive mudanças pendentes). O que valia antes continua até a véspera; um fim anterior a ela nunca é estendido.
 * Horário que já vale na data continua com o mesmo id; um programado para depois é antecipado.
 */
export function applyScheduleChange(schedule: Schedule, wanted: Omit<ScheduleSlot, 'id'>[], effectiveFrom: DateKey): ScheduleSlot[] {
  const eve = addDaysKey(effectiveFrom, -1)
  let counter = schedule.slots.reduce((n, s) => Math.max(n, Number(s.id.replace('slot-', '')) || 0), 0)
  const missing = [...wanted]
  const kept = new Map<string, ScheduleSlot>()
  const startsLater = (s: ScheduleSlot) => !!s.validFrom && s.validFrom > effectiveFrom
  const reaches = (s: ScheduleSlot) => !s.validUntil || s.validUntil >= eve
  // Primeiro os que já valem na data; depois os programados para mais tarde.
  for (const s of [...schedule.slots.filter((x) => !startsLater(x) && reaches(x)), ...schedule.slots.filter(startsLater)]) {
    const i = missing.findIndex((w) => slotKey(w) === slotKey(s))
    if (i < 0) continue
    missing.splice(i, 1)
    const open = { ...s }
    delete open.validUntil
    kept.set(s.id, startsLater(s) ? { ...open, validFrom: effectiveFrom } : open)
  }
  const result = schedule.slots.flatMap((s) => {
    const same = kept.get(s.id)
    if (same) return [same]
    if (s.validFrom && s.validFrom >= effectiveFrom) return [] // substituído antes de começar
    return [!s.validUntil || s.validUntil > eve ? { ...s, validUntil: eve } : s]
  })
  return [...result, ...missing.map((w) => ({ ...w, id: `slot-${++counter}`, validFrom: effectiveFrom }))]
}

/** Programação final (sem data de encerramento), incluindo mudanças pendentes: é a que o cadastro mostra e edita. */
export const openSlots = (schedule: Schedule) => schedule.slots.filter((s) => !s.validUntil)

/** "Seg, Qua · 14:00 · 30 min | Ter · 16:00 · 60 min" */
export function summarizeSlots(slots: Pick<ScheduleSlot, 'weekday' | 'startTime' | 'durationMinutes'>[]): string {
  if (slots.length === 0) return 'Sem horários cadastrados'
  const groups = new Map<string, number[]>()
  for (const s of [...slots].sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))) {
    const k = `${s.startTime}|${s.durationMinutes}`
    groups.set(k, [...(groups.get(k) ?? []), s.weekday])
  }
  return [...groups].map(([k, days]) => { const [t, d] = k.split('|'); return `${days.map((w) => weekdayShort(w)[0]!.toUpperCase() + weekdayShort(w).slice(1)).join(', ')} · ${t} · ${d} min` }).join(' | ')
}
