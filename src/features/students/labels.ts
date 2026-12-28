import type { PreserveReason } from '@/domain/studentStatus'
import type { AbsencePolicy } from '@/domain/types'

export const absenceLabels: Record<AbsencePolicy, string> = {
  unset: 'Não definido',
  charge: 'Cobrar',
  no_charge: 'Não cobrar',
}

export const preserveLabels: Record<PreserveReason, string> = {
  cancelled: 'Cancelada, fica no histórico',
  makeup: 'Reposição',
  report: 'Com relatório',
  has_makeup: 'Já tem reposição',
  altered: 'Alterada individualmente',
  other: 'Situação especial',
}
