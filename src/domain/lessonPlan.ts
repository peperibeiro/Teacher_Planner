// Planejamento por ocorrência e quadro de acompanhamento (5C). Regras puras. A coluna do cartão nunca é armazenada:
// sai da aula e do link do planejamento, então cancelar, concluir, reagendar ou repor move o cartão sozinho.
import { addDays } from 'date-fns'
import { isValidLinkUrl, safeLink } from './links'
import { hasEnded } from './lessonOutcome'
import type { Lesson, LessonPlan, Task } from './types'

export const PLAN_FIELDS = ['objective', 'content', 'activities', 'materials', 'notes', 'link'] as const
export type PlanDraft = Record<(typeof PLAN_FIELDS)[number], string>

export const planDraftOf = (plan?: LessonPlan): PlanDraft => ({
  objective: plan?.objective ?? '', content: plan?.content ?? '', activities: plan?.activities ?? '',
  materials: plan?.materials ?? '', notes: plan?.notes ?? '', link: plan?.link ?? '',
})

/** Concluído = tem link anexado. Texto sozinho é rascunho. */
export const isPlanComplete = (plan?: Pick<LessonPlan, 'link'>): boolean => safeLink(plan?.link) !== undefined

export const planOf = (plans: readonly LessonPlan[], lessonId: string): LessonPlan | undefined => plans.find((p) => p.lessonId === lessonId)

/** Aula cancelada sem planejamento não ganha um: só o que já existe pode ser consultado e editado. */
export const canPlan = (lesson: Pick<Lesson, 'status' | 'agendaRemoval'>, plan?: LessonPlan): boolean =>
  !lesson.agendaRemoval && (lesson.status !== 'cancelled' || plan !== undefined)

export type PlanError = 'not_found' | 'cancelled' | 'invalid_link' | 'empty'
export type PlanResult =
  | { ok: false; error: PlanError }
  | { ok: true; plans: LessonPlan[]; plan: LessonPlan; tasks: Task[]; completedTaskIds: string[]; reopenedTaskIds: string[] }

/**
 * Cria ou edita o planejamento da aula. Anexar o link conclui a tarefa "Preparar plano" dessa aula; retirar o link
 * a reabre. Nunca cria tarefa. Recusado, nada muda.
 */
export function planLessonPlan(
  state: { lessons: readonly Lesson[]; tasks: readonly Task[]; plans: readonly LessonPlan[] },
  lessonId: string,
  draft: PlanDraft,
  now: Date,
): PlanResult {
  const lesson = state.lessons.find((l) => l.id === lessonId)
  if (!lesson || lesson.agendaRemoval) return { ok: false, error: 'not_found' }
  const old = planOf(state.plans, lessonId)
  if (!canPlan(lesson, old)) return { ok: false, error: 'cancelled' }
  const text = Object.fromEntries(PLAN_FIELDS.map((f) => [f, draft[f].trim()])) as PlanDraft
  if (text.link && !isValidLinkUrl(text.link)) return { ok: false, error: 'invalid_link' }
  if (!old && PLAN_FIELDS.every((f) => !text[f])) return { ok: false, error: 'empty' }

  const { link, ...fields } = text
  const plan: LessonPlan = {
    id: old?.id ?? `plan:${lessonId}`, lessonId, studentId: lesson.studentId, ...fields,
    ...(link ? { link } : {}), createdAt: old?.createdAt ?? now, updatedAt: now,
  }
  const completedTaskIds: string[] = []
  const reopenedTaskIds: string[] = []
  const tasks = state.tasks.map((t): Task => {
    if (t.type !== 'prepare_plan' || t.lessonId !== lessonId) return t
    if (link && t.status === 'pending') {
      completedTaskIds.push(t.id)
      return { ...t, status: 'done', completedAt: now }
    }
    if (!link && isPlanComplete(old) && t.status === 'done') {
      reopenedTaskIds.push(t.id)
      const reopened: Task = { ...t, status: 'pending' }
      delete reopened.completedAt
      return reopened
    }
    return t
  })
  return {
    ok: true, plan, tasks, completedTaskIds, reopenedTaskIds,
    plans: old ? state.plans.map((p) => (p === old ? plan : p)) : [...state.plans, plan],
  }
}

/** Início anterior de uma aula que mudou de data ou horário (mudar só a duração não é reagendar). */
export function previousStart(lesson: Pick<Lesson, 'start' | 'origin' | 'movedFrom'>): Date | undefined {
  const first = lesson.origin?.start ?? lesson.movedFrom
  return first && first.getTime() !== lesson.start.getTime() ? first : undefined
}

export const BOARD_COLUMNS = ['pending', 'planned', 'completed', 'cancelled', 'rescheduled'] as const
export type BoardColumn = (typeof BOARD_COLUMNS)[number]

/**
 * O estado real da aula vem antes do planejamento. Faltas (do aluno ou da professora) ficam na coluna das canceladas,
 * identificadas no cartão: a aula não foi dada. [?]
 */
export function columnOf(lesson: Lesson, plan?: LessonPlan): BoardColumn {
  if (lesson.status === 'cancelled') return lesson.resolution === 'makeup_scheduled' ? 'rescheduled' : 'cancelled'
  if (lesson.status === 'completed') return 'completed'
  if (lesson.status !== 'scheduled') return 'cancelled'
  if (previousStart(lesson)) return 'rescheduled'
  return isPlanComplete(plan) ? 'planned' : 'pending'
}

export interface LessonCardData { lesson: Lesson; plan?: LessonPlan }
export type Board = Record<BoardColumn, LessonCardData[]>

/** Futuras primeiro, da mais próxima para a mais distante; depois as passadas, da mais recente para a mais antiga. */
export const byProximity = (now: Date) => (a: LessonCardData, b: LessonCardData): number => {
  const x = a.lesson.start.getTime() - now.getTime()
  const y = b.lesson.start.getTime() - now.getTime()
  return Number(x < 0) - Number(y < 0) || Math.abs(x) - Math.abs(y) || a.lesson.id.localeCompare(b.lesson.id)
}

/** Um cartão por ocorrência operacional. Aulas removidas da agenda não aparecem; o planejamento delas fica guardado. */
export function buildBoard(lessons: readonly Lesson[], plans: readonly LessonPlan[], now: Date): Board {
  const byLesson = new Map(plans.map((p) => [p.lessonId, p]))
  const board: Board = { pending: [], planned: [], completed: [], cancelled: [], rescheduled: [] }
  for (const lesson of lessons) {
    if (lesson.agendaRemoval) continue
    const plan = byLesson.get(lesson.id)
    board[columnOf(lesson, plan)].push({ lesson, plan })
  }
  const order = byProximity(now)
  for (const column of BOARD_COLUMNS) board[column].sort(order)
  return board
}

export const UPCOMING_DAYS = 7

/** Aulas agendadas que ainda não terminaram, em ordem. */
export function upcomingLessons(lessons: readonly Lesson[], now: Date): Lesson[] {
  return lessons
    .filter((l) => l.status === 'scheduled' && !l.agendaRemoval && !hasEnded(l, now))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}

/** Indicadores: os totais são os das colunas; o progresso considera só as aulas dos próximos dias. */
export function lessonIndicators(board: Board, lessons: readonly Lesson[], plans: readonly LessonPlan[], now: Date) {
  const limit = addDays(now, UPCOMING_DAYS).getTime()
  const soon = upcomingLessons(lessons, now).filter((l) => l.start.getTime() < limit)
  const done = new Set(plans.filter(isPlanComplete).map((p) => p.lessonId))
  const prepared = soon.filter((l) => done.has(l.id)).length
  const absences = board.cancelled.filter((c) => c.lesson.status !== 'cancelled').length
  return {
    pending: board.pending.length, planned: board.planned.length, completed: board.completed.length,
    cancelled: board.cancelled.length - absences, absences, rescheduled: board.rescheduled.length,
    upcoming: soon.length, prepared, progress: soon.length ? Math.round((prepared / soon.length) * 100) : null,
  }
}
