import type { Student } from '@/domain/types'

/** Aluno pelo id vindo da URL. Ignora chaves herdadas de objeto ("constructor", "toString"...). */
export function findStudent(byId: Record<string, Student>, id: string): Student | undefined {
  return Object.hasOwn(byId, id) ? byId[id] : undefined
}
