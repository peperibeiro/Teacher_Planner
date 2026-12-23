import type { AbsencePolicy } from '@/domain/types'

export const absenceLabels: Record<AbsencePolicy, string> = {
  unset: 'Não definido',
  charge: 'Cobrar',
  no_charge: 'Não cobrar',
}
