import type { Student } from '@/domain/types'

export const studentOptions = (students: readonly Student[]) =>
  [...students].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((s) => ({ value: s.id, label: s.archive ? `${s.name} (arquivado)` : s.name }))
