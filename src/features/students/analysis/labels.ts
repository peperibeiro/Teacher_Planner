import type { PeriodPreset } from '@/domain/analysis'
import type { LevelError } from '@/domain/levels'
import type { DevelopmentLevel, Skill } from '@/domain/types'

export const skillLabel: Record<Skill, string> = { speaking: 'Fala', comprehension: 'Compreensão', reading: 'Leitura', writing: 'Escrita' }
export const levelLabel: Record<DevelopmentLevel, string> = { basic: 'Básico', intermediate: 'Intermediário', advanced: 'Avançado' }
export const periodOptions: readonly { value: PeriodPreset; label: string }[] = [
  { value: '30d', label: 'Últimos 30 dias' }, { value: '90d', label: 'Últimos 90 dias' }, { value: '12m', label: 'Últimos 12 meses' },
  { value: 'all', label: 'Todo o histórico' }, { value: 'custom', label: 'Escolher datas' },
]
export const levelErrors: Record<LevelError, string> = {
  not_found: 'Registro não encontrado.', archived: 'Aluno arquivado: restaure para registrar níveis.',
  skill: 'Escolha a habilidade.', level: 'Escolha o nível.', date: 'Informe uma data válida.',
  future: 'A data não pode ser futura.', unchanged: 'Nada foi alterado.',
}
/** "2026-12" -> "12/2026". */
export const monthLabel = (month: string): string => month.split('-').reverse().join('/')
