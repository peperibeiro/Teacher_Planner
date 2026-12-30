// Antecedência da preparação de aulas. Fica no navegador, como o tema.
import { isValidLeadDays, PREP_LEAD_DEFAULT } from '@/domain/prepTasks'

export const PREP_LEAD_KEY = 'teacher-planner:prep-lead-days'

export function readLeadDays(): number {
  try {
    const raw = localStorage.getItem(PREP_LEAD_KEY)
    const n = raw === null || raw === '' ? NaN : Number(raw)
    return isValidLeadDays(n) ? n : PREP_LEAD_DEFAULT
  } catch {
    return PREP_LEAD_DEFAULT
  }
}

export function saveLeadDays(days: number): void {
  try {
    localStorage.setItem(PREP_LEAD_KEY, String(days))
  } catch {
    // armazenamento bloqueado: vale até recarregar
  }
}
