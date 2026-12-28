import { dayKey } from './calendar'
import { addDaysKey, maxKey, type DateKey } from './dateKey'
import { isOneOff } from './oneOff'
import { priceOn } from './price'
import { generateOccurrences } from './schedule'
import type { Lesson, Student } from './types'

/** Janela máxima de geração de aulas futuras, em dias. */
export const HORIZON_DAYS = 90

export interface ReconcilePlan {
  toCreate: Lesson[]
  toRemove: Lesson[]
  /** Aulas futuras que a nova programação deixaria de gerar, mas que têm histórico e por isso foram mantidas. */
  preserved: Lesson[]
  /** Aulas regulares não criadas porque uma reposição do próprio aluno já começa no mesmo instante. */
  skippedByMakeup: Lesson[]
}

/** Ids de aulas originais que já têm reposição. */
export const makeupOrigins = (lessons: readonly Lesson[]) => new Set(lessons.flatMap((l) => (l.makeupForId ? [l.makeupForId] : [])))

/**
 * Instantes que a aula ocupa para a recorrência do próprio aluno: o atual e, numa ocorrência recorrente alterada,
 * também o de origem (senão ela renasceria no horário antigo quando a regra ou a duração mudasse).
 */
export const heldInstants = (l: Lesson): number[] => (l.ruleId !== undefined && l.origin ? [l.start.getTime(), l.origin.start.getTime()] : [l.start.getTime()])

/**
 * A aula impede a recorrência de criar outra no mesmo instante, em silêncio. A avulsa ativa não: ali a ocorrência
 * regular segue como candidata, para a verificação de conflitos apontar a sobreposição (4C.1).
 */
export const silentlyHolds = (l: Lesson): boolean => !isOneOff(l) || l.status === 'cancelled' || !!l.agendaRemoval

/**
 * Só pode ser substituída uma aula futura, ainda agendada, gerada por recorrência, sem relatório e sem reposição.
 * Concluídas, canceladas, com falta, com relatório, reposições, originais de reposição, aulas alteradas
 * individualmente e aulas removidas da agenda nunca são alteradas (a removida continua segurando o seu instante).
 */
export function isEditableFuture(l: Lesson, now: Date, origins: ReadonlySet<string>): boolean {
  return l.ruleId !== undefined && l.kind === 'normal' && l.status === 'scheduled' && !l.hasReport && !l.origin && !l.agendaRemoval && l.start.getTime() > now.getTime() && !origins.has(l.id)
}

/**
 * Compara a programação do aluno com as aulas existentes e diz o que criar e o que remover.
 * Idempotente: chamar duas vezes com o resultado da primeira devolve um plano vazio.
 * Nunca olha para trás de `max(effectiveFrom, hoje)`.
 */
export function planReconcile(input: { student: Student; lessons: readonly Lesson[]; now: Date; effectiveFrom?: DateKey }): ReconcilePlan {
  const { student, lessons, now } = input
  const todayKey = dayKey(now)
  const from = maxKey(input.effectiveFrom ?? todayKey, todayKey)
  const mine = lessons.filter((l) => l.studentId === student.id)
  const origins = makeupOrigins(lessons)
  const editable = mine.filter((l) => dayKey(l.start) >= from && isEditableFuture(l, now, origins))
  const to = editable.reduce((m, l) => maxKey(m, dayKey(l.start)), addDaysKey(todayKey, HORIZON_DAYS))
  const desired: Lesson[] = generateOccurrences(student.id, student.schedule, { from, to }, student.pauses)
    .filter((l) => l.start.getTime() > now.getTime())
    .map((l) => ({ ...l, priceCents: priceOn(student, dayKey(l.start)) }))
  const desiredIds = new Set(desired.map((l) => l.id))
  const existingIds = new Set(mine.map((l) => l.id))
  const toRemove = editable.filter((l) => !desiredIds.has(l.id))
  // Um instante que continua com aula do aluno não recebe outra, seja qual for a regra ou a duração. Inclui as
  // canceladas: o cancelamento protege o aluno naquela data e hora de início.
  const removing = new Set(toRemove.map((l) => l.id))
  const staying = mine.filter((l) => !removing.has(l.id))
  const occupied = new Set(staying.filter(silentlyHolds).flatMap(heldInstants))
  const makeups = new Set(staying.filter((l) => l.kind === 'makeup' && l.status !== 'cancelled' && !l.agendaRemoval).map((l) => l.start.getTime()))
  const missing = desired.filter((l) => !existingIds.has(l.id))
  const preserved = mine.filter((l) => !l.agendaRemoval && dayKey(l.start) >= from && l.start.getTime() > now.getTime() && !isEditableFuture(l, now, origins) && !desiredIds.has(l.id) && l.status !== 'completed')
  return {
    toCreate: missing.filter((l) => !occupied.has(l.start.getTime())),
    toRemove,
    preserved,
    skippedByMakeup: missing.filter((l) => makeups.has(l.start.getTime())),
  }
}

/** Aplica um plano sem mutar a lista original (a store usa shallowRef: é preciso substituir a lista). */
export function applyPlan(lessons: readonly Lesson[], plan: Pick<ReconcilePlan, 'toCreate' | 'toRemove'> & { toReprice?: readonly Lesson[] }): Lesson[] {
  const gone = new Set(plan.toRemove.map((l) => l.id))
  const repriced = new Map((plan.toReprice ?? []).map((l) => [l.id, l]))
  return [...lessons.filter((l) => !gone.has(l.id)).map((l) => repriced.get(l.id) ?? l), ...plan.toCreate].sort((a, b) => a.start.getTime() - b.start.getTime())
}

/**
 * Aulas já geradas que passam a ter outro valor a partir de `from`: só normais, futuras, ainda agendadas e sem
 * histórico (relatório ou reposição). A aula avulsa mantém o valor do agendamento. Devolve cópias com o novo valor.
 */
export function planReprice(student: Student, lessons: readonly Lesson[], now: Date, from: DateKey): Lesson[] {
  const origins = makeupOrigins(lessons)
  return lessons.flatMap((l) => {
    if (l.studentId !== student.id || l.kind !== 'normal' || l.status !== 'scheduled' || l.hasReport || l.agendaRemoval || isOneOff(l) || origins.has(l.id)) return []
    const key = dayKey(l.start)
    if (l.start.getTime() <= now.getTime() || key < from) return []
    const priceCents = priceOn(student, key)
    return priceCents === l.priceCents ? [] : [{ ...l, priceCents }]
  })
}
