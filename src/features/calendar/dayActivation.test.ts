// Etapa 4C: duplo clique no calendário mensal (decisão por dia, memória do primeiro clique, filtros e perfil).
// Os eventos reais do mouse são conferidos no navegador.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { indexLessonsByDay } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import { useStudentCalendar } from '@/features/students/useStudentCalendar'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import { createClickMemory, dayActivation } from './dayActivation'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

const day = spDate(2026, 11, 27, 0, 0)
const a = lessonAt('a', 'maria', spDate(2026, 11, 27, 9, 0))
const b = lessonAt('b', 'pedro', spDate(2026, 11, 27, 11, 0), { kind: 'makeup' })

describe('duplo clique', () => {
  it('sem aulas, vai para a lista; com uma, abre; com várias, vai para a lista', () => {
    expect(dayActivation(indexLessonsByDay([]), day)).toEqual({ kind: 'list' })
    expect(dayActivation(indexLessonsByDay([a]), day)).toEqual({ kind: 'lesson', lessonId: 'a' })
    expect(dayActivation(indexLessonsByDay([a, b]), day)).toEqual({ kind: 'list' })
  })

  it('cancelada continua acessível e vale o dia de início', () => {
    const late = lessonAt('n', 'maria', spDate(2026, 11, 27, 23, 30), { durationMinutes: 60, status: 'cancelled' })
    expect(dayActivation(indexLessonsByDay([late]), day)).toEqual({ kind: 'lesson', lessonId: 'n' })
    expect(dayActivation(indexLessonsByDay([late]), spDate(2026, 11, 28, 0, 0))).toEqual({ kind: 'list' })
  })

  it('respeita o filtro de aluno, a remoção e o calendário do perfil', async () => {
    const data = useDataStore()
    await data.load()
    data.allLessons = [a, b]
    const agenda = useAgendaStore()
    expect(dayActivation(agenda.lessonsByDay, day)).toEqual({ kind: 'list' })
    agenda.setFilter('pedro')
    expect(dayActivation(agenda.lessonsByDay, day)).toEqual({ kind: 'lesson', lessonId: 'b' })
    const profile = effectScope().run(() => useStudentCalendar(() => data.lessons.filter((l) => l.studentId === 'maria')))!
    expect(dayActivation(profile.lessonsByDay.value, day)).toEqual({ kind: 'lesson', lessonId: 'a' })
    agenda.setFilter(null)
    data.removeLessonFromAgenda('b')
    expect(dayActivation(agenda.lessonsByDay, day)).toEqual({ kind: 'lesson', lessonId: 'a' })
  })

  it('vale para o dia do primeiro clique, uma única vez; teclado não arma o duplo clique', () => {
    const memory = createClickMemory()
    memory.click(1, day)
    memory.click(2, spDate(2027, 0, 3, 0, 0)) // a grade mudou de mês entre os dois cliques
    expect(memory.take()).toBe(day)
    expect(memory.take()).toBeUndefined()
    memory.click(0, day)
    expect(memory.take()).toBeUndefined()
  })
})
