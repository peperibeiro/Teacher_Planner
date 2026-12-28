import { describe, expect, it } from 'vitest'
import { lessonAt, NOW } from '@/test/helpers'
import { canEvaluate, emptyDraft, evaluationHistory, missingFields, planEvaluation, previousSuggestions, REQUIRED_FIELDS, type EvaluationDraft } from './evaluation'
import { canCompleteManually } from './tasks'
import { spDate } from './time'
import type { Lesson, LessonEvaluation, Task } from './types'

const filled = (over: Partial<EvaluationDraft> = {}): EvaluationDraft => ({
  ...emptyDraft(), participation: 'good', comprehension: 'average', reading: 'insufficient', writing: 'good',
  pronunciation: 'average', engagement: 'good', content: 'complete', evolved: 'yes', ...over,
})
// NOW: 21/12/2026 10:00. Três aulas no dia 20 e futuras a partir do dia 21.
const at = (id: string, day: number, hour: number, over: Partial<Lesson> = {}) => lessonAt(id, 'maria', spDate(2026, 11, day, hour, 0), over)
const done = (id: string, day: number, hour: number, over: Partial<Lesson> = {}) => at(id, day, hour, { status: 'completed', ...over })
const task = (id: string, lessonId: string, over: Partial<Task> = {}): Task =>
  ({ id, type: 'review_lesson', studentId: 'maria', lessonId, title: 'Avaliar aula', description: '', createdAt: NOW, dueAt: NOW, status: 'pending', ...over })
const save = (lessons: Lesson[], id: string, draft = filled(), evaluations: LessonEvaluation[] = [], tasks: Task[] = []) => {
  const r = planEvaluation({ lessons, tasks, evaluations }, id, draft, NOW)
  if (!r.ok) throw new Error(r.error)
  return r
}
const withSuggestion = (lessons: Lesson[], ...ids: string[]) =>
  ids.reduce<LessonEvaluation[]>((all, id) => save(lessons, id, filled({ suggestions: `Rever ${id}` }), all).evaluations, [])
const shown = (lessons: Lesson[], evaluations: LessonEvaluation[], id: string) =>
  previousSuggestions(lessons, evaluations, lessons.find((l) => l.id === id)!, NOW)?.text

describe('validação e elegibilidade', () => {
  it('exige todos os campos obrigatórios e só eles', () => {
    expect(missingFields(emptyDraft())).toEqual(REQUIRED_FIELDS)
    expect(missingFields(filled())).toEqual([])
    for (const f of REQUIRED_FIELDS) expect(missingFields(filled({ [f]: '' }))).toEqual([f])
    expect(missingFields(filled({ reading: 'otimo' as never }))).toEqual(['reading'])
  })

  it.each(['scheduled', 'cancelled', 'student_absence', 'teacher_absence'] as const)('não avalia aula %s', (status) => {
    const lessons = [at('a', 20, 9, { status })]
    expect(canEvaluate(lessons[0]!)).toBe(false)
    expect(planEvaluation({ lessons, tasks: [], evaluations: [] }, 'a', filled(), NOW)).toMatchObject({ ok: false, error: 'not_completed' })
  })

  it('não avalia aula inexistente, removida ou com campos faltando', () => {
    const removed = done('a', 20, 9, { agendaRemoval: { removedAt: NOW, previousStatus: 'scheduled', taskIds: [] } })
    const state = { lessons: [removed, done('b', 20, 10)], tasks: [], evaluations: [] }
    expect(planEvaluation(state, 'x', filled(), NOW)).toMatchObject({ ok: false, error: 'not_found' })
    expect(planEvaluation(state, 'a', filled(), NOW)).toMatchObject({ ok: false, error: 'not_completed' })
    expect(planEvaluation(state, 'b', filled({ content: '' }), NOW)).toMatchObject({ ok: false, error: 'incomplete', missing: ['content'] })
  })
})

describe('criação, edição e tarefa', () => {
  const lessons = [done('a', 20, 9), done('b', 20, 14)]

  it('cria a entidade sem alterar a aula e descarta textos vazios', () => {
    const before = structuredClone(lessons)
    const r = save(lessons, 'a', filled({ notes: '  ', suggestions: ' Ler em voz alta ' }))
    expect(r.created).toBe(true)
    expect(r.evaluation).toMatchObject({ id: 'evaluation:a', lessonId: 'a', studentId: 'maria', evolved: true, suggestions: 'Ler em voz alta' })
    expect(r.evaluation).not.toHaveProperty('notes')
    expect(r.evaluation).not.toHaveProperty('evolutionNotes')
    expect(lessons).toEqual(before)
  })

  it('editar mantém id e criação, sem duplicar', () => {
    const first = save(lessons, 'a', filled({ notes: 'x' }))
    const later = spDate(2026, 11, 22, 9, 0)
    const r = planEvaluation({ lessons, tasks: [], evaluations: first.evaluations }, 'a', filled({ reading: 'good' }), later)
    if (!r.ok) throw new Error(r.error)
    expect(r.created).toBe(false)
    expect(r.evaluations).toHaveLength(1)
    expect(r.evaluation).toMatchObject({ id: 'evaluation:a', reading: 'good', createdAt: NOW, updatedAt: later })
    expect(r.evaluation).not.toHaveProperty('notes')
  })

  it('duas aulas no mesmo dia têm avaliações independentes', () => {
    const a = save(lessons, 'a')
    const b = save(lessons, 'b', filled({ participation: 'insufficient' }), a.evaluations)
    expect(b.evaluations.map((e) => [e.lessonId, e.participation])).toEqual([['a', 'good'], ['b', 'insufficient']])
  })

  it('conclui só a tarefa da própria aula, com o mesmo id, sem criar outra', () => {
    const tasks = [task('t-a', 'a'), task('t-b', 'b'), task('plano', 'a', { type: 'prepare_plan' })]
    const r = save(lessons, 'a', filled(), [], tasks)
    expect(r.tasks.map((t) => [t.id, t.status])).toEqual([['t-a', 'done'], ['t-b', 'pending'], ['plano', 'pending']])
    expect(r.completedTaskIds).toEqual(['t-a'])
    const again = save(lessons, 'a', filled(), r.evaluations, r.tasks)
    expect(again.tasks).toBe(r.tasks)
    expect(save(lessons, 'b').tasks).toEqual([])
  })

  it('"Avaliar aula" não se conclui manualmente', () => {
    expect(canCompleteManually({ type: 'review_lesson' })).toBe(false)
  })
})

describe('sugestões para a próxima aula', () => {
  it('aparecem só na próxima aula válida, inclusive no mesmo dia', () => {
    const lessons = [done('a', 20, 9), done('b', 20, 11), at('c', 20, 15, { status: 'cancelled' }), at('d', 22, 9), at('e', 23, 9)]
    const ev = withSuggestion(lessons, 'a', 'b')
    expect(shown(lessons, ev, 'b')).toBe('Rever a')
    expect(shown(lessons, ev, 'd')).toBe('Rever b')
    expect(shown(lessons, ev, 'e')).toBeUndefined()
    expect(shown(lessons, ev, 'a')).toBeUndefined()
    expect(shown(lessons, ev, 'c')).toBeUndefined()
  })

  it('pula canceladas, faltas, removidas e agendadas vencidas; avulsas e reposições contam', () => {
    const removal = { removedAt: NOW, previousStatus: 'scheduled' as const, taskIds: [] }
    const lessons = [
      done('a', 18, 9, { ruleId: 'r' }), at('canc', 19, 9, { status: 'cancelled' }), at('falta', 19, 10, { status: 'student_absence' }),
      at('prof', 19, 11, { status: 'teacher_absence' }), at('rem', 19, 12, { agendaRemoval: removal }), at('vencida', 20, 9),
      at('rep', 22, 9, { kind: 'makeup', makeupForId: 'canc' }), at('avulsa', 23, 9),
    ]
    const ev = withSuggestion(lessons, 'a')
    expect(shown(lessons, ev, 'rep')).toBe('Rever a')
    expect(shown(lessons, ev, 'avulsa')).toBeUndefined()
    expect(shown(lessons, ev, 'falta')).toBeUndefined()
    expect(shown(lessons, ev, 'rem')).toBeUndefined()
  })

  it('acompanham reagendamento e cancelamento, sem perder a avaliação', () => {
    const lessons = [done('a', 20, 9), at('b', 22, 9), at('c', 23, 9)]
    const ev = withSuggestion(lessons, 'a')
    const moved = lessons.map((l) => (l.id === 'b' ? { ...l, start: spDate(2026, 11, 24, 9, 0) } : l))
    expect([shown(moved, ev, 'c'), shown(moved, ev, 'b')]).toEqual(['Rever a', undefined])
    const cancelled = lessons.map((l) => (l.id === 'b' ? { ...l, status: 'cancelled' as const } : l))
    expect(shown(cancelled, ev, 'c')).toBe('Rever a')
    expect(ev).toHaveLength(1)
  })

  it('não vêm de outro aluno nem de avaliação sem sugestão ou de aula corrigida', () => {
    const lessons = [done('a', 18, 9), lessonAt('outro', 'joao', spDate(2026, 11, 19, 9, 0), { status: 'completed' }), at('b', 22, 9)]
    const ev = withSuggestion(lessons, 'a', 'outro')
    expect(shown(lessons, ev, 'b')).toBe('Rever a')
    expect(shown(lessons, save(lessons, 'a').evaluations, 'b')).toBeUndefined()
    const corrected = lessons.map((l) => (l.id === 'a' ? { ...l, status: 'student_absence' as const } : l))
    expect(shown(corrected, ev, 'b')).toBeUndefined()
  })
})

describe('histórico', () => {
  it('é por aluno, da aula mais recente para a mais antiga', () => {
    const lessons = [done('a', 18, 9), done('b', 20, 9), done('c', 20, 11), lessonAt('o', 'joao', spDate(2026, 11, 20, 9, 0), { status: 'completed' })]
    const ev = withSuggestion(lessons, 'b', 'a', 'o', 'c')
    expect(evaluationHistory(lessons, ev, 'maria').map((r) => r.lesson.id)).toEqual(['c', 'b', 'a'])
  })
})
