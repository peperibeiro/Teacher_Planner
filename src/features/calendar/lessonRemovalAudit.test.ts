// Auditoria da 4A.4: "Desfazer" não pode ser apagado por outro aviso, e desfazer considera a recorrência ainda não gerada.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ToastHost from '@/components/ToastHost.vue'
import { dayKey } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import { useDataStore } from '@/stores/data'
import { TOAST_MS, useToastStore } from '@/stores/toast'
import { lessonAt, NOW } from '@/test/helpers'
import { removeWithUndo } from './lessonRemoval'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = useDataStore()
  await data.load()
  return data
}
const maria = (day: string) => useDataStore().allLessons.find((l) => l.studentId === 'maria' && dayKey(l.start) === day)!
const undos = () => useToastStore().items.filter((t) => t.action)

describe('avisos não apagam um Desfazer válido', () => {
  it('duas remoções mantêm as duas ações, cada uma com o seu prazo', async () => {
    const data = await setup()
    const toast = useToastStore()
    const [a, b] = [maria('2026-12-28').id, maria('2026-12-31').id]
    removeWithUndo(a)
    vi.advanceTimersByTime(2000)
    removeWithUndo(b)
    expect(undos()).toHaveLength(2)

    toast.runAction(undos()[0]!.id) // desfaz a primeira
    expect(data.lessons.some((l) => l.id === a)).toBe(true)
    expect(data.lessons.some((l) => l.id === b)).toBe(false)
    expect(undos()).toHaveLength(1) // o aviso "restaurada" não apagou a outra ação

    vi.advanceTimersByTime(TOAST_MS)
    expect(toast.items).toEqual([])
    expect(data.lessons.some((l) => l.id === b)).toBe(false)
  })

  it('um aviso comum ou de erro não substitui o Desfazer, e a ação roda uma vez só', async () => {
    const data = await setup()
    const toast = useToastStore()
    const id = maria('2026-12-28').id
    removeWithUndo(id)
    const undo = undos()[0]!.id
    toast.show({ message: 'outro' })
    toast.show({ tone: 'error', message: 'erro' })
    expect(toast.items.map((t) => t.message)).toEqual(['Aula removida da agenda.', 'erro'])
    toast.runAction(undo)
    toast.runAction(undo)
    expect(data.lessons.filter((l) => l.id === id)).toHaveLength(1)
  })

  it('a tela mostra um botão Desfazer por remoção pendente', async () => {
    await setup()
    removeWithUndo(maria('2026-12-28').id)
    removeWithUndo(maria('2026-12-31').id)
    const html = await renderToString(createSSRApp({ render: () => h(ToastHost) }).use(pinia))
    expect(html.match(/data-toast-action/g)).toHaveLength(2)
  })
})

describe('desfazer considera a programação ainda não gerada', () => {
  // 03/05/2027 é uma segunda, bem além dos 90 dias; a Maria Clara tem aula semanal às 09:00.
  const far = (hour: number) => lessonAt('avulsa', 'joana', spDate(2027, 4, 3, hour, 30), { durationMinutes: 60 })

  it('recusa quando há aula recorrente futura no mesmo horário, sem restaurar nada', async () => {
    const data = await setup()
    data.allLessons = [...data.allLessons, far(9)]
    expect(data.removeLessonFromAgenda('avulsa').ok).toBe(true)
    const [lessons, tasks] = [data.allLessons, data.allTasks]
    const result = data.restoreLessonToAgenda('avulsa')
    expect(result).toMatchObject({ ok: false, error: 'conflict' })
    expect(!result.ok && result.conflicts[0]!.other.studentId).toBe('maria')
    expect(data.allLessons).toBe(lessons)
    expect(data.allTasks).toBe(tasks)
  })

  it('aceita quando o horário está livre, e quando a ocorrência regular foi removida', async () => {
    const data = await setup()
    data.allLessons = [...data.allLessons, far(14)]
    data.removeLessonFromAgenda('avulsa')
    expect(data.restoreLessonToAgenda('avulsa').ok).toBe(true)
    // A própria ocorrência recorrente removida não conflita consigo mesma.
    const id = maria('2026-12-28').id
    data.removeLessonFromAgenda(id)
    expect(data.restoreLessonToAgenda(id).ok).toBe(true)
  })

  it('recusa quando a programação mudou e a reconciliação apagaria a aula', async () => {
    const data = await setup()
    const id = maria('2026-12-28').id
    data.removeLessonFromAgenda(id)
    const s = data.studentsById.maria!
    expect(data.saveStudent({
      name: s.name, level: s.level, objective: s.objective, notes: s.notes, colorKey: s.colorKey, priceCents: s.priceCents, absencePolicy: s.absencePolicy,
      startDate: s.schedule.startDate, slots: s.schedule.slots.map(({ weekday, startTime }) => ({ weekday, startTime, durationMinutes: 30 })),
    }, { id: 'maria' }).ok).toBe(true)
    expect(data.restoreLessonToAgenda(id)).toMatchObject({ ok: false, error: 'not_in_schedule' })
    expect(data.allLessons.find((l) => l.id === id)!.agendaRemoval).toBeDefined()
  })
})
