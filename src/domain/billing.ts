// Controle de cobranças (geral e por aluno): intervalos em que ficou desligado. Funções puras.
import type { Lesson } from './types'

export interface OffPeriod { from: number; to?: number }

export const isBillingOn = (off?: readonly OffPeriod[]): boolean => !off?.some((p) => p.to === undefined)

/** Liga ou desliga a partir de `now`. Os intervalos anteriores ficam registrados. */
export function setBilling(off: OffPeriod[] | undefined, on: boolean, now: number): OffPeriod[] | undefined {
  if (on === isBillingOn(off)) return off
  return on ? off!.map((p) => (p.to === undefined ? { ...p, to: now } : p)) : [...(off ?? []), { from: now }]
}

/** A aula não entra na cobrança automática: desligado agora, ou ela ocorreu enquanto estava desligado (sem retroativo). */
export function billingExcludes(off: readonly OffPeriod[] | undefined, lesson: Pick<Lesson, 'start' | 'durationMinutes'>): boolean {
  if (!isBillingOn(off)) return true
  const start = lesson.start.getTime()
  const end = start + lesson.durationMinutes * 60_000
  return !!off?.some((p) => start < p.to! && end > p.from)
}
