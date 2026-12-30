// Avaliação por aula (5A): store e interface. Sem DOM: telas por SSR e fluxo pelo composable.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { emptyDraft, type EvaluationDraft } from '@/domain/evaluation'
import { spDate } from '@/domain/time'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import EvaluationHistory from './EvaluationHistory.vue'
import LessonEvaluationActions from './LessonEvaluationActions.vue'
import PreviousSuggestions from './PreviousSuggestions.vue'
import { useEvaluationForm } from './useEvaluationForm'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

const filled: EvaluationDraft = {
  ...emptyDraft(), participation: 'good', comprehension: 'good', reading: 'average', writing: 'average',
  pronunciation: 'insufficient', engagement: 'good', content: 'incomplete', evolved: 'no', notes: 'Chegou cansada', suggestions: 'Retomar past simple',
}
const first = lessonAt('um', 'maria', spDate(2026, 11, 21, 7, 0))
const second = lessonAt('dois', 'maria', spDate(2026, 11, 21, 8, 0))
const next = lessonAt('tres', 'maria', spDate(2026, 11, 21, 15, 0))

/** Só as aulas do teste, para Maria. As duas primeiras são concluídas pela store, criando as tarefas. */
async function setup() {
  const data = useDataStore()
  await data.load()
  data.allLessons = [...data.allLessons.filter((l) => l.studentId !== 'maria'), first, second, next]
  data.allTasks = data.allTasks.filter((t) => t.studentId !== 'maria')
  data.setLessonOutcome('um', 'completed')
  data.setLessonOutcome('dois', 'completed')
  return data
}
const lesson = (id: string) => useDataStore().lessons.find((l) => l.id === id)!
const reviewTasks = () => useDataStore().allTasks.filter((t) => t.studentId === 'maria' && t.type === 'review_lesson')
const render = async (component: Component, props: Record<string, unknown>) => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  return (await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia).use(router))).replace(/<!--.*?-->/g, '')
}
const flow = (id: string) => effectScope().run(() => useEvaluationForm(() => id))!

describe('store', () => {
  it('salva, conclui a tarefa existente preservando o id e não duplica', async () => {
    const data = await setup()
    const ids = reviewTasks().map((t) => t.id)
    const pending = data.summary.pendingTasks
    expect(data.saveEvaluation('um', filled).ok).toBe(true)
    expect(data.saveEvaluation('um', { ...filled, reading: 'good' }).ok).toBe(true)
    expect(data.evaluations).toHaveLength(1)
    expect(data.evaluations[0]!.reading).toBe('good')
    expect(reviewTasks().map((t) => [t.id, t.status])).toEqual([[ids[0], 'done'], [ids[1], 'pending']])
    expect(data.summary.pendingTasks).toBe(pending - 1)
    expect(data.notifications.filter((n) => n.taskId === ids[0]).every((n) => n.read)).toBe(true)
    expect(lesson('um')).not.toHaveProperty('participation')
  })

  it('correção para falta preserva a avaliação; voltar a concluída não reabre a tarefa', async () => {
    const data = await setup()
    data.saveEvaluation('um', filled)
    data.setLessonOutcome('um', 'student_absence')
    expect(data.evaluations).toHaveLength(1)
    expect(data.saveEvaluation('um', filled).ok).toBe(false)
    data.setLessonOutcome('um', 'completed')
    expect(reviewTasks().filter((t) => t.lessonId === 'um').map((t) => t.status)).toEqual(['done'])
  })

  it('arquivar o aluno preserva avaliações, vínculos e permite editar o histórico', async () => {
    const data = await setup()
    data.saveEvaluation('um', filled)
    const saved = data.evaluations
    expect(data.archiveStudent('maria', { withdrawRegular: true }).ok).toBe(false) // a aula avulsa das 15h bloqueia
    data.cancelLesson('tres', { reason: 'x', by: 'student' })
    expect(data.archiveStudent('maria', { withdrawRegular: true }).ok).toBe(true)
    expect(data.evaluations).toBe(saved)
    expect(data.lessons.some((l) => l.id === 'um')).toBe(true)
    expect(data.saveEvaluation('um', { ...filled, notes: 'Revisado' }).ok).toBe(true)
    expect(data.evaluations[0]).toMatchObject({ lessonId: 'um', notes: 'Revisado' })
  })

  it('reagendar a aula seguinte mantém a sugestão sem copiá-la', async () => {
    const data = await setup()
    data.saveEvaluation('dois', filled)
    expect(await render(PreviousSuggestions, { lesson: lesson('tres') })).toContain('Retomar past simple')
    expect(data.changeLesson('tres', { date: '2026-12-22', time: '15:00', durationMinutes: 30 }).ok).toBe(true)
    expect(await render(PreviousSuggestions, { lesson: lesson('tres') })).toContain('Retomar past simple')
    expect(data.evaluations).toHaveLength(1)
    expect(JSON.stringify(data.allLessons)).not.toContain('Retomar past simple')
  })
})

describe('interface', () => {
  it('mostra pendente, depois consulta e edição', async () => {
    const data = await setup()
    let html = await render(LessonEvaluationActions, { lesson: lesson('um') })
    expect(html).toContain('Avaliação pendente')
    expect(html).toContain('Avaliar aula')
    data.saveEvaluation('um', filled)
    html = await render(LessonEvaluationActions, { lesson: lesson('um') })
    expect(html).toContain('Ver avaliação')
    expect(html).toContain('Editar avaliação')
    expect(html).not.toContain('pendente')
  })

  it('não oferece avaliação nem mostra seção de sugestões quando não cabe', async () => {
    await setup()
    expect((await render(LessonEvaluationActions, { lesson: lesson('tres') })).trim()).toBe('')
    expect((await render(PreviousSuggestions, { lesson: lesson('tres') })).trim()).toBe('')
  })

  it('o formulário aponta os obrigatórios, salva, reabre preenchido e atualiza', async () => {
    const data = await setup()
    const c = flow('um')
    c.start()
    c.submit()
    expect(c.error.value).toBe('incomplete')
    expect(c.fieldError('reading')).toBe('Escolha uma opção.')
    expect(data.evaluations).toEqual([])
    Object.assign(c.form, filled)
    c.submit()
    expect([c.open.value, c.feedback.value]).toEqual([false, 'Avaliação salva.'])
    c.start()
    expect(c.form).toMatchObject(filled)
    c.submit()
    expect(c.feedback.value).toBe('Avaliação atualizada.')
    expect(data.evaluations).toHaveLength(1)
  })

  it('lista o histórico com data, aula, critérios, evolução e textos', async () => {
    const data = await setup()
    expect(await render(EvaluationHistory, { studentId: 'maria' })).toContain('Nenhuma avaliação registrada')
    data.saveEvaluation('um', filled)
    data.saveEvaluation('dois', { ...filled, evolved: 'yes', evolutionNotes: 'Mais fluente', notes: 'Segunda' })
    const html = await render(EvaluationHistory, { studentId: 'maria' })
    for (const text of ['07:00', '30 min', 'Participação', 'Insuficiente', 'Incompleto', 'Mais fluente', 'Chegou cansada', 'Retomar past simple', 'Editar avaliação']) expect(html).toContain(text)
    expect(html.indexOf('Segunda')).toBeLessThan(html.indexOf('Chegou cansada'))
  })
})
