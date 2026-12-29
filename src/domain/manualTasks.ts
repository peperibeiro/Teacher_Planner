// Tarefas manuais (5D). Funcionam sem aluno nem aula. "Atrasada" é calculada pelo prazo, nunca armazenada.
import { isValidKey, parseKey, type DateKey } from './dateKey'
import { dayKey, spDate } from './time'
import type { Lesson, Student, Task } from './types'

export const DEFAULT_CATEGORY = 'Geral'
export const CATEGORY_SUGGESTIONS = ['Geral', 'Aulas', 'Materiais', 'Administrativo', 'Pessoal'] as const

export interface ManualDraft {
  title: string
  description: string
  date: string
  /** Vazio: sem prazo; a data da tarefa passa a ser o limite. */
  deadline: string
  category: string
  studentId: string
  lessonId: string
}

export type ManualErrors = Partial<Record<keyof ManualDraft, string>>
export type ManualResult = { ok: false; errors: ManualErrors } | { ok: true; tasks: Task[]; task: Task }

export const emptyManualDraft = (now: Date): ManualDraft =>
  ({ title: '', description: '', date: dayKey(now), deadline: '', category: DEFAULT_CATEGORY, studentId: '', lessonId: '' })

export const manualDraftOf = (t: Task): ManualDraft => ({
  title: t.title, description: t.description, date: t.date ?? dayKey(t.dueAt), deadline: t.deadline ?? '',
  category: t.category ?? DEFAULT_CATEGORY, studentId: t.studentId ?? '', lessonId: t.lessonId ?? '',
})

/** Fim do dia no calendário de São Paulo: a tarefa só atrasa quando o dia acaba. */
const endOfKey = (key: DateKey): Date => {
  const [y, m, d] = parseKey(key)
  return spDate(y, m - 1, d, 23, 59)
}

/** Cria (sem `editingId`) ou edita uma tarefa manual. Recusado, nada muda. */
export function planManualTask(
  state: { tasks: readonly Task[]; students: readonly Student[]; lessons: readonly Lesson[] },
  draft: ManualDraft,
  now: Date,
  editing: { id?: string; newId: string },
): ManualResult {
  const old = editing.id ? state.tasks.find((t) => t.id === editing.id && t.type === 'manual') : undefined
  const title = draft.title.trim()
  const errors: ManualErrors = {}
  if (editing.id && !old) errors.title = 'Esta tarefa não existe mais.'
  else if (!title) errors.title = 'Informe o título.'
  if (!isValidKey(draft.date)) errors.date = 'Informe a data da tarefa.'
  if (draft.deadline && !isValidKey(draft.deadline)) errors.deadline = 'Prazo inválido.'
  else if (draft.deadline && !errors.date && draft.deadline < draft.date) errors.deadline = 'O prazo não pode ser anterior à data da tarefa.'

  // Um vínculo já salvo continua válido mesmo que a aula tenha saído da agenda depois.
  const keptLesson = draft.lessonId !== '' && draft.lessonId === old?.lessonId
  const lesson = state.lessons.find((l) => l.id === draft.lessonId)
  if (draft.lessonId && !lesson && !keptLesson) errors.lessonId = 'Aula não encontrada.'
  const studentId = lesson?.studentId ?? (keptLesson ? old!.studentId : draft.studentId)
  if (lesson && draft.studentId && draft.studentId !== lesson.studentId) errors.lessonId = 'A aula é de outro aluno.'
  if (studentId && !lesson && !keptLesson && !state.students.some((s) => s.id === studentId)) errors.studentId = 'Aluno não encontrado.'
  if (Object.keys(errors).length) return { ok: false, errors }

  const task: Task = {
    id: old?.id ?? editing.newId, type: 'manual', title, description: draft.description.trim(),
    category: draft.category.trim() || DEFAULT_CATEGORY, date: draft.date,
    ...(draft.deadline ? { deadline: draft.deadline } : {}),
    ...(studentId ? { studentId } : {}), ...(draft.lessonId ? { lessonId: draft.lessonId } : {}),
    dueAt: endOfKey(draft.deadline || draft.date), createdAt: old?.createdAt ?? now,
    status: old?.status ?? 'pending', ...(old?.completedAt ? { completedAt: old.completedAt } : {}),
  }
  return { ok: true, task, tasks: old ? state.tasks.map((t) => (t === old ? task : t)) : [...state.tasks, task] }
}

/** Só tarefa manual concluída pode ser reaberta à mão; as automáticas seguem a regra de origem. */
export function reopenManual(tasks: readonly Task[], id: string): Task[] {
  return tasks.map((t): Task => {
    if (t.id !== id || t.type !== 'manual' || t.status !== 'done') return t
    const open: Task = { ...t, status: 'pending' }
    delete open.completedAt
    return open
  })
}
