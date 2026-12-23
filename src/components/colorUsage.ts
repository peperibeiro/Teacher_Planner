import type { Student } from '@/domain/types'

/** Nomes dos alunos que usam cada cor. `exceptId` é o aluno em edição, que não conta. */
export function colorUsage(students: readonly Student[], exceptId?: string): Record<string, string[]> {
  const usage: Record<string, string[]> = {}
  for (const s of students) {
    if (s.id !== exceptId) (usage[s.colorKey] ??= []).push(s.name)
  }
  return usage
}
