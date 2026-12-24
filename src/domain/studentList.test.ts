import { describe, expect, it } from 'vitest'
import { listStudents, normalizeName, weeklyPlan, type StudentListOptions } from './studentList'
import type { ScheduleSlot, Student } from './types'

const student = (id: string, name: string, over: Partial<Student> = {}): Student => ({
  id, name, level: 'Beginner', objective: '', notes: '', colorKey: 'violet', priceCents: 8000, status: 'active',
  schedule: { startDate: '2026-01-01', slots: [] }, pauses: [], absencePolicy: 'unset', ...over,
})
const all: Student[] = [
  student('j', 'João  Araújo'),
  student('a', 'Ana Souza', { status: 'paused' }),
  student('e', 'Érica Lima'),
  student('b', 'Bruno Sousa'),
]
const ids = (over: Partial<StudentListOptions> = {}, list = all) =>
  listStudents(list, { query: '', status: 'all', order: 'asc', ...over }).map((s) => s.id)

describe('busca', () => {
  it('pesquisa por parte do nome', () => expect(ids({ query: 'sou' })).toEqual(['a', 'b']))
  it.each(['joao', 'JOÃO', 'araujo'])('ignora acentos e maiúsculas: "%s"', (query) => expect(ids({ query })).toEqual(['j']))
  it('trata espaços excedentes na busca e no nome', () => expect(ids({ query: '  joao   araujo ' })).toEqual(['j']))
  it('busca só com espaços mostra todos', () => expect(ids({ query: '   ' })).toHaveLength(4))
  it('não pesquisa em outros campos', () => expect(ids({ query: 'beginner' })).toEqual([]))
  it('normaliza acentos compostos e decompostos', () => expect(normalizeName('Jose\u0301')).toBe(normalizeName('José')))
})

describe('filtro de situação', () => {
  it('ativos', () => expect(ids({ status: 'active' })).toEqual(['b', 'e', 'j']))
  it('pausados', () => expect(ids({ status: 'paused' })).toEqual(['a']))
  it('combina com a busca', () => {
    expect(ids({ query: 'sou', status: 'active' })).toEqual(['b'])
    expect(ids({ query: 'sou', status: 'paused' })).toEqual(['a'])
    expect(ids({ query: 'joao', status: 'paused' })).toEqual([])
  })
})

describe('ordenação', () => {
  it('A–Z considera o acento como a letra base', () => expect(ids()).toEqual(['a', 'b', 'e', 'j']))
  it('Z–A', () => expect(ids({ order: 'desc' })).toEqual(['j', 'e', 'b', 'a']))
  it('é estável para nomes equivalentes nos dois sentidos', () => {
    const same = [student('1', 'José'), student('2', 'jose'), student('3', 'JOSÉ')]
    expect(ids({ order: 'asc' }, same)).toEqual(['1', '2', '3'])
    expect(ids({ order: 'desc' }, same)).toEqual(['1', '2', '3'])
  })
  it('não modifica a lista nem os alunos originais', () => {
    const copy = structuredClone(all)
    ids({ query: 'a', order: 'desc' })
    expect(all).toEqual(copy)
  })
  it('lista vazia', () => expect(ids({}, [])).toEqual([]))
})

describe('programação semanal do cartão', () => {
  const today = '2026-12-22'
  const slot = (id: string, weekday: number, over: Partial<ScheduleSlot> = {}): ScheduleSlot => ({ id, weekday, startTime: '09:00', durationMinutes: 60, ...over })
  const plan = (slots: ScheduleSlot[], over: Partial<Student> = {}, startDate = '2026-01-01', endDate?: string) =>
    weeklyPlan(student('x', 'X', { schedule: { startDate, endDate, slots }, ...over }), today)

  it('resume os horários em vigor', () => expect(plan([slot('1', 1), slot('2', 4)])).toEqual({ total: '2 encontros por semana, 120 min', lines: ['Seg, Qui · 09:00 · 60 min'], notes: [] }))
  it('mantém o horário de hoje e avisa a mudança pendente', () => {
    const result = plan([slot('1', 1, { validUntil: '2027-01-03' }), slot('2', 5, { validFrom: '2027-01-04' })])
    expect(result).toEqual({ total: '1 encontro por semana, 60 min', lines: ['Seg · 09:00 · 60 min'], notes: ['Horários mudam em 04/01/2027'] })
  })
  it('não mostra horário já encerrado', () => {
    const result = plan([slot('1', 1, { validUntil: '2026-12-01' }), slot('2', 5, { validFrom: '2026-12-02' })])
    expect(result).toEqual({ total: '1 encontro por semana, 60 min', lines: ['Sex · 09:00 · 60 min'], notes: [] })
  })
  it('programação que ainda vai começar', () => expect(plan([slot('1', 1)], {}, '2027-02-01')).toEqual({ total: '1 encontro por semana, 60 min', lines: ['Seg · 09:00 · 60 min'], notes: ['Começa em 01/02/2027'] }))
  it('programação encerrada', () => expect(plan([slot('1', 1)], {}, '2026-01-01', '2026-11-30')).toEqual({ total: '', lines: [], notes: ['Programação encerrada em 30/11/2026'] }))
  it('avisa pausa programada e retorno programado', () => {
    expect(plan([], { status: 'paused', pauses: [{ from: '2027-01-10' }] }).notes).toEqual(['Pausa programada para 10/01/2027'])
    expect(plan([], { pauses: [{ from: '2026-12-01', to: '2026-12-31' }] }).notes).toEqual(['Retorno programado para 01/01/2027'])
  })
  it('pausa já em vigor não gera aviso; pausa terminada também não', () => {
    expect(plan([], { status: 'paused', pauses: [{ from: '2026-12-01' }] }).notes).toEqual([])
    expect(plan([], { pauses: [{ from: '2026-11-01', to: '2026-11-30' }] }).notes).toEqual([])
  })
  it('pausa futura com retorno também futuro mostra os dois avisos', () => {
    expect(plan([], { pauses: [{ from: '2027-01-04', to: '2027-01-17' }] }).notes).toEqual(['Pausa programada para 04/01/2027', 'Retorno programado para 18/01/2027'])
  })
})
