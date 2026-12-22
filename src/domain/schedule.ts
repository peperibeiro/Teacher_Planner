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

/**
 * Gera as ocorrências de uma programação semanal entre duas datas (inclusive). Função pura e determinística:
 * não lê o relógio nem o fuso do navegador; cada horário local é convertido em São Paulo.
 */
export function generateOccurrences(studentId: string, schedule: Schedule, window: { from: DateKey; to: DateKey }, pauses: PauseInterval[] = []): Lesson[] {
  const out: Lesson[] = []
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
 * Aplica uma nova lista de horários a partir de `effectiveFrom`. Horários idênticos continuam; os demais são
 * encerrados na véspera e substituídos por horários novos com outro id, para que cada aula aponte o horário que a gerou.
 */
export function applyScheduleChange(schedule: Schedule, wanted: Omit<ScheduleSlot, 'id'>[], effectiveFrom: DateKey): ScheduleSlot[] {
  const isLive = (s: ScheduleSlot) => !s.validUntil || s.validUntil >= effectiveFrom
  let counter = schedule.slots.reduce((n, s) => Math.max(n, Number(s.id.replace('slot-', '')) || 0), 0)
  const pending = new Map<string, number>()
  for (const w of wanted) pending.set(slotKey(w), (pending.get(slotKey(w)) ?? 0) + 1)
  const result: ScheduleSlot[] = []
  for (const s of schedule.slots) {
    if (!isLive(s)) { result.push(s); continue }
    const left = pending.get(slotKey(s)) ?? 0
    if (left > 0 && !s.validUntil) { pending.set(slotKey(s), left - 1); result.push(s); continue }
    if (s.validFrom && s.validFrom >= effectiveFrom) continue // ainda não tinha gerado nada
    result.push({ ...s, validUntil: addDaysKey(effectiveFrom, -1) })
  }
  for (const w of wanted) {
    const left = pending.get(slotKey(w)) ?? 0
    if (left <= 0) continue
    pending.set(slotKey(w), left - 1)
    result.push({ ...w, id: `slot-${++counter}`, validFrom: effectiveFrom })
  }
  return result
}

/** Horários vigentes hoje ou no futuro (os que o cadastro deve mostrar e editar). */
export const liveSlots = (schedule: Schedule, todayKey: DateKey) => schedule.slots.filter((s) => !s.validUntil || s.validUntil >= todayKey)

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
