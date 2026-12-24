/** Aritmética de datas do calendário (AAAA-MM-DD) sem depender do fuso do navegador. */
export type DateKey = string

export function parseKey(key: DateKey): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number)
  return [y!, m!, d!]
}

export function isValidKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const [y, m, d] = parseKey(key)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

export function addDaysKey(key: DateKey, days: number): DateKey {
  const [y, m, d] = parseKey(key)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** ISO: 1 = segunda … 7 = domingo. */
export function weekdayOfKey(key: DateKey): number {
  const [y, m, d] = parseKey(key)
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return w === 0 ? 7 : w
}

export const maxKey = (a: DateKey, b: DateKey) => (a >= b ? a : b)
export const minKey = (a: DateKey, b: DateKey) => (a <= b ? a : b)

/** "2027-01-04" -> "04/01/2027". */
export const formatKeyBr = (key: DateKey): string => key.split('-').reverse().join('/')
