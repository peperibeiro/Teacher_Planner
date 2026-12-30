// Níveis de desenvolvimento (5B). Registro manual da professora: nada é inferido das avaliações por aula.
// Cada registro novo se soma ao histórico; editar guarda os valores anteriores em `revisions`.
import { dayKey } from './calendar'
import { isValidKey } from './dateKey'
import type { DevelopmentLevel, LevelRecord, Skill, Student } from './types'

export const SKILLS = ['speaking', 'comprehension', 'reading', 'writing'] as const satisfies readonly Skill[]
export const LEVELS = ['basic', 'intermediate', 'advanced'] as const satisfies readonly DevelopmentLevel[]

export interface LevelInput { skill: Skill | ''; level: DevelopmentLevel | ''; date: string; note: string }
export type LevelError = 'not_found' | 'archived' | 'skill' | 'level' | 'date' | 'future' | 'unchanged'
export type LevelResult =
  | { ok: false; error: LevelError }
  | { ok: true; levels: LevelRecord[]; record: LevelRecord }

export function planLevel(
  state: { students: readonly Student[]; levels: readonly LevelRecord[] },
  studentId: string,
  input: LevelInput,
  now: Date,
  editingId?: string,
): LevelResult {
  const fail = (error: LevelError): LevelResult => ({ ok: false, error })
  const student = state.students.find((s) => s.id === studentId)
  const old = editingId ? state.levels.find((l) => l.id === editingId && l.studentId === studentId) : undefined
  if (!student || (editingId && !old)) return fail('not_found')
  if (student.archive) return fail('archived')
  // A habilidade de um registro não muda na edição.
  const skill = old?.skill ?? input.skill
  if (!(SKILLS as readonly string[]).includes(skill)) return fail('skill')
  if (!(LEVELS as readonly string[]).includes(input.level)) return fail('level')
  if (!isValidKey(input.date)) return fail('date')
  if (input.date > dayKey(now)) return fail('future')
  const level = input.level as DevelopmentLevel
  const note = input.note.trim()
  if (old && old.level === level && old.date === input.date && (old.note ?? '') === note) return fail('unchanged')

  const record: LevelRecord = {
    id: old?.id ?? `level:${studentId}:${state.levels.length + 1}`,
    studentId, skill: skill as Skill, level, date: input.date,
    createdAt: old?.createdAt ?? now, updatedAt: now,
    revisions: old ? [...old.revisions, { level: old.level, date: old.date, ...(old.note ? { note: old.note } : {}), replacedAt: now }] : [],
  }
  if (note) record.note = note
  return { ok: true, record, levels: old ? state.levels.map((l) => (l === old ? record : l)) : [...state.levels, record] }
}

/** Do mais recente para o mais antigo pela data informada; no mesmo dia, o registrado por último vem antes. */
export const levelHistory = (levels: readonly LevelRecord[], studentId: string): LevelRecord[] =>
  levels
    .map((record, order) => ({ record, order }))
    .filter((x) => x.record.studentId === studentId)
    .sort((a, b) => b.record.date.localeCompare(a.record.date) || b.order - a.order)
    .map((x) => x.record)

export function currentLevels(levels: readonly LevelRecord[], studentId: string): Partial<Record<Skill, LevelRecord>> {
  const current: Partial<Record<Skill, LevelRecord>> = {}
  for (const record of levelHistory(levels, studentId)) current[record.skill] ??= record
  return current
}
