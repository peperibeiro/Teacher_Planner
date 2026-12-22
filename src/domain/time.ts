import { TZDate } from '@date-fns/tz'

/** Fuso oficial do produto. Toda data de domínio é interpretada nele, nunca no fuso do navegador. */
export const TIME_ZONE = 'America/Sao_Paulo'

/** Converte qualquer instante para o relógio de São Paulo. */
export function toSP(date: Date | number | string): TZDate {
  return new TZDate(date as Date, TIME_ZONE)
}

export function nowSP(): TZDate {
  return toSP(Date.now())
}

/** Cria uma data pelo relógio de São Paulo. `monthIndex` começa em 0 (dezembro = 11). */
export function spDate(year: number, monthIndex: number, day: number, hour = 0, minute = 0): TZDate {
  return new TZDate(year, monthIndex, day, hour, minute, 0, 0, TIME_ZONE)
}

// Formatador criado uma única vez: `en-CA` produz "AAAA-MM-DD". Usa o banco de fusos, então a data
// é a de São Paulo, igual à de `toSP`, mas sem criar um TZDate por consulta.
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })

/** Chave do dia no calendário de São Paulo, no padrão AAAA-MM-DD. */
export function dayKey(date: Date): string {
  return dayFormatter.format(date)
}
