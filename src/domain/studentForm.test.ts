import { describe, expect, it } from 'vitest'
import { asksApplyDate, applyOf, emptyForm, formFromStudent, pendingChangeDate, slotErrorField, slotsChanged, validateForm } from './studentForm'
import type { Student } from './types'

const TODAY = '2026-12-21'
const KEYS = ['violet']

const student: Student = {
  id: 'student-1', name: 'Carla Dias', level: 'Beginner', age: 12, objective: 'Viagem', notes: 'linha 1\nlinha 2', colorKey: 'violet',
  priceCents: 8050, status: 'paused', pauses: [{ from: '2026-12-01' }], absencePolicy: 'charge',
  meetUrl: 'https://meet.google.com/abc-defg-hij', driveUrl: 'https://drive.google.com/drive/folders/x',
  schedule: {
    startDate: '2026-10-01', endDate: '2027-06-30', slots: [
      { id: 'slot-1', weekday: 5, startTime: '08:00', durationMinutes: 30, validUntil: '2026-11-30' }, // encerrado
      { id: 'slot-2', weekday: 1, startTime: '14:00', durationMinutes: 30, validUntil: '2027-01-10' }, // vigente, com fim marcado
      { id: 'slot-3', weekday: 4, startTime: '10:00', durationMinutes: 60 },
      { id: 'slot-4', weekday: 2, startTime: '09:00', durationMinutes: 90, validFrom: '2027-01-11' }, // pendente
    ],
  },
}

describe('formFromStudent', () => {
  it('preenche todos os campos, com os horários de openSlots em ordem de semana', () => {
    expect(formFromStudent(student, TODAY)).toEqual({
      name: 'Carla Dias', level: 'Beginner', age: '12', objective: 'Viagem', notes: 'linha 1\nlinha 2', colorKey: 'violet', price: '80,50',
      priceModel: 'fixed', billing: true, meetUrl: student.meetUrl, driveUrl: student.driveUrl, absencePolicy: 'charge', startDate: '2026-10-01', endDate: '2027-06-30',
      slots: [{ weekday: 2, startTime: '09:00', durationMinutes: 90 }, { weekday: 4, startTime: '10:00', durationMinutes: 60 }],
      applyMode: 'keep', priceDate: null, applyDate: '',
    })
  })

  it('não altera o aluno de origem', () => {
    const copy = structuredClone(student)
    const form = formFromStudent(student, TODAY)
    form.slots[0]!.weekday = 7
    form.slots.pop()
    expect(student).toEqual(copy)
  })
})

describe('data da mudança', () => {
  const form = () => formFromStudent(student, TODAY)

  it('reconhece horários alterados e mudança pendente', () => {
    expect(slotsChanged(form().slots, student)).toBe(false)
    expect(slotsChanged(form().slots.slice(1), student)).toBe(true)
    expect(pendingChangeDate(student, TODAY)).toBe('2027-01-11')
    expect(pendingChangeDate(student, '2027-01-11')).toBeUndefined()
  })

  it('só pergunta na edição, quando há o que mudar', () => {
    const settled = { ...student, schedule: { startDate: '2026-10-01', slots: [{ id: 'slot-1', weekday: 1, startTime: '14:00', durationMinutes: 30 }] } }
    const same = formFromStudent(settled, TODAY)
    expect(asksApplyDate(same, settled, TODAY)).toBe(false)
    expect(asksApplyDate({ ...same, slots: [] }, settled, TODAY)).toBe(true)
    expect(asksApplyDate(emptyForm(TODAY), undefined, TODAY)).toBe(false)
    expect(asksApplyDate(form(), student, TODAY)).toBe(true) // mesmos horários, mas com mudança pendente
  })

  it('só envia uma data quando a professora escolhe uma', () => {
    expect(applyOf(form(), student, TODAY)).toBeUndefined()
    expect(applyOf({ ...form(), applyMode: 'from_date', applyDate: '2027-01-04' }, student, TODAY)).toEqual({ mode: 'from_date', date: '2027-01-04' })
  })

  it.each([['', 'Informe a data em que a mudança passa a valer.'], ['2026-12-20', 'Escolha hoje ou uma data futura.'], ['2026-13-01', 'Informe a data em que a mudança passa a valer.']])(
    'recusa a data "%s"', (applyDate, message) => {
      const result = validateForm({ ...form(), applyMode: 'from_date', applyDate }, KEYS, student, TODAY)
      expect(result.errors.applyDate).toBe(message)
      expect(result.draft).toBeNull()
    })
})

describe('campo do erro de horário', () => {
  it.each([
    [{ weekday: 0, startTime: '', durationMinutes: 60 }, 'weekday'],
    [{ weekday: 1, startTime: '', durationMinutes: 60 }, 'startTime'],
    [{ weekday: 1, startTime: '10:00', durationMinutes: 50 }, 'durationMinutes'],
    [{ weekday: 1, startTime: '10:00', durationMinutes: 60 }, 'startTime'], // horário repetido
  ])('%o aponta %s', (slot, field) => expect(slotErrorField(slot)).toBe(field))
})
