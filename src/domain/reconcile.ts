import { dayKey } from './calendar'
import { addDaysKey, maxKey, type DateKey } from './dateKey'
import { generateOccurrences } from './schedule'
import type { Lesson, Student } from './types'

/** Janela máxima de geração de aulas futuras, em dias. */
export const HORIZON_DAYS = 90

export interface ReconcilePlan {
  toCreate: Lesson[]
  toRemove: Lesson[]
  /** Aulas futuras que a nova programação deixaria de gerar, mas que têm histórico e por isso foram mantidas. */
  preserved: Lesson[]
}

/** Ids de aulas originais que já têm reposição. */
export const makeupOrigins = (lessons: readonly Lesson[]) => new Set(lessons.flatMap((l) => (l.makeupForId ? [l.makeupForId] : [])))

/**
 * Só pode ser substituída uma aula futura, ainda agendada, gerada por recorrência, sem relatório e sem reposição.
 * Concluídas, canceladas, com falta, com relatório, reposições e originais de reposição nunca são alteradas.
 */
export function isEditableFuture(l: Lesson, now: Date, origins: ReadonlySet<string>): boolean {
  return l.ruleId !== undefined && l.kind === 'normal' && l.status === 'scheduled' && !l.hasReport && l.start.getTime() > now.getTime() && !origins.has(l.id)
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
  const desired = generateOccurrences(student.id, student.schedule, { from, to }, student.pauses).filter((l) => l.start.getTime() > now.getTime())
  const desiredIds = new Set(desired.map((l) => l.id))
  const existingIds = new Set(mine.map((l) => l.id))
  const toRemove = editable.filter((l) => !desiredIds.has(l.id))
  // Instantes que o aluno continuará ocupando (aulas que ficam, exceto canceladas). Uma ocorrência nova de OUTRO
  // horário recorrente (id diferente) nesse mesmo instante seria duplicata, por exemplo ao alterar a duração de um
  // horário que já tem aula protegida (com relatório, reposição...).
  const removing = new Set(toRemove.map((l) => l.id))
  const occupied = new Set(mine.filter((l) => !removing.has(l.id) && l.status !== 'cancelled').map((l) => l.start.getTime()))
  const preserved = mine.filter((l) => dayKey(l.start) >= from && l.start.getTime() > now.getTime() && !isEditableFuture(l, now, origins) && !desiredIds.has(l.id) && l.status !== 'completed')
  return { toCreate: desired.filter((l) => !existingIds.has(l.id) && !occupied.has(l.start.getTime())), toRemove, preserved }
}

/** Aplica um plano sem mutar a lista original (a store usa shallowRef: é preciso substituir a lista). */
export function applyPlan(lessons: readonly Lesson[], plan: Pick<ReconcilePlan, 'toCreate' | 'toRemove'>): Lesson[] {
  const gone = new Set(plan.toRemove.map((l) => l.id))
  return [...lessons.filter((l) => !gone.has(l.id)), ...plan.toCreate].sort((a, b) => a.start.getTime() - b.start.getTime())
}
