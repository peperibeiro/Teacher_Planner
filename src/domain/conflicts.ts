import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { clock, dayKey, lessonEnd, type LessonIndex } from './calendar'
import { toSP } from './time'
import { isOneOff } from './oneOff'
import type { Lesson } from './types'

const DAY_MS = 86_400_000
export const endMs = (l: Pick<Lesson, 'start' | 'durationMinutes'>) => l.start.getTime() + l.durationMinutes * 60_000

/** Intervalos reais: há conflito quando os dois se sobrepõem. Aulas que apenas se encostam (fim = início) não conflitam. */
export const overlaps = (a: Lesson, b: Lesson) => a.start.getTime() < endMs(b) && b.start.getTime() < endMs(a)

export interface Conflict {
  /** Aula que se pretende criar. */
  candidate: Lesson
  /** Aula já existente (ou outra candidata) com a qual ela se sobrepõe. */
  other: Lesson
  sameStudent: boolean
}

/**
 * Detecta sobreposições entre as aulas candidatas e a agenda existente (índice por dia, sem canceladas) e
 * entre as próprias candidatas. `ignoreIds` são aulas que serão removidas pela mesma operação e não bloqueiam.
 */
export function detectConflicts(candidates: Lesson[], existing: LessonIndex, ignoreIds: ReadonlySet<string> = new Set()): Conflict[] {
  const found: Conflict[] = []
  const seen = new Set<string>()
  const push = (candidate: Lesson, other: Lesson) => {
    const k = `${candidate.id}|${other.id}`
    if (seen.has(k)) return
    seen.add(k)
    found.push({ candidate, other, sameStudent: candidate.studentId === other.studentId })
  }
  for (const c of candidates) {
    const keys = new Set([dayKey(new Date(c.start.getTime() - DAY_MS)), dayKey(c.start), dayKey(new Date(endMs(c) - 1))])
    for (const key of keys) {
      for (const o of existing.get(key) ?? []) {
        if (o.status === 'cancelled' || o.agendaRemoval || ignoreIds.has(o.id) || o.id === c.id) continue
        if (overlaps(c, o)) push(c, o)
      }
    }
  }
  const sorted = [...candidates].sort((a, b) => a.start.getTime() - b.start.getTime())
  let holder: Lesson | undefined
  for (const c of sorted) {
    if (holder && c.start.getTime() < endMs(holder)) push(c, holder)
    if (!holder || endMs(c) > endMs(holder)) holder = c
  }
  return found.sort((a, b) => a.candidate.start.getTime() - b.candidate.start.getTime())
}

export interface ConflictText {
  date: string
  candidate: { name: string; range: string; minutes: number }
  other: { name: string; range: string; minutes: number }
  sameStudent: boolean
  /** Quando a outra aula é avulsa ou foi alterada individualmente: a data dela (pode diferir, pela meia-noite). */
  exception?: { kind: 'avulsa' | 'alterada'; date: string }
}

/** Dados prontos para exibir: aluno, data, horário e duração de cada lado. */
export function describeConflict(c: Conflict, nameOf: (studentId: string) => string): ConflictText {
  const side = (l: Lesson) => ({ name: nameOf(l.studentId), range: `${clock(l.start)}–${clock(lessonEnd(l))}`, minutes: l.durationMinutes })
  const day = (l: Lesson) => format(toSP(l.start), "EEE, d 'de' MMM", { locale: ptBR })
  const kind = isOneOff(c.other) ? 'avulsa' : c.other.origin ? 'alterada' : undefined
  return { date: day(c.candidate), candidate: side(c.candidate), other: side(c.other), sameStudent: c.sameStudent, ...(kind && { exception: { kind, date: day(c.other) } }) }
}

/**
 * Separa as candidatas que podem ser criadas das que se sobrepõem à agenda ou a uma candidata anterior já aceita.
 * Uma candidata recusada não derruba as demais.
 */
export function splitByConflict(candidates: readonly Lesson[], existing: LessonIndex, ignoreIds: ReadonlySet<string> = new Set()) {
  const free: Lesson[] = []
  const conflicts: Conflict[] = []
  let holder: Lesson | undefined
  for (const c of [...candidates].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const taken = detectConflicts([c], existing, ignoreIds)[0]
    if (taken) conflicts.push(taken)
    else if (holder && overlaps(c, holder)) conflicts.push({ candidate: c, other: holder, sameStudent: c.studentId === holder.studentId })
    else { free.push(c); holder = c }
  }
  return { free, conflicts }
}
