// Análise individual (5B): frequência e métricas pedagógicas. Só conta o que está registrado:
// sem pontuação composta, sem tendência calculada, e aula sem avaliação não vale como nota.
import { dayKey } from './calendar'
import { addDaysKey, type DateKey } from './dateKey'
import { canEvaluate, RATINGS, type Criterion, type EvaluationRecord } from './evaluation'
import type { Lesson, Rating } from './types'

/** Abaixo disto a tela avisa que a amostra é pequena. */
export const SMALL_SAMPLE = 5

export type PeriodPreset = '30d' | '90d' | '12m' | 'all' | 'custom'
export interface PeriodRange { from?: DateKey; to?: DateKey }

const PRESET_DAYS = { '30d': 30, '90d': 90, '12m': 365 } as const

/** Período pela data da aula em São Paulo, com os dois extremos incluídos. */
export function periodRange(preset: PeriodPreset, today: DateKey, custom: PeriodRange = {}): PeriodRange {
  if (preset === 'all') return {}
  if (preset === 'custom') return { from: custom.from || undefined, to: custom.to || undefined }
  return { from: addDaysKey(today, 1 - PRESET_DAYS[preset]), to: today }
}

export const invalidRange = (r: PeriodRange): boolean => !!r.from && !!r.to && r.from > r.to

export function inPeriod(date: Date, range: PeriodRange): boolean {
  const key = dayKey(date)
  return (!range.from || key >= range.from) && (!range.to || key <= range.to)
}

export const percent = (part: number, whole: number): number | null => (whole ? Math.round((part / whole) * 100) : null)

/**
 * Frequência = ministradas / (ministradas + faltas do aluno). Cancelamentos e faltas da professora ficam fora.
 * A reposição concluída é uma ministrada; a original cancelada só aparece em cancelamentos.
 * `lessons`: aulas operacionais (sem as removidas da agenda) de um único aluno.
 */
export function attendance(lessons: readonly Lesson[], range: PeriodRange = {}) {
  const c = { delivered: 0, studentAbsences: 0, teacherAbsences: 0, cancellations: 0, makeupsDone: 0, makeupsScheduled: 0 }
  for (const l of lessons) {
    if (l.agendaRemoval || !inPeriod(l.start, range)) continue
    if (l.status === 'completed') c.delivered++
    else if (l.status === 'student_absence') c.studentAbsences++
    else if (l.status === 'teacher_absence') c.teacherAbsences++
    else if (l.status === 'cancelled') c.cancellations++
    if (l.kind === 'makeup') {
      if (l.status === 'completed') c.makeupsDone++
      else if (l.status === 'scheduled') c.makeupsScheduled++
    }
  }
  const expected = c.delivered + c.studentAbsences
  return { ...c, expected, attendancePct: percent(c.delivered, expected), absencePct: percent(c.studentAbsences, expected) }
}

export interface PeriodEvaluations {
  /** Contam nas métricas: aula ainda consta como ministrada. Da mais antiga para a mais recente. */
  considered: EvaluationRecord[]
  /** Avaliações de aulas corrigidas depois (falta, cancelamento): ficam no histórico, fora das métricas. */
  setAside: EvaluationRecord[]
  /** Aulas ministradas no período sem avaliação. */
  unevaluated: number
}

/** `history`: saída de `evaluationHistory` (um aluno); `lessons`: as aulas operacionais dele. */
export function periodEvaluations(history: readonly EvaluationRecord[], lessons: readonly Lesson[], range: PeriodRange = {}): PeriodEvaluations {
  const inRange = history.filter((r) => inPeriod(r.lesson.start, range))
  const considered = inRange.filter((r) => canEvaluate(r.lesson)).reverse()
  const evaluated = new Set(considered.map((r) => r.lesson.id))
  return {
    considered,
    setAside: inRange.filter((r) => !canEvaluate(r.lesson)),
    unevaluated: lessons.filter((l) => canEvaluate(l) && inPeriod(l.start, range) && !evaluated.has(l.id)).length,
  }
}

export type Distribution = Record<Rating, number> & { total: number }

export function distribution(records: readonly EvaluationRecord[], criterion: Criterion): Distribution {
  const d: Distribution = { good: 0, average: 0, insufficient: 0, total: 0 }
  for (const r of records) {
    const rating = r.evaluation[criterion]
    if (!RATINGS.includes(rating)) continue
    d[rating]++
    d.total++
  }
  return d
}

/** Distribuição por mês (AAAA-MM), só dos meses com avaliação, em ordem. */
export function monthlyDistribution(records: readonly EvaluationRecord[], criterion: Criterion): (Distribution & { month: string })[] {
  const months = new Map<string, EvaluationRecord[]>()
  for (const r of records) {
    const month = dayKey(r.lesson.start).slice(0, 7)
    months.set(month, [...(months.get(month) ?? []), r])
  }
  return [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, list]) => ({ month, ...distribution(list, criterion) }))
}
