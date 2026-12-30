// Temporizador de aula (5E). Regras puras: o tempo sai sempre de timestamps reais, nunca da contagem de ticks.
import { isOperational } from './agendaRemoval'
import type { Lesson, Student } from './types'

export const MIN = 60_000
export const MAX_MINUTES = 480

export interface TimerSettings { enabled: boolean; intervalMinutes: number; message: string }
export const DEFAULT_SETTINGS: TimerSettings = { enabled: false, intervalMinutes: 15, message: 'Confira o andamento da aula.' }

export interface TimerSession {
  lessonId: string
  /** Cópia do que a tela mostra: os dados em memória são recriados ao recarregar. */
  studentName: string
  lessonStart: number
  scheduledMinutes: number
  durationMinutes: number
  state: 'running' | 'paused' | 'finished'
  /** Início real da contagem atual e do trecho em andamento (nulo quando parada). */
  startedAt: number
  runningSince: number | null
  accumulatedMs: number
  /** Marcos já disparados: `ten`, `end` e `c:<minuto>`. */
  fired: string[]
}
export interface TimerAlert { key: string; title: string; body: string }

export const isValidMinutes = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_MINUTES

export const elapsedMs = (s: TimerSession, now: number) =>
  Math.min(s.durationMinutes * MIN, s.accumulatedMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince)))
export const remainingMs = (s: TimerSession, now: number) => s.durationMinutes * MIN - elapsedMs(s, now)

/** Aulas que podem ser cronometradas: agendadas, na agenda, de aluno não arquivado e ainda não terminadas. */
export function availableLessons(lessons: readonly Lesson[], students: Record<string, Student>, now: number): Lesson[] {
  return lessons
    .filter((l) => l.status === 'scheduled' && isOperational(l) && students[l.studentId] && !students[l.studentId]!.archive && l.start.getTime() + l.durationMinutes * MIN > now)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}
/** A aula em andamento pelo horário; senão, a próxima. */
export const pickLesson = (available: readonly Lesson[], now: number): Lesson | undefined =>
  available.find((l) => l.start.getTime() <= now) ?? available[0]

export function newSession(lesson: Lesson, studentName: string, durationMinutes: number, now: number): TimerSession {
  return {
    lessonId: lesson.id, studentName, lessonStart: lesson.start.getTime(), scheduledMinutes: lesson.durationMinutes,
    durationMinutes, state: 'running', startedAt: now, runningSince: now, accumulatedMs: 0, fired: [],
  }
}

/** Marcos em minutos decorridos. O personalizado nunca coincide com um obrigatório. */
export function marks(durationMinutes: number, settings: TimerSettings): { key: string; minute: number }[] {
  const out: { key: string; minute: number }[] = []
  if (durationMinutes > 10) out.push({ key: 'ten', minute: durationMinutes - 10 })
  if (settings.enabled && isValidMinutes(settings.intervalMinutes)) {
    for (let m = settings.intervalMinutes; m < durationMinutes; m += settings.intervalMinutes) {
      if (!out.some((o) => o.key === 'ten' && o.minute === m)) out.push({ key: `c:${m}`, minute: m })
    }
  }
  out.push({ key: 'end', minute: durationMinutes })
  return out.sort((a, b) => a.minute - b.minute)
}

/**
 * Processa os marcos vencidos. Vários vencidos de uma vez (aba em segundo plano, recarga) geram UM aviso,
 * o mais importante: término, depois 10 minutos, depois o personalizado mais recente.
 */
export function advance(s: TimerSession, settings: TimerSettings, now: number): { session: TimerSession; alert: TimerAlert | null } {
  if (s.state !== 'running') return { session: s, alert: null }
  const elapsed = elapsedMs(s, now)
  const due = marks(s.durationMinutes, settings).filter((m) => m.minute * MIN <= elapsed && !s.fired.includes(m.key))
  if (!due.length) return { session: s, alert: null }
  const chosen = due.find((m) => m.key === 'end') ?? due.find((m) => m.key === 'ten') ?? due.at(-1)!
  const fired = [...s.fired, ...due.map((m) => m.key)]
  const left = Math.max(1, Math.ceil((s.durationMinutes * MIN - elapsed) / MIN))
  const alert: TimerAlert =
    chosen.key === 'end' ? { key: 'end', title: 'Tempo encerrado', body: `A aula de ${s.studentName} chegou ao término previsto.` }
    : chosen.key === 'ten' ? { key: 'ten', title: `Faltam ${left} ${left === 1 ? 'minuto' : 'minutos'}`, body: `Aula de ${s.studentName}.` }
    : { key: chosen.key, title: `${Math.floor(elapsed / MIN)} min de aula`, body: settings.message.trim() || DEFAULT_SETTINGS.message }
  const session: TimerSession = chosen.key === 'end'
    ? { ...s, fired, state: 'finished', runningSince: null, accumulatedMs: s.durationMinutes * MIN }
    : { ...s, fired }
  return { session, alert }
}

export function pause(s: TimerSession, now: number): TimerSession {
  return s.state === 'running' ? { ...s, state: 'paused', accumulatedMs: elapsedMs(s, now), runningSince: null } : s
}
export function resume(s: TimerSession, now: number): TimerSession {
  return s.state === 'paused' ? { ...s, state: 'running', runningSince: now } : s
}
export function restart(s: TimerSession, now: number): TimerSession {
  return { ...s, state: 'running', startedAt: now, runningSince: now, accumulatedMs: 0, fired: [] }
}

/** Marcos personalizados já passados ficam registrados sem aviso (mudança de configuração ou de duração). */
export function silencePast(s: TimerSession, settings: TimerSettings, now: number): TimerSession {
  const elapsed = elapsedMs(s, now)
  const past = marks(s.durationMinutes, settings).filter((m) => m.key.startsWith('c:') && m.minute * MIN <= elapsed && !s.fired.includes(m.key))
  return past.length ? { ...s, fired: [...s.fired, ...past.map((m) => m.key)] } : s
}

/** Nova duração só para a sessão. Obrigatórios que voltaram a ficar no futuro podem disparar de novo. */
export function withDuration(s: TimerSession, minutes: number, settings: TimerSettings, now: number): TimerSession {
  if (s.state === 'finished' || !isValidMinutes(minutes)) return s
  const elapsed = s.accumulatedMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince))
  const at: Record<string, number> = { ten: minutes - 10, end: minutes }
  const fired = s.fired.filter((k) => !(k in at) || at[k]! * MIN <= elapsed)
  return silencePast({ ...s, durationMinutes: minutes, fired }, settings, now)
}
