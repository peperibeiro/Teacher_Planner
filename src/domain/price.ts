// Vigência do valor por aula. Funções puras. Cada aula guarda o próprio valor (`Lesson.priceCents`).
import type { DateKey } from './dateKey'
import { formatCents } from './money'
import type { PriceModel, PricePeriod, Student } from './types'

/** Início da vigência do primeiro valor: vale para qualquer data anterior à primeira mudança. */
export const PRICE_BASE: DateKey = '0000-01-01'

type Priced = Pick<Student, 'priceCents' | 'priceModel' | 'priceHistory'>

const periods = (s: Priced): PricePeriod[] => s.priceHistory ?? [{ from: PRICE_BASE, priceCents: s.priceCents, model: s.priceModel }]

/** Vigência em vigor na data. Sem `model` registrado, é valor fixo por aula. */
export function periodOn(student: Priced, date: DateKey): PricePeriod {
  const list = periods(student)
  return list.filter((p) => p.from <= date).at(-1) ?? list[0]!
}

/** Valor cadastrado em vigor na data (por hora ou por aula, conforme o modelo). */
export const priceOn = (student: Priced, date: DateKey): number => periodOn(student, date).priceCents

export const isHourly = (model?: PriceModel): boolean => model === 'hourly'

/** Valor por hora × duração, em centavos inteiros (arredonda só o resultado). */
export const hourlyAmount = (rateCents: number, minutes: number): number => Math.round((rateCents * minutes) / 60)

/** Valor de uma aula desta duração na data. É o único cálculo usado em aulas, cobranças e previsões. */
export function lessonPrice(student: Priced, date: DateKey, minutes: number): { priceCents: number; hourlyCents?: number } {
  const p = periodOn(student, date)
  return isHourly(p.model)
    ? { priceCents: hourlyAmount(p.priceCents, minutes), hourlyCents: p.priceCents }
    : { priceCents: p.priceCents, hourlyCents: undefined }
}

export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return !h ? `${m} min` : m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}

/** Ex.: `2h × R$ 80,00/h = R$ 160,00`. */
export const composition = (rateCents: number, minutes: number): string =>
  `${durationLabel(minutes)} × ${formatCents(rateCents)}/h = ${formatCents(hourlyAmount(rateCents, minutes))}`

/** Novo valor a partir de `from`, substituindo mudanças programadas dessa data em diante. */
export function changePrice(student: Priced, priceCents: number, from: DateKey, model: PriceModel | undefined = student.priceModel): PricePeriod[] {
  const list = [...periods(student).filter((p) => p.from < from), { from, priceCents, model }]
  return list.filter((p, i) => i === 0 || p.priceCents !== list[i - 1]!.priceCents || isHourly(p.model) !== isHourly(list[i - 1]!.model))
}

/** Próxima mudança de valor que ainda não começou. */
export const pendingPrice = (student: Priced, today: DateKey): PricePeriod | undefined => student.priceHistory?.find((p) => p.from > today)
