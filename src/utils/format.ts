import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { toSP } from '@/domain/time'

export function greeting(hour: number): string {
  if (hour < 12) return 'Bom dia'
  if (hour < 18) return 'Boa tarde'
  return 'Boa noite'
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toUpperCase()
}

export function longDate(date: Date): string {
  return format(toSP(date), "EEEE, d 'de' MMMM", { locale: ptBR })
}

/** Ex.: "sex., 25 dez, 09:30" (relógio de São Paulo). */
export function shortDateTime(date: Date): string {
  const d = toSP(date)
  return `${format(d, 'EEEE', { locale: ptBR }).replace('-feira', '').slice(0, 3)}., ${format(d, 'd MMM', { locale: ptBR }).replace('.', '')}, ${format(d, 'HH:mm')}`
}

export function brl(value: number, cents = true): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
}
