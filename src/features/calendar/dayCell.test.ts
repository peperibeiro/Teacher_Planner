import { describe, expect, it } from 'vitest'
import { spDate } from '@/domain/time'
import type { Student } from '@/domain/types'
import { lessonAt } from '@/test/helpers'
import { dayLabel, dayMarks } from './dayCell'

const student = (id: string, name: string, colorKey: string) => ({ id, name, colorKey }) as Student
const students = {
  maria: student('maria', 'Maria Clara', 'violet'),
  joana: student('joana', 'Joana Lima', 'teal'),
  pedro: student('pedro', 'Pedro Henrique', 'coral'),
}
const at = (id: string, studentId: string, hour: number) => lessonAt(id, studentId, spDate(2026, 11, 21, hour, 0))
const lessons = [at('a', 'maria', 9), at('b', 'joana', 10), { ...at('c', 'pedro', 11), status: 'cancelled' as const }]

describe('indicadores do dia', () => {
  it('mostra iniciais e cor, e conta o excedente', () => {
    expect(dayMarks(lessons, students)).toEqual({
      marks: [
        { id: 'a', initials: 'MC', colorKey: 'violet', cancelled: false },
        { id: 'b', initials: 'JL', colorKey: 'teal', cancelled: false },
      ],
      extra: 1,
    })
  })
  it('marca a aula cancelada', () => expect(dayMarks([lessons[2]!], students).marks[0]).toMatchObject({ initials: 'PH', cancelled: true }))
  it('usa "?" para aluno desconhecido', () => expect(dayMarks([at('x', 'ninguem', 9)], students).marks[0]!.initials).toBe('?'))
  it('dia vazio', () => expect(dayMarks([], students)).toEqual({ marks: [], extra: 0 }))
})

describe('rótulo acessível do dia', () => {
  it('inclui data, quantidade e todos os nomes, inclusive os não exibidos', () => {
    expect(dayLabel('segunda-feira, 21 de dezembro', lessons, students))
      .toBe('segunda-feira, 21 de dezembro, 2 aulas: Maria Clara, Joana Lima; 1 cancelada: Pedro Henrique')
  })
  it('só canceladas', () => expect(dayLabel('dia', [lessons[2]!], students)).toBe('dia, sem aulas; 1 cancelada: Pedro Henrique'))
  it('dia vazio', () => expect(dayLabel('dia', [], students)).toBe('dia, sem aulas'))
})
