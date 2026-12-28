// Avaliação pedagógica por aula (5A). Regras puras: a avaliação é uma entidade própria, ligada à ocorrência pelo id;
// nada é copiado para `Lesson` nem para outras avaliações.
import { hasEnded } from './lessonOutcome'
import type { ContentCoverage, Lesson, LessonEvaluation, Rating, Task } from './types'

export const RATINGS = ['good', 'average', 'insufficient'] as const
export const CRITERIA = ['participation', 'comprehension', 'reading', 'writing', 'pronunciation', 'engagement'] as const
export type Criterion = (typeof CRITERIA)[number]

/** Formulário: obrigatórios começam vazios, para nada ser presumido. */
export type EvaluationDraft = Record<Criterion, Rating | ''> & {
  content: ContentCoverage | ''
  evolved: 'yes' | 'no' | ''
  evolutionNotes: string
  notes: string
  suggestions: string
}
export type RequiredField = Criterion | 'content' | 'evolved'
export const REQUIRED_FIELDS: readonly RequiredField[] = [...CRITERIA, 'content', 'evolved']

export const emptyDraft = (): EvaluationDraft => ({
  participation: '', comprehension: '', reading: '', writing: '', pronunciation: '', engagement: '',
  content: '', evolved: '', evolutionNotes: '', notes: '', suggestions: '',
})

export const draftOf = (e: LessonEvaluation): EvaluationDraft => ({
  participation: e.participation, comprehension: e.comprehension, reading: e.reading, writing: e.writing,
  pronunciation: e.pronunciation, engagement: e.engagement, content: e.content, evolved: e.evolved ? 'yes' : 'no',
  evolutionNotes: e.evolutionNotes ?? '', notes: e.notes ?? '', suggestions: e.suggestions ?? '',
})

const allowed = (field: RequiredField, value: string): boolean =>
  field === 'content' ? value === 'complete' || value === 'incomplete'
    : field === 'evolved' ? value === 'yes' || value === 'no'
      : (RATINGS as readonly string[]).includes(value)

export const missingFields = (draft: EvaluationDraft): RequiredField[] => REQUIRED_FIELDS.filter((f) => !allowed(f, draft[f]))

/** Só aula concluída e presente na agenda: falta, cancelamento e aula não ministrada não são avaliados. */
export const canEvaluate = (lesson: Pick<Lesson, 'status' | 'agendaRemoval'>): boolean => lesson.status === 'completed' && !lesson.agendaRemoval

export const evaluationOf = (evaluations: readonly LessonEvaluation[], lessonId: string): LessonEvaluation | undefined =>
  evaluations.find((e) => e.lessonId === lessonId)

/** Conclui a tarefa "Avaliar aula" que já existe para a aula (mesmo id). Nunca cria tarefa. */
export function settleReviewTask(tasks: readonly Task[], lessonId: string, at: Date): { tasks: Task[]; completedTaskIds: string[] } {
  const completedTaskIds: string[] = []
  const next = tasks.map((t): Task => {
    if (t.type !== 'review_lesson' || t.lessonId !== lessonId || t.status === 'done') return t
    completedTaskIds.push(t.id)
    return { ...t, status: 'done', completedAt: at }
  })
  return { tasks: completedTaskIds.length ? next : (tasks as Task[]), completedTaskIds }
}

export type EvaluationError = 'not_found' | 'not_completed' | 'incomplete'
export type EvaluationResult =
  | { ok: false; error: EvaluationError; missing: RequiredField[] }
  | { ok: true; evaluations: LessonEvaluation[]; tasks: Task[]; evaluation: LessonEvaluation; completedTaskIds: string[]; created: boolean }

/** Cria ou edita a avaliação da aula. Recusado, nada muda. */
export function planEvaluation(
  state: { lessons: readonly Lesson[]; tasks: readonly Task[]; evaluations: readonly LessonEvaluation[] },
  lessonId: string,
  draft: EvaluationDraft,
  now: Date,
): EvaluationResult {
  const lesson = state.lessons.find((l) => l.id === lessonId)
  if (!lesson) return { ok: false, error: 'not_found', missing: [] }
  if (!canEvaluate(lesson)) return { ok: false, error: 'not_completed', missing: [] }
  const missing = missingFields(draft)
  if (missing.length) return { ok: false, error: 'incomplete', missing }

  const old = evaluationOf(state.evaluations, lessonId)
  const evaluation: LessonEvaluation = {
    id: old?.id ?? `evaluation:${lessonId}`, lessonId, studentId: lesson.studentId,
    participation: draft.participation as Rating, comprehension: draft.comprehension as Rating,
    reading: draft.reading as Rating, writing: draft.writing as Rating,
    pronunciation: draft.pronunciation as Rating, engagement: draft.engagement as Rating,
    content: draft.content as ContentCoverage, evolved: draft.evolved === 'yes',
    createdAt: old?.createdAt ?? now, updatedAt: now,
  }
  for (const key of ['evolutionNotes', 'notes', 'suggestions'] as const) {
    const text = draft[key].trim()
    if (text) evaluation[key] = text
  }
  const settled = settleReviewTask(state.tasks, lessonId, now)
  return {
    ok: true, evaluation, created: !old, ...settled,
    evaluations: old ? state.evaluations.map((e) => (e === old ? evaluation : e)) : [...state.evaluations, evaluation],
  }
}

/** Ordem das aulas no tempo; o id só desempata inícios iguais. */
const byStart = (a: Lesson, b: Lesson): number => a.start.getTime() - b.start.getTime() || a.id.localeCompare(b.id)

/**
 * Sugestões a mostrar na aula `target`: as da avaliação da aula válida imediatamente anterior do mesmo aluno.
 * Válida = concluída, ou agendada que ainda não terminou. Canceladas, faltas, removidas e agendadas vencidas sem
 * resultado são puladas. Calculado na hora, então reagendamentos e cancelamentos se ajustam sozinhos.
 */
export function previousSuggestions(
  lessons: readonly Lesson[],
  evaluations: readonly LessonEvaluation[],
  target: Lesson,
  now: Date,
): { lesson: Lesson; text: string } | null {
  if (target.agendaRemoval || (target.status !== 'scheduled' && target.status !== 'completed')) return null
  let previous: Lesson | undefined
  for (const l of lessons) {
    if (l.studentId !== target.studentId || l.agendaRemoval || byStart(l, target) >= 0) continue
    if (l.status !== 'completed' && !(l.status === 'scheduled' && !hasEnded(l, now))) continue
    if (!previous || byStart(l, previous) > 0) previous = l
  }
  if (!previous || previous.status !== 'completed') return null
  const text = evaluationOf(evaluations, previous.id)?.suggestions
  return text ? { lesson: previous, text } : null
}

export interface EvaluationRecord { evaluation: LessonEvaluation; lesson: Lesson }

/** Histórico do aluno, da aula mais recente para a mais antiga. Inclui o de aulas corrigidas depois da avaliação. */
export function evaluationHistory(lessons: readonly Lesson[], evaluations: readonly LessonEvaluation[], studentId: string): EvaluationRecord[] {
  const byId = new Map(lessons.map((l) => [l.id, l]))
  return evaluations
    .flatMap((evaluation) => {
      const lesson = byId.get(evaluation.lessonId)
      return evaluation.studentId === studentId && lesson ? [{ evaluation, lesson }] : []
    })
    .sort((a, b) => byStart(b.lesson, a.lesson))
}
