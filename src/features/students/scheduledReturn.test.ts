// Tarefa 8.1: nova pausa não pode começar antes do retorno já programado.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { planPause, scheduledReturn } from '@/domain/studentPlan'
import { useDataStore } from '@/stores/data'
import { NOW } from '@/test/helpers'
import StudentStatusDrawer from './StudentStatusDrawer.vue'
import { useStatusDialog } from './useStatusDialog'

// Hoje: 21/12/2026. Maria pausada hoje e reativada com retorno em 10/01/2027.
const RETURN = '2027-01-10'
let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

async function setup(withReturn = true) {
  const data = useDataStore()
  await data.load()
  if (withReturn) {
    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    data.resumeStudent('maria', RETURN)
  }
  const dialog = () => {
    const d = effectScope().run(() => useStatusDialog(() => 'pause', () => 'maria'))!
    d.withdraw.value = true
    return d
  }
  return { data, dialog }
}
const ctx = (data: ReturnType<typeof useDataStore>) => ({ students: data.students, lessons: data.lessons, activeIndex: data.activeIndex, now: data.now })

describe('domínio', () => {
  it('identifica o retorno futuro como o dia seguinte ao fim da pausa', async () => {
    const { data } = await setup()
    expect(data.studentsById.maria).toMatchObject({ status: 'active', pauses: [{ from: '2026-12-21', to: '2027-01-09' }] })
    expect(scheduledReturn(data.studentsById.maria!, '2026-12-21')).toBe(RETURN)
  })

  it('sem retorno futuro, pausa a partir de hoje como antes', async () => {
    const { data } = await setup(false)
    expect(scheduledReturn(data.studentsById.maria!, '2026-12-21')).toBeUndefined()
    expect(data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })).toMatchObject({ ok: true, effectiveFrom: '2026-12-21' })
  })

  it.each(['2026-01-01', '2026-12-21', '2027-01-09'])('bloqueia a pausa em %s sem alterar aluno nem calendário', async (date) => {
    const { data } = await setup()
    const before = [data.students, data.lessons, data.studentsById, data.activeIndex, data.summary] as const
    const plan = data.pauseStudent('maria', date, { withdrawRegular: true })
    expect(plan).toMatchObject({ ok: false, blocked: 'before_return', toCreate: [], toRemove: [] })
    ;[data.students, data.lessons, data.studentsById, data.activeIndex, data.summary].forEach((v, i) => expect(v).toBe(before[i]))
  })

  it.each([RETURN, '2027-01-15'])('permite a pausa em %s, sem sobrepor intervalos', async (date) => {
    const { data } = await setup()
    expect(data.pauseStudent('maria', date, { withdrawRegular: true }).ok).toBe(true)
    expect(data.studentsById.maria).toMatchObject({ status: 'paused', pauses: [{ from: '2026-12-21', to: '2027-01-09' }, { from: date }] })
  })

  it('pausa encerrada (retorno já passado ou hoje) não bloqueia', async () => {
    const { data } = await setup(false)
    const maria = data.studentsById.maria!
    for (const pauses of [[{ from: '2026-10-01', to: '2026-10-31' }], [{ from: '2026-12-01', to: '2026-12-20' }]]) {
      const students = data.students.map((s) => (s.id === 'maria' ? { ...maria, pauses } : s))
      expect(scheduledReturn({ ...maria, pauses }, '2026-12-21')).toBeUndefined()
      expect(planPause({ ...ctx(data), students }, 'maria', '2026-12-21', { withdrawRegular: true }).ok).toBe(true)
    }
  })

  it('com mais de um intervalo futuro, vale o retorno mais distante', async () => {
    const { data } = await setup()
    const pauses = [{ from: '2027-02-01', to: '2027-02-14' }, { from: '2026-12-21', to: '2027-01-09' }]
    expect(scheduledReturn({ ...data.studentsById.maria!, pauses }, '2026-12-21')).toBe('2027-02-15')
  })
})

describe('validação no painel', () => {
  it('começa na data mínima e bloqueia datas anteriores com mensagem', async () => {
    const { data, dialog } = await setup()
    const d = dialog()
    expect(d.returnsOn.value).toBe(RETURN)
    expect(d.date.value).toBe(RETURN)
    expect(d.canConfirm.value).toBe(true)
    for (const early of ['2026-12-20', '2026-12-21', '2027-01-09']) {
      d.date.value = early
      d.withdraw.value = true
      expect(d.error.value).toBe('A nova pausa não pode começar antes do retorno programado. Escolha 10/01/2027 ou uma data posterior.')
      expect(d.plan.value).toBeNull()
      expect(d.canConfirm.value).toBe(false)
      expect(d.confirm()).toBeNull()
    }
    expect(data.studentsById.maria!.status).toBe('active')
    d.date.value = '2027-01-15'
    d.withdraw.value = true
    expect(d.error.value).toBeNull()
    expect(d.confirm()).toMatch(/programada para 15\/01\/2027\. As aulas voltam em 10\/01\/2027 e continuam até lá\./)
  })

  it('pausa no próprio dia do retorno não promete aulas', async () => {
    const { dialog } = await setup()
    expect(dialog().confirm()).toMatch(/programada para 10\/01\/2027\. Não haverá aulas a partir do retorno\./)
  })

  it('sem retorno futuro começa em hoje', async () => {
    const { dialog } = await setup(false)
    const d = dialog()
    expect(d.returnsOn.value).toBeUndefined()
    expect(d.date.value).toBe('2026-12-21')
  })
})

describe('apresentação', () => {
  async function render() {
    const context: { teleports?: Record<string, string> } = {}
    await renderToString(createSSRApp(StudentStatusDrawer, { mode: 'pause', studentId: 'maria' }).use(pinia), context)
    return context.teleports!.body!.replace(/<!--.*?-->/g, '')
  }

  it('mostra o retorno, a data mínima e limita o campo', async () => {
    await setup()
    const html = await render()
    expect(html).toContain('já tem retorno programado para 10/01/2027')
    expect(html).toContain('A nova pausa pode começar a partir dessa data')
    expect(html).toMatch(/<input[^>]*min="2027-01-10"/)
  })

  it('sem retorno futuro não mostra o aviso nem limita o campo', async () => {
    await setup(false)
    const html = await render()
    expect(html).not.toContain('retorno programado')
    expect(html).not.toMatch(/<input[^>]*min=/)
  })
})
