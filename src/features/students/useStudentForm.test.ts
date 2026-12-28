import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dayKey } from '@/domain/calendar'
import { spDate } from '@/domain/time'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import { useStudentForm } from './useStudentForm'

// Relógio fixo: segunda, 21/12/2026, 10:00. Nos exemplos, segunda às 14:00 está livre e Maria tem seg/qui às 09:00.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia(createPinia())
})
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = useDataStore()
  await data.load()
  return data
}
type Data = ReturnType<typeof useDataStore>
type Form = ReturnType<typeof useStudentForm>
const mine = (data: Data, id: string) => data.lessons.filter((l) => l.studentId === id)
const days = (lessons: readonly Lesson[]) => lessons.map((l) => dayKey(l.start))
const unique = (data: Data) => expect(new Set(data.lessons.map((l) => l.id)).size).toBe(data.lessons.length)
const edit = (data: Data, id: string) => useStudentForm(data.studentsById[id])

/** Preenche um cadastro válido com um horário de 30 min na segunda às 14:00. */
function fill({ form, addSlot }: Form, over: Partial<Form['form']> = {}) {
  Object.assign(form, { name: 'Carla Dias', level: 'Beginner', colorKey: 'violet', price: '100', ...over })
  if (!over.slots) {
    addSlot()
    Object.assign(form.slots.at(-1)!, { weekday: 1, startTime: '14:00', durationMinutes: 30 })
  }
}

describe('cadastro', () => {
  it('começa vazio, com a data inicial de hoje', async () => {
    await setup()
    const { form, errors, plan } = useStudentForm()
    expect(form).toMatchObject({ name: '', price: '', startDate: '2026-12-21', slots: [], absencePolicy: 'unset' })
    expect(errors.value).toEqual({})
    expect(plan.value).toBeNull()
  })

  it('inválido: aponta cada campo, não gera prévia nem salva', async () => {
    const data = await setup()
    const [students, lessons] = [data.students, data.lessons]
    const f = useStudentForm()
    f.addSlot()
    Object.assign(f.form, { age: '0', meetUrl: 'http://meet.google.com/x', driveUrl: 'https://example.com/a', endDate: '2026-12-01' })

    expect(f.preview()).toBe(false)
    expect(Object.keys(f.errors.value).sort()).toEqual(['age', 'colorKey', 'driveUrl', 'endDate', 'level', 'meetUrl', 'name', 'price', 'slots'])
    expect(f.plan.value).toBeNull()
    expect(f.save()).toBeNull()
    expect(data.students).toBe(students)
    expect(data.lessons).toBe(lessons)
  })

  it('válido: salva os valores convertidos e gera as aulas', async () => {
    const data = await setup()
    const f = useStudentForm()
    fill(f, { age: '30', price: 'R$ 1.200,50', meetUrl: ' https://meet.google.com/abc-defg-hij ', notes: 'obs', objective: 'Viagem', absencePolicy: 'no_charge' })

    expect(f.preview()).toBe(true)
    expect(f.plan.value).toMatchObject({ ok: true, isNew: true })
    const id = f.save()!
    expect(data.studentsById[id]).toMatchObject({
      name: 'Carla Dias', age: 30, priceCents: 120_050, meetUrl: 'https://meet.google.com/abc-defg-hij', driveUrl: undefined,
      notes: 'obs', objective: 'Viagem', absencePolicy: 'no_charge', status: 'active', pauses: [],
    })
    expect(mine(data, id)).toHaveLength(13)
    unique(data)
  })

  it('envio repetido não duplica, mesmo sem horários (quando não há conflito que barre)', async () => {
    const data = await setup()
    const total = data.students.length
    const f = useStudentForm()
    fill(f, { slots: [] })
    f.preview()
    expect(f.save()).not.toBeNull()
    expect(f.save()).toBeNull()
    f.preview()
    expect(f.save()).toBeNull()
    expect(data.students).toHaveLength(total + 1)
  })

  it('não salva sem prévia, e qualquer alteração exige uma nova', async () => {
    const data = await setup()
    const total = data.students.length
    const f = useStudentForm()
    fill(f)
    expect(f.save()).toBeNull()
    f.preview()
    f.form.slots[0]!.startTime = '15:00'
    expect(f.plan.value).toBeNull()
    expect(f.save()).toBeNull()
    expect(data.students).toHaveLength(total)
  })
})

describe('horários', () => {
  it('adiciona e remove mantendo a identidade de cada linha', async () => {
    await setup()
    const f = useStudentForm()
    f.addSlot(); f.addSlot(); f.addSlot()
    f.form.slots.forEach((s, i) => { s.weekday = i + 1 })
    const keys = [...f.slotKeys.value]
    expect(new Set(keys).size).toBe(3)
    f.removeSlot(1)
    expect(f.form.slots.map((s) => s.weekday)).toEqual([1, 3])
    expect(f.slotKeys.value).toEqual([keys[0], keys[2]])
    f.addSlot()
    expect(keys).not.toContain(f.slotKeys.value[2])
  })

  it.each([[0, false], [15, true], [30, true], [45, true], [50, false], [60, true], [120, true], [135, false], [480, false]])('duração de %i min: válida = %s', async (minutes, valid) => {
    await setup()
    const f = useStudentForm()
    fill(f)
    f.form.startDate = '2026-12-22' // terça: o dia inteiro da segunda seguinte está livre para validar só a duração
    Object.assign(f.form.slots[0]!, { weekday: 7, startTime: '00:00', durationMinutes: minutes })
    expect(f.preview()).toBe(valid)
    expect(f.errors.value.slots?.[0]).toBe(valid ? undefined : 'Escolha uma duração de 15 a 120 minutos, de 15 em 15.')
  })
})

describe('prévia e conflitos', () => {
  it('a prévia não altera a store', async () => {
    const data = await setup()
    const state = () => [data.students, data.lessons, data.studentsById, data.activeIndex, data.summary] as const
    const before = state()
    const create = useStudentForm()
    fill(create)
    create.preview()
    const update = edit(data, 'maria')
    update.form.slots = [{ weekday: 2, startTime: '08:00', durationMinutes: 60 }]
    update.preview()
    expect(update.plan.value!.toRemove.length).toBeGreaterThan(0)
    state().forEach((value, i) => expect(value).toBe(before[i]))
  })

  it('com conflito, mostra o plano e bloqueia o salvamento', async () => {
    const data = await setup()
    const [students, lessons] = [data.students, data.lessons]
    const f = useStudentForm()
    fill(f, { slots: [{ weekday: 1, startTime: '19:00', durationMinutes: 30 }] })
    expect(f.preview()).toBe(true)
    expect(f.plan.value!.ok).toBe(false)
    expect(f.plan.value!.conflicts.length).toBeGreaterThan(0)
    expect(f.save()).toBeNull()
    expect(data.students).toBe(students)
    expect(data.lessons).toBe(lessons)
  })

  it('conflito surgido depois da prévia também impede o salvamento', async () => {
    const data = await setup()
    const first = useStudentForm()
    const second = useStudentForm()
    fill(first)
    fill(second, { name: 'Outra Pessoa' })
    first.preview()
    second.preview()
    expect(first.save()).not.toBeNull()
    const lessons = data.lessons
    expect(second.save()).toBeNull()
    expect(second.plan.value!.ok).toBe(false)
    expect(data.lessons).toBe(lessons)
  })
})

describe('edição', () => {
  it('abre com os dados do aluno', async () => {
    const data = await setup()
    const { form } = edit(data, 'maria')
    expect(form).toMatchObject({
      name: 'Maria Clara', level: 'Intermediate', colorKey: 'violet', price: '80,00', startDate: '2026-10-22',
      slots: [{ weekday: 1, startTime: '09:00', durationMinutes: 60 }, { weekday: 4, startTime: '09:00', durationMinutes: 60 }],
    })
  })

  it('salvar sem mudar nada preserva o cadastro e as aulas', async () => {
    const data = await setup()
    for (const id of data.students.map((s) => s.id)) {
      const [student, lessons] = [data.studentsById[id], [...data.lessons]]
      const f = edit(data, id)
      f.preview()
      expect(f.plan.value).toMatchObject({ ok: true, toCreate: [], toRemove: [], scheduleChanged: false })
      expect(f.save()).toBe(id)
      expect(data.studentsById[id]).toEqual(student)
      expect(data.lessons).toEqual(lessons)
    }
  })

  it('mudar dados de um aluno pausado mantém o status, as pausas e não gera aulas', async () => {
    const data = await setup()
    const old = data.studentsById.rafael!
    const lessons = [...data.lessons]
    const f = edit(data, 'rafael')
    f.form.name = 'Rafael T. Souza'
    f.form.slots[0]!.startTime = '15:00'
    f.preview()
    f.save()
    expect(data.studentsById.rafael).toMatchObject({ name: 'Rafael T. Souza', status: 'paused', pauses: old.pauses })
    expect(data.lessons).toEqual(lessons)
  })

  it('mudar horários preserva passado, aulas protegidas e o horário encerrado, sem duplicar', async () => {
    const data = await setup()
    data.allLessons = data.lessons.map((l) => (l.studentId === 'maria' && dayKey(l.start) === '2027-01-04' ? { ...l, hasReport: true } : l))
    const history = mine(data, 'maria').filter((l) => dayKey(l.start) <= '2026-12-21' || l.hasReport)
    const others = data.lessons.filter((l) => l.studentId !== 'maria')

    const f = edit(data, 'maria')
    f.form.slots[0]!.startTime = '11:00'
    f.preview()
    expect(f.save()).toBe('maria')

    for (const l of history) expect(data.lessons).toContain(l)
    expect(data.lessons.filter((l) => l.studentId !== 'maria')).toEqual(others)
    expect(data.studentsById.maria!.schedule.slots.find((s) => s.id === 'slot-1')!.validUntil).toBe('2026-12-20')
    // Regra atual do domínio: só não há aula nova no MESMO instante. No dia da aula protegida (09:00) entra também a das 11:00.
    expect(days(mine(data, 'maria').filter((l) => dayKey(l.start) === '2027-01-04'))).toHaveLength(2)
    unique(data)
    // Reabrir mostra só a programação final.
    expect(edit(data, 'maria').form.slots.map((s) => s.startTime)).toEqual(['11:00', '09:00'])
  })

  it('a partir de uma data: até lá nada muda, e a mudança pendente reaparece na edição', async () => {
    const data = await setup()
    const early = mine(data, 'maria').filter((l) => dayKey(l.start) < '2027-01-11')
    const f = edit(data, 'maria')
    f.form.slots[0]!.startTime = '11:00'
    expect(f.asksDate.value).toBe(true)
    Object.assign(f.form, { applyMode: 'from_date', applyDate: '2027-01-11' })
    f.preview()
    expect(f.plan.value!.effectiveFrom).toBe('2027-01-11')
    f.save()
    expect(mine(data, 'maria').filter((l) => dayKey(l.start) < '2027-01-11')).toEqual(early)
    unique(data)

    const again = edit(data, 'maria')
    expect(again.pendingDate.value).toBe('2027-01-11')
    expect(again.form.slots.map((s) => s.startTime)).toEqual(['11:00', '09:00'])
    const lessons = [...data.lessons]
    again.form.objective = 'Outro'
    again.preview()
    again.save()
    expect(data.lessons).toEqual(lessons)
  })

  it('remover um horário remove só as aulas futuras dele', async () => {
    const data = await setup()
    const past = mine(data, 'maria').filter((l) => dayKey(l.start) <= '2026-12-21')
    const f = edit(data, 'maria')
    f.removeSlot(1)
    f.preview()
    expect(f.plan.value!.toCreate).toEqual([])
    f.save()
    for (const l of past) expect(data.lessons).toContain(l)
    const future = mine(data, 'maria').filter((l) => dayKey(l.start) > '2026-12-21')
    expect(future.length).toBeGreaterThan(0)
    expect(future.every((l) => l.ruleId === 'slot-1')).toBe(true)
  })

  it('uma reposição marcada continua intacta', async () => {
    const data = await setup()
    const repo = lessonAt('repo', 'maria', spDate(2027, 0, 13, 16, 0), { kind: 'makeup' })
    data.allLessons = [...data.lessons, repo]
    const f = edit(data, 'maria')
    f.form.slots = []
    f.preview()
    f.save()
    expect(data.lessons).toContain(repo)
  })
})
