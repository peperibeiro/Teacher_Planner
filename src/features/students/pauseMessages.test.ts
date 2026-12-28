// Tarefa 8.2: ordem das notas do cartão e textos ao cancelar uma pausa criada depois de um retorno programado.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { dayKey } from '@/domain/calendar'
import { weeklyPlan } from '@/domain/studentList'
import { useDataStore } from '@/stores/data'
import { NOW } from '@/test/helpers'
import StudentStatusDrawer from './StudentStatusDrawer.vue'
import { useStatusDialog } from './useStatusDialog'

const TODAY = '2026-12-21'
const RETURN = '2027-01-10'
let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

/** Maria: pausa de `first` até o retorno em 10/01 e, se informada, uma nova pausa em `next`. */
async function setup(next: string | null, first = TODAY) {
  const data = useDataStore()
  await data.load()
  data.pauseStudent('maria', first, { withdrawRegular: true })
  // uma pausa que ainda não começou só tem retorno se o intervalo já estiver registrado
  if (first === TODAY) data.resumeStudent('maria', RETURN)
  else data.students = data.students.map((s) => (s.id === 'maria' ? { ...s, status: 'active', pauses: [{ from: first, to: '2027-01-09' }] } : s))
  const original = [...data.lessons]
  if (next) expect(data.pauseStudent('maria', next, { withdrawRegular: true }).ok).toBe(true)
  return { data, original }
}
const resume = () => effectScope().run(() => useStatusDialog(() => 'resume', () => 'maria'))!
const notes = (data: ReturnType<typeof useDataStore>) => weeklyPlan(data.studentsById.maria!, TODAY).notes.filter((n) => /programad/.test(n))
const ids = (list: ReturnType<typeof useDataStore>['lessons']) => list.map((l) => l.id).sort()

describe('cartão', () => {
  it.each([[RETURN, '10/01/2027'], ['2027-01-15', '15/01/2027']])('retorno antes da nova pausa em %s', async (next, br) => {
    const { data } = await setup(next)
    expect(notes(data)).toEqual(['Retorno programado para 10/01/2027', `Pausa programada para ${br}`])
  })

  it('pausa anterior ainda por começar: início, retorno e nova pausa em ordem', async () => {
    const { data } = await setup('2027-01-15', '2026-12-28')
    expect(notes(data)).toEqual(['Pausa programada para 28/12/2026', 'Retorno programado para 10/01/2027', 'Pausa programada para 15/01/2027'])
  })
})

describe('reativar cancela só a nova pausa', () => {
  it.each([RETURN, '2027-01-15'])('mantém a anterior e não devolve aulas antes do retorno (nova pausa em %s)', async (next) => {
    const { data, original } = await setup(next)
    expect(resume().confirm()).toBe('A pausa programada de Maria Clara foi cancelada. A pausa anterior permanece: as aulas voltam só em 10/01/2027.')
    expect(data.studentsById.maria).toMatchObject({ status: 'active', pauses: [{ from: TODAY, to: '2027-01-09' }] })
    expect(ids(data.lessons)).toEqual(ids(original))
    const upcoming = data.lessons.filter((l) => l.studentId === 'maria' && l.status === 'scheduled' && l.start.getTime() > NOW.getTime())
    expect(upcoming.length).toBeGreaterThan(0)
    expect(upcoming.every((l) => dayKey(l.start) >= RETURN)).toBe(true)
    expect(notes(data)).toEqual(['Retorno programado para 10/01/2027'])
  })

  it('pausa anterior ainda por começar: diz quando as aulas param e voltam', async () => {
    const { data } = await setup('2027-01-15', '2026-12-28')
    expect(resume().confirm()).toBe('A pausa programada de Maria Clara foi cancelada. A pausa anterior permanece: as aulas param em 28/12/2026 e voltam em 10/01/2027.')
    expect(data.studentsById.maria!.pauses).toEqual([{ from: '2026-12-28', to: '2027-01-09' }])
  })

  it('sem pausa anterior, a mensagem continua a mesma', async () => {
    const data = useDataStore()
    await data.load()
    data.pauseStudent('maria', '2027-01-15', { withdrawRegular: true })
    expect(resume().confirm()).toBe('A pausa programada de Maria Clara foi cancelada. As aulas continuam.')
  })
})

describe('painel antes de confirmar', () => {
  async function html() {
    const context: { teleports?: Record<string, string> } = {}
    await renderToString(createSSRApp(StudentStatusDrawer, { mode: 'resume', studentId: 'maria' }).use(pinia), context)
    return context.teleports!.body!.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ')
  }

  it('informa que só a nova pausa sai e quando as aulas voltam', async () => {
    await setup('2027-01-15')
    const out = await html()
    expect(out).toContain('Reativar cancela apenas a nova pausa')
    expect(out).toContain('A pausa anterior permanece: as aulas voltam só em 10/01/2027.')
    expect(out).not.toContain('as aulas continuam')
  })

  it('sem pausa anterior mantém o texto original', async () => {
    const data = useDataStore()
    await data.load()
    data.pauseStudent('maria', '2027-01-15', { withdrawRegular: true })
    expect(await html()).toContain('Reativar cancela a pausa programada e as aulas continuam.')
  })
})
