import { describe, expect, it } from 'vitest'
import { validateStudentForm, type StudentFormInput } from './studentValidation'

const COLORS = ['violet', 'blue']
const slot = { weekday: 1, startTime: '14:00', durationMinutes: 30 }
const form = (over: Partial<StudentFormInput> = {}): StudentFormInput => ({
  name: 'Ana Souza', level: 'Intermediate', age: '', objective: '', notes: '', colorKey: 'violet', price: '80', meetUrl: '', driveUrl: '',
  absencePolicy: 'unset', startDate: '2026-12-21', endDate: '', slots: [slot], ...over,
})
const validate = (over: Partial<StudentFormInput> = {}) => validateStudentForm(form(over), COLORS)
/** Aceito: sem erros e com draft. */
const accepted = (over: Partial<StudentFormInput> = {}) => {
  const r = validate(over)
  expect(r.errors).toEqual({})
  return r.draft!
}
/** Recusado: só o campo esperado tem erro e não há draft. */
const rejected = (over: Partial<StudentFormInput>, field: string, message: RegExp) => {
  const r = validate(over)
  expect(Object.keys(r.errors)).toEqual([field])
  expect(r.errors[field as 'name']).toMatch(message)
  expect(r.draft).toBeNull()
}

describe('draft de um formulário válido', () => {
  it('converte e devolve todos os campos; opcionais vazios ficam undefined', () => {
    expect(accepted()).toEqual({
      name: 'Ana Souza', level: 'Intermediate', age: undefined, objective: '', notes: '', colorKey: 'violet', priceCents: 8000,
      meetUrl: undefined, driveUrl: undefined, absencePolicy: 'unset', startDate: '2026-12-21', endDate: undefined, slots: [slot],
    })
  })

  it('remove espaços nas pontas dos textos', () => {
    const d = accepted({
      name: '  Ana  ', level: ' B2 ', age: ' 30 ', objective: ' viagem ', notes: ' obs ', price: ' 80,50 ',
      meetUrl: ' https://meet.google.com/abc-defg-hij ', driveUrl: ' https://drive.google.com/drive/folders/x ',
    })
    expect(d).toMatchObject({
      name: 'Ana', level: 'B2', age: 30, objective: 'viagem', notes: 'obs', priceCents: 8050,
      meetUrl: 'https://meet.google.com/abc-defg-hij', driveUrl: 'https://drive.google.com/drive/folders/x',
    })
  })

  it.each(['unset', 'charge', 'no_charge'] as const)('mantém a política de falta %s', (absencePolicy) => {
    expect(accepted({ absencePolicy }).absencePolicy).toBe(absencePolicy)
  })

  it('copia os horários sem campos extras e sem alterar a entrada', () => {
    const input = form({ name: ' Ana ', slots: [{ ...slot, id: 'slot-9' } as typeof slot] })
    const before = structuredClone(input)
    const draft = validateStudentForm(input, COLORS).draft!
    expect(draft.slots).toEqual([slot])
    expect(draft.slots[0]).not.toBe(input.slots[0])
    expect(input).toEqual(before)
  })
})

describe('nome, nível e cor', () => {
  it.each(['', '   ', 'A', ' A '])('recusa o nome "%s"', (name) => rejected({ name }, 'name', /nome/))
  it('aceita nome com 2 caracteres', () => expect(accepted({ name: 'Bo' }).name).toBe('Bo'))
  it.each(['', '   '])('exige o nível ("%s")', (level) => rejected({ level }, 'level', /nível/))
  it.each(['Beginner', 'Advanced', 'B1+ (conversação)', 'x'])('nível é texto livre: %s', (level) => expect(accepted({ level }).level).toBe(level))
  it.each(COLORS)('aceita a cor permitida %s', (colorKey) => expect(accepted({ colorKey }).colorKey).toBe(colorKey))
  it.each(['', 'teal', 'Violet', ' violet '])('recusa a cor "%s"', (colorKey) => rejected({ colorKey }, 'colorKey', /cor/))
  it('sem cores permitidas, nenhuma é aceita', () => expect(validateStudentForm(form(), []).errors.colorKey).toBeDefined())
})

describe('idade (opcional)', () => {
  it.each(['', '   '])('pode ficar em branco ("%s")', (age) => expect(accepted({ age }).age).toBeUndefined())
  it.each([['1', 1], ['35', 35], ['120', 120]])('aceita %s', (age, n) => expect(accepted({ age }).age).toBe(n))
  it.each(['0', '121', '-5', '10,5', '10.5', 'dez', '10 anos'])('recusa "%s"', (age) => rejected({ age }, 'age', /entre 1 e 120/))
})

describe('valor por aula', () => {
  it.each([['80', 8000], ['80,50', 8050], ['R$ 1.200,50', 120050], ['19,99', 1999], ['0', 0]])('"%s" vira %i centavos', (price, cents) => {
    expect(accepted({ price }).priceCents).toBe(cents)
  })
  it.each(['', '   '])('é obrigatório ("%s")', (price) => rejected({ price }, 'price', /Informe o valor/))
  it.each(['abc', '-10', '80,505', '1.2.3', '1000000,01'])('recusa "%s"', (price) => rejected({ price }, 'price', /valor em reais/))
})

describe('links do aluno (opcionais e independentes)', () => {
  const meet = 'https://meet.google.com/abc-defg-hij'
  const drive = 'https://drive.google.com/drive/folders/x'

  it('aceita só um dos dois', () => {
    expect(accepted({ meetUrl: meet })).toMatchObject({ meetUrl: meet, driveUrl: undefined })
    expect(accepted({ driveUrl: drive })).toMatchObject({ meetUrl: undefined, driveUrl: drive })
  })
  it('espaços equivalem a vazio', () => expect(accepted({ meetUrl: '  ', driveUrl: ' ' })).toMatchObject({ meetUrl: undefined, driveUrl: undefined }))
  it.each([drive, 'http://meet.google.com/abc', 'meet.google.com/abc'])('recusa no Meet: %s', (meetUrl) => rejected({ meetUrl }, 'meetUrl', /Google Meet/))
  it.each([meet, 'http://drive.google.com/a', 'https://evil.com/a'])('recusa no Drive: %s', (driveUrl) => rejected({ driveUrl }, 'driveUrl', /Google Drive/))
})

describe('datas', () => {
  it.each(['', '21/12/2026', '2026-02-30', '2026-13-01'])('recusa a data inicial "%s"', (startDate) => rejected({ startDate }, 'startDate', /data inicial/))
  it.each(['2026-12-21', '2027-06-30'])('aceita a data final %s', (endDate) => expect(accepted({ endDate }).endDate).toBe(endDate))
  it('recusa data final inexistente', () => rejected({ endDate: '2027-02-29' }, 'endDate', /inválida/))
  it('recusa data final antes da inicial', () => rejected({ endDate: '2026-12-20' }, 'endDate', /igual ou posterior/))
  it('com a inicial inválida, não compara as datas', () => rejected({ startDate: '', endDate: '2026-01-01' }, 'startDate', /data inicial/))
})

describe('horários', () => {
  const rows = (...slots: Partial<typeof slot>[]) => validate({ slots: slots.map((s) => ({ ...slot, ...s })) }).errors.slots

  it.each([15, 30, 45, 60, 75, 90, 105, 120])('aceita duração de %i min', (durationMinutes) => expect(rows({ durationMinutes })).toBeUndefined())
  it.each([0, -30, 20, 30.5, 135, 150, 480, NaN])('recusa duração de %s min', (durationMinutes) => expect(rows({ durationMinutes })?.[0]).toMatch(/duração/))
  it.each(['00:00', '23:59'])('aceita início %s', (startTime) => expect(rows({ startTime })).toBeUndefined())
  it.each(['', '9:00', '24:00', '14:60'])('recusa início "%s"', (startTime) => expect(rows({ startTime })?.[0]).toMatch(/hora de início/))
  it.each([0, 8, 1.5, NaN])('recusa dia da semana %s', (weekday) => expect(rows({ weekday })?.[0]).toMatch(/dia da semana/))

  it('mesmo dia e hora é repetido, ainda que a duração mude', () => {
    expect(rows({}, { durationMinutes: 60 })).toEqual({ 1: 'Horário repetido.' })
  })
  it('permite outro horário no mesmo dia e o mesmo horário em outro dia', () => {
    expect(rows({}, { startTime: '16:00' }, { weekday: 2 })).toBeUndefined()
  })
  it('indica o erro na linha certa', () => {
    expect(Object.keys(rows({}, { weekday: 9 }, { weekday: 2 }, { durationMinutes: 50 })!)).toEqual(['1', '3'])
  })
  // Comportamento atual: a validação do formulário não exige horário.
  it('aceita cadastro sem horários', () => expect(accepted({ slots: [] }).slots).toEqual([]))
})

describe('vários erros', () => {
  it('reúne todos de uma vez e não devolve draft', () => {
    const r = validate({ name: '', level: '', age: '0', price: '', colorKey: '', meetUrl: 'x', driveUrl: 'x', startDate: '', endDate: 'x', slots: [{ ...slot, weekday: 0 }] })
    expect(Object.keys(r.errors).sort()).toEqual(['age', 'colorKey', 'driveUrl', 'endDate', 'level', 'meetUrl', 'name', 'price', 'slots', 'startDate'])
    expect(r.draft).toBeNull()
  })
})
