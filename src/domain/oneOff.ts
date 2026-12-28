import type { Lesson } from './types'

/** Aula avulsa: normal, sem horário recorrente de origem e sem vínculo de reposição. */
export const isOneOff = (l: Pick<Lesson, 'kind' | 'ruleId' | 'makeupForId'>): boolean =>
  l.kind === 'normal' && l.ruleId === undefined && l.makeupForId === undefined
