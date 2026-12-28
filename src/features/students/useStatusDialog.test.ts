import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { dayKey } from '@/domain/calendar'
import type { StatusAction } from '@/domain/studentStatus'
import { spDate } from '@/domain/time'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import { useStatusDialog } from './useStatusDialog'

// Relógio fixo: segunda, 21/12/2026, 10:00. Maria tem seg/qui às 09:00; Rafael está pausado desde 01/12.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

async function setup(initialMode: StatusAction, initialId: string | null) {
  const data = useDataStore()
  await data.load()
  const mode = ref<StatusAction>(initialMode)
  const id = ref<string | null>(initialId)
  const dialog = effectScope().run(() => useStatusDialog(() => mode.value, () => id.value))!
  dialog.withdraw.value = true // retirar as aulas regulares é uma escolha explícita
  return { data, dialog, mode, id }
}
const mine = (data: ReturnType<typeof useDataStore>, sid: string) => data.lessons.filter((l) => l.studentId === sid)
const future = (data: ReturnType<typeof useDataStore>, sid: string) => mine(data, sid).filter((l) => l.status === 'scheduled' && l.start.getTime() > NOW.getTime())

describe('pausar', () => {
  it('começa em hoje, mostra a prévia e não altera nada até confirmar', async () => {
    const { data, dialog } = await setup('pause', 'maria')
    expect(dialog.date.value).toBe('2026-12-21')
    expect(dialog.available.value).toBe(true)
    expect(dialog.impact.value!.removed.length).toBeGreaterThan(5)
    expect(dialog.impact.value!.future).toBe(false)
    expect(dialog.canConfirm.value).toBe(true)
    expect(data.studentsById.maria!.status).toBe('active')
    expect(future(data, 'maria').length).toBe(dialog.impact.value!.removed.length)
  })

  it('confirmar pausa a partir de hoje, remove as aulas futuras e atualiza o calendário', async () => {
    const { data, dialog } = await setup('pause', 'maria')
    const removed = dialog.impact.value!.removed.length
    const message = dialog.confirm()
    expect(message).toMatch(/^Pausa de Maria Clara registrada a partir de 21\/12\/2026\./)
    expect(data.studentsById.maria).toMatchObject({ status: 'paused', pauses: [{ from: '2026-12-21' }] })
    expect(future(data, 'maria')).toEqual([])
    expect(removed).toBeGreaterThan(0)
  })

  it('pausa futura: o aluno fica pausado na hora, mas as aulas continuam até a data', async () => {
    const { data, dialog } = await setup('pause', 'maria')
    dialog.date.value = '2027-01-11'
    dialog.withdraw.value = true
    expect(dialog.impact.value).toMatchObject({ future: true, effective: '2027-01-11' })
    const until = dialog.impact.value!.untilEffective // a prévia some depois de confirmar: o aluno já está pausado
    expect(until).toBeGreaterThan(0)
    const message = dialog.confirm()
    expect(message).toMatch(/^Pausa de Maria Clara programada para 11\/01\/2027\. As aulas continuam até lá\./)
    expect(data.studentsById.maria!.status).toBe('paused')
    const days = future(data, 'maria').map((l) => dayKey(l.start))
    expect(days.length).toBe(until)
    expect(days.every((d) => d < '2027-01-11')).toBe(true)
    expect(days).toContain('2026-12-24')
  })

  it('data passada ou inválida bloqueia a confirmação e não gera prévia', async () => {
    const { data, dialog } = await setup('pause', 'maria')
    for (const bad of ['', '2026-12-20', '2026-02-30']) {
      dialog.date.value = bad
      dialog.withdraw.value = true
      expect(dialog.error.value).not.toBeNull()
      expect(dialog.plan.value).toBeNull()
      expect(dialog.canConfirm.value).toBe(false)
      expect(dialog.confirm()).toBeNull()
    }
    expect(data.studentsById.maria!.status).toBe('active')
  })

  it('confirmar duas vezes não pausa de novo nem repete a mensagem', async () => {
    const { data, dialog } = await setup('pause', 'maria')
    expect(dialog.confirm()).not.toBeNull()
    const snapshot = { students: data.students, lessons: data.lessons }
    expect(dialog.confirm()).toBeNull()
    expect(dialog.available.value).toBe(false)
    expect(data.students).toBe(snapshot.students)
    expect(data.lessons).toBe(snapshot.lessons)
    expect(data.studentsById.maria!.pauses).toHaveLength(1)
  })

  it('aluno já pausado: pausar não está disponível', async () => {
    const { data, dialog } = await setup('pause', 'rafael')
    expect(dialog.available.value).toBe(false)
    expect(dialog.plan.value).toBeNull()
    expect(dialog.confirm()).toBeNull()
    expect(data.studentsById.rafael!.pauses).toHaveLength(1)
  })

  it('abrir para outro aluno recomeça com a data de hoje', async () => {
    const { dialog, id } = await setup('pause', 'maria')
    dialog.date.value = '2027-03-01'
    dialog.withdraw.value = true
    id.value = null
    id.value = 'joana'
    await Promise.resolve()
    expect(dialog.date.value).toBe('2026-12-21')
  })
})

describe('reativar', () => {
  it('Rafael pausado: prévia com as aulas que serão geradas, sem aulas do período pausado', async () => {
    const { data, dialog } = await setup('resume', 'rafael')
    expect(dialog.available.value).toBe(true)
    expect(dialog.dateLocked.value).toBe(false)
    expect(dialog.date.value).toBe('2026-12-21')
    expect(dialog.impact.value!.created.length).toBeGreaterThan(10)
    expect(dialog.canConfirm.value).toBe(true)
    expect(dialog.impact.value!.created.every((l) => dayKey(l.start) >= '2026-12-21')).toBe(true)
    expect(data.studentsById.rafael!.status).toBe('paused')
  })

  it('confirmar reativa, gera as aulas e atualiza o índice do calendário', async () => {
    const { data, dialog } = await setup('resume', 'rafael')
    const created = dialog.impact.value!.created.length
    const before = mine(data, 'rafael').length
    expect(dialog.confirm()).toMatch(/^Reativação de Rafael Torres registrada\. \d+ aulas geradas\./)
    expect(data.studentsById.rafael!.status).toBe('active')
    expect(mine(data, 'rafael').length).toBe(before + created)
    const ids = data.lessons.map((l) => l.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('retorno futuro: ativo na hora, mas as aulas só começam na data escolhida', async () => {
    const { data, dialog } = await setup('resume', 'rafael')
    dialog.date.value = '2027-02-01'
    dialog.withdraw.value = true
    expect(dialog.impact.value).toMatchObject({ future: true, effective: '2027-02-01' })
    expect(dialog.confirm()).toMatch(/^Retorno de Rafael Torres programado para 01\/02\/2027\./)
    expect(data.studentsById.rafael!.status).toBe('active')
    expect(future(data, 'rafael').every((l) => dayKey(l.start) >= '2027-02-01')).toBe(true)
  })

  it('conflito bloqueia a confirmação e informa aluno, data e horário', async () => {
    const { data, dialog } = await setup('resume', 'rafael')
    data.allLessons = [...data.lessons, lessonAt('ocupado', 'joana', spDate(2026, 11, 23, 14, 0), { durationMinutes: 60 })] // quarta 14:00–15:00
    expect(dialog.conflictTotal.value).toBeGreaterThan(0)
    expect(dialog.canConfirm.value).toBe(false)
    expect(dialog.conflicts.value[0]).toMatchObject({ candidate: { name: 'Rafael Torres', range: '14:00–14:30' }, other: { name: 'Joana Lima', range: '14:00–15:00', minutes: 60 } })
    expect(dialog.conflicts.value[0]!.date).toContain('23')
    expect(dialog.confirm()).toBeNull()
    expect(data.studentsById.rafael!.status).toBe('paused')
    // escolher uma data sem conflito libera a confirmação
    dialog.date.value = '2027-01-04'
    dialog.withdraw.value = true
    expect(dialog.conflictTotal.value).toBe(0)
    expect(dialog.canConfirm.value).toBe(true)
  })

  it('pausa programada que ainda não começou: reativar só a cancela e a data fica travada em hoje', async () => {
    const { data, dialog, mode, id } = await setup('pause', 'maria')
    dialog.date.value = '2027-01-11'
    dialog.withdraw.value = true
    dialog.confirm()
    mode.value = 'resume'
    id.value = null
    id.value = 'maria'
    await Promise.resolve()
    expect(dialog.dateLocked.value).toBe(true)
    expect(dialog.effectiveDate.value).toBe('2026-12-21')
    expect(dialog.impact.value!.cancelsScheduledPause).toBe(true)
    expect(dialog.confirm()).toMatch(/^A pausa programada de Maria Clara foi cancelada/)
    expect(data.studentsById.maria).toMatchObject({ status: 'active', pauses: [] })
  })

  it('aluno ativo: reativar não está disponível', async () => {
    const { data, dialog } = await setup('resume', 'maria')
    expect(dialog.available.value).toBe(false)
    expect(dialog.confirm()).toBeNull()
    expect(data.studentsById.maria!.pauses).toEqual([])
  })
})
