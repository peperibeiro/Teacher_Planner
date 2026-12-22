import { describe, expect, it } from 'vitest'
import { spDate } from '@/domain/time'
import { brl, greeting, initials, longDate, shortDateTime } from './format'

describe('format', () => {
  it('escolhe a saudação pela hora', () => {
    expect(greeting(9)).toBe('Bom dia')
    expect(greeting(15)).toBe('Boa tarde')
    expect(greeting(21)).toBe('Boa noite')
  })
  it('gera iniciais', () => {
    expect(initials('Maria Clara Souza')).toBe('MS')
    expect(initials('Pedro')).toBe('P')
    expect(initials('  ')).toBe('?')
  })
  it('formata a data em português', () => {
    expect(longDate(spDate(2026, 11, 17))).toBe('quinta-feira, 17 de dezembro')
  })
  it('formata moeda com ou sem centavos', () => {
    expect(brl(3240).replace(/\s/g, ' ')).toBe('R$ 3.240,00')
    expect(brl(3240, false).replace(/\s/g, ' ')).toBe('R$ 3.240')
  })
  it('formata data e hora curtas no fuso de São Paulo, com acentos corretos', () => {
    expect(shortDateTime(new Date('2026-12-15T17:30:00Z'))).toBe('ter., 15 dez, 14:30')
    expect(shortDateTime(new Date('2026-12-19T12:00:00Z'))).toBe('sáb., 19 dez, 09:00')
  })
})
