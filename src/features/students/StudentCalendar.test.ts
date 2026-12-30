// Calendário do perfil (Tarefa 9B). Sem DOM: estado e isolamento pelo composable, conteúdo por SSR.
// A navegação de meses é interna ao MonthCalendar e o clique é conferido no navegador.
import { addDays } from 'date-fns'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { dayKey, lessonsForDay } from '@/domain/calendar'
import type { Lesson } from '@/domain/types'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { NOW } from '@/test/helpers'
import StudentDetailView from '@/views/StudentDetailView.vue'
import StudentCalendar from './StudentCalendar.vue'
import { useStudentCalendar } from './useStudentCalendar'
import { useStudentProfile } from './useStudentProfile'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

async function setup(id = 'maria') {
  const data = useDataStore()
  await data.load()
  const scope = effectScope()
  const [profile, calendar] = scope.run(() => {
    const p = useStudentProfile(() => data.studentsById[id]!)
    return [p, useStudentCalendar(() => p.lessons.value)] as const
  })!
  const indexed = () => [...calendar.lessonsByDay.value.values()].flat()
  return { data, profile, calendar, indexed }
}
async function render(component: Parameters<typeof h>[0], props: Record<string, unknown>) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/alunos/maria?aba=analise')
  const html = await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia).use(router))
  return html.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ')
}

describe('dados do calendário do aluno', () => {
  it('indexa todas as aulas do aluno e nenhuma de outro', async () => {
    const { data, indexed } = await setup()
    const own = data.lessons.filter((l) => l.studentId === 'maria')
    expect(own.length).toBeGreaterThan(0)
    expect(indexed()).toHaveLength(own.length)
    expect(indexed().every((l) => l.studentId === 'maria')).toBe(true)
  })

  it('mantém canceladas e reposições e agrupa por dia em ordem de horário', async () => {
    const { data, calendar, indexed } = await setup()
    const base = data.lessons.find((l) => l.studentId === 'maria')!
    const late: Lesson = { ...base, id: 'repo', kind: 'makeup', start: new Date(base.start.getTime() + 3 * 3600_000) }
    const early: Lesson = { ...base, id: 'canc', status: 'cancelled' }
    data.allLessons = [late, early]
    expect(indexed().map((l) => l.id)).toEqual(['canc', 'repo'])
    expect([...calendar.lessonsByDay.value.keys()]).toEqual([dayKey(base.start)])
    expect(lessonsForDay(calendar.lessonsByDay.value, base.start)).toHaveLength(2)
  })

  it('não recria o índice ao selecionar um dia ou trocar o modo', async () => {
    const { calendar } = await setup()
    const index = calendar.lessonsByDay.value
    calendar.select(addDays(calendar.selected.value, 3))
    calendar.mode.value = 'week'
    expect(calendar.lessonsByDay.value).toBe(index)
  })
})

describe('navegação local', () => {
  it('começa no mês, no dia de data.now', async () => {
    const { data, calendar } = await setup()
    expect(calendar.mode.value).toBe('month')
    expect(dayKey(calendar.selected.value)).toBe(dayKey(data.now))
  })

  it('seleciona dias, semanas e outro mês e atualiza a lista do dia', async () => {
    const { calendar } = await setup()
    const start = calendar.selected.value
    for (const days of [1, -1, 7, -7, 40]) {
      const target = addDays(start, days)
      calendar.select(target)
      expect(dayKey(calendar.selected.value)).toBe(dayKey(target))
      expect(calendar.dayLessons.value).toEqual(lessonsForDay(calendar.lessonsByDay.value, target))
    }
  })

  it('abre o painel de detalhes compartilhado com a aula escolhida', async () => {
    const { calendar, indexed } = await setup()
    calendar.open(indexed()[0]!.id)
    expect(useUiStore().openLessonId).toBe(indexed()[0]!.id)
  })

  it('não lê nem altera a agenda de Home e Calendário', async () => {
    const data = useDataStore()
    await data.load()
    const agenda = useAgendaStore()
    agenda.setFilter('pedro')
    agenda.mode = 'day'
    const { calendar, indexed } = await setup()
    const selected = agenda.selected
    calendar.select(addDays(calendar.selected.value, 10))
    calendar.mode.value = 'week'
    expect(indexed().every((l) => l.studentId === 'maria')).toBe(true)
    expect([agenda.studentFilter, agenda.mode, agenda.selected]).toEqual(['pedro', 'day', selected])
  })
})

describe('renderização', () => {
  it('o perfil mostra a seção, os três modos e o mês, só com o aluno', async () => {
    const data = useDataStore()
    await data.load()
    const html = await render(StudentDetailView, { id: 'maria' })
    const section = html.slice(html.indexOf('Calendário de aulas'))
    for (const text of ['Mensal', 'Semanal', 'Diária', 'Mês anterior', 'Próximo mês', 'aria-current="date"', 'Maria']) expect(section).toContain(text)
    for (const other of data.students.filter((s) => s.id !== 'maria')) expect(section).not.toContain(other.name.split(' ')[0])
  })

  it('sem aulas, mantém o calendário e explica o vazio', async () => {
    await useDataStore().load()
    const html = await render(StudentCalendar, { lessons: [] })
    expect(html).toContain('ainda não tem aulas')
    expect(html).toContain('Nenhuma aula neste dia.')
    expect(html).toContain('role="grid"')
  })
})
