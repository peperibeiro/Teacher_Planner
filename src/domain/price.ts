// Vigência do valor por aula. Funções puras. Cada aula guarda o próprio valor (`Lesson.priceCents`).
import type { DateKey } from './dateKey'
import type { PricePeriod, Student } from './types'

/** Início da vigência do primeiro valor: vale para qualquer data anterior à primeira mudança. */
export const PRICE_BASE: DateKey = '0000-01-01'

type Priced = Pick<Student, 'priceCents' | 'priceHistory'>

const periods = (s: Priced): PricePeriod[] => s.priceHistory ?? [{ from: PRICE_BASE, priceCents: s.priceCents }]

/** Valor em vigor na data. */
export function priceOn(student: Priced, date: DateKey): number {
  const list = periods(student)
  return (list.filter((p) => p.from <= date).at(-1) ?? list[0]!).priceCents
}

/** Novo valor a partir de `from`, substituindo mudanças programadas dessa data em diante. */
export function changePrice(student: Priced, priceCents: number, from: DateKey): PricePeriod[] {
  const list = [...periods(student).filter((p) => p.from < from), { from, priceCents }]
  return list.filter((p, i) => i === 0 || p.priceCents !== list[i - 1]!.priceCents)
}

/** Próxima mudança de valor que ainda não começou. */
export const pendingPrice = (student: Priced, today: DateKey): PricePeriod | undefined => student.priceHistory?.find((p) => p.from > today)
