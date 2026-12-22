/** Converte texto em reais ("80", "80,50", "R$ 1.200,5") para centavos inteiros. `null` se inválido. */
export function parseMoneyToCents(input: string): number | null {
  let t = input.trim().replace(/^R\$\s*/i, '').replace(/\s/g, '')
  if (t === '' || /[^0-9.,]/.test(t)) return null
  // Ponto só é separador de milhar em grupos de três (1.200 ou 1.200,50); fora disso é decimal (80.50).
  if (/^[1-9]\d{0,2}(\.\d{3})+(,|$)/.test(t)) t = t.replace(/\./g, '')
  t = t.replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  const [int, frac = ''] = t.split('.')
  const cents = Number(int) * 100 + Number(frac.padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : null
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Texto para o campo de edição: 8050 -> "80,50". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',')
}
