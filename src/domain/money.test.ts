import { describe, expect, it } from 'vitest'
import { centsToInput, formatCents, parseMoneyToCents } from './money'

describe('parseMoneyToCents', () => {
  it.each([
    ['80', 8000], ['80,5', 8050], ['80,50', 8050], ['80.50', 8050], ['R$ 80,50', 8050], ['r$80', 8000], ['  80,50  ', 8050],
    ['0', 0], ['0,00', 0], ['0,01', 1],
    ['1200,50', 120050], ['1.200', 120000], ['1.200,50', 120050], ['R$ 1.200,5', 120050], ['1.000.000', 100_000_000], ['80.505,0', 8_050_500],
  ])('"%s" vira %i centavos', (input, cents) => {
    expect(parseMoneyToCents(input)).toBe(cents)
  })

  // Valores em que multiplicar o número decimal por 100 não dá um inteiro exato.
  it.each([['0,29', 29], ['0,57', 57], ['1,15', 115], ['4,35', 435], ['19,99', 1999], ['1.234,56', 123456]])('"%s" não sofre erro de ponto flutuante', (input, cents) => {
    expect(parseMoneyToCents(input)).toBe(cents)
  })

  it.each([
    '', '   ', 'R$', 'abc', '80 reais', '-80', '+80', '1e3', 'NaN', 'Infinity',
    '80,', ',50', '80,505', '80,5,0', '1,200.50',
    '1.2.3', '12.34,5', '1.20.000', '0.500', '1..200',
  ])('rejeita "%s"', (input) => {
    expect(parseMoneyToCents(input)).toBeNull()
  })

  it('aceita até R$ 1.000.000,00 e rejeita acima disso', () => {
    expect(parseMoneyToCents('1000000,00')).toBe(100_000_000)
    expect(parseMoneyToCents('1000000,01')).toBeNull()
    expect(parseMoneyToCents('9'.repeat(30))).toBeNull()
  })

  it('soma em centavos inteiros não acumula erro', () => {
    const total = Array.from({ length: 10 }, () => parseMoneyToCents('0,10')!).reduce((a, b) => a + b, 0)
    expect(total).toBe(100)
  })
})

describe('formatCents e centsToInput', () => {
  const plain = (s: string) => s.replace(/\s/g, ' ')

  it('formata em reais', () => {
    expect(plain(formatCents(0))).toBe('R$ 0,00')
    expect(plain(formatCents(8050))).toBe('R$ 80,50')
    expect(plain(formatCents(123456))).toBe('R$ 1.234,56')
  })

  it('preenche o campo com duas casas', () => {
    expect(centsToInput(0)).toBe('0,00')
    expect(centsToInput(1)).toBe('0,01')
    expect(centsToInput(8050)).toBe('80,50')
  })

  it('ida e volta devolve os mesmos centavos', () => {
    for (let c = 0; c <= 100_000; c++) expect(parseMoneyToCents(centsToInput(c))).toBe(c)
    expect(parseMoneyToCents(formatCents(123456).replace(/\s/g, ' '))).toBe(123456)
  })
})
