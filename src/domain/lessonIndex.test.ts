import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { format } from 'date-fns'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAgendaStore } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { indexLessonsByDay, isSameDay, lessonsForDay, lessonsOnDay, monthGrid } from './calendar'
import { dayKey, spDate, toSP } from './time'
import type { Lesson } from './types'

const lesson = (id: string, iso: string, durationMinutes = 60): Lesson => ({ id, studentId: 's', start: new Date(iso), durationMinutes, kind: 'normal', status: 'scheduled', priceCents: 8000 })

describe('dayKey (chave AAAA-MM-DD em São Paulo)', () => {
  it('é idêntica à data de toSP/date-fns em milhares de instantes, inclusive nas viradas de dia', () => {
    const instants: number[] = []
    for (let i = 0; i < 20000; i++) instants.push(Date.UTC(2026, 0, 1) + Math.floor(((i * 2654435761) % 4294967296) / 4294967296 * 400 * 86400000))
    // meia-noite de São Paulo (03:00Z) e um milissegundo de cada lado, em mudanças de mês e de ano
    for (const iso of ['2026-12-31T03:00:00Z', '2027-01-01T03:00:00Z', '2028-02-29T03:00:00Z', '2026-03-01T03:00:00Z']) {
      const t = Date.parse(iso)
      instants.push(t - 1, t, t + 1)
    }
    for (const t of instants) expect(dayKey(new Date(t))).toBe(format(toSP(t), 'yyyy-MM-dd'))
  })

  it('não depende do fuso do navegador', () => {
    expect(dayKey(new Date('2026-12-21T02:59:59.999Z'))).toBe('2026-12-20')
    expect(dayKey(new Date('2026-12-21T03:00:00Z'))).toBe('2026-12-21')
    expect(dayKey(spDate(2027, 0, 1, 0, 0))).toBe('2027-01-01')
  })

  it('isSameDay continua comparando o dia de São Paulo', () => {
    expect(isSameDay(new Date('2026-12-21T02:30:00Z'), spDate(2026, 11, 20, 23, 0))).toBe(true)
    expect(isSameDay(new Date('2026-12-21T02:30:00Z'), spDate(2026, 11, 21))).toBe(false)
  })
})

describe('índice de aulas por data', () => {
  const lessons = [
    lesson('c', '2026-12-21T15:00:00Z'), lesson('a', '2026-12-21T12:00:00Z'), lesson('b', '2026-12-21T13:00:00Z', 30),
    lesson('late', '2026-12-22T02:30:00Z', 30), // 21/12, 23:30 em São Paulo
    lesson('next', '2026-12-22T12:00:00Z'), lesson('year', '2027-01-04T12:00:00Z'),
  ]
  const index = indexLessonsByDay(lessons)

  it('agrupa por dia de São Paulo e ordena por horário', () => {
    expect([...index.keys()].sort()).toEqual(['2026-12-21', '2026-12-22', '2027-01-04'])
    expect(index.get('2026-12-21')!.map((l) => l.id)).toEqual(['a', 'b', 'c', 'late'])
  })

  it('não perde nem duplica aulas e não altera a lista original', () => {
    expect([...index.values()].flat()).toHaveLength(lessons.length)
    expect(lessons.map((l) => l.id)).toEqual(['c', 'a', 'b', 'late', 'next', 'year'])
  })

  it('a aula das 23:30 pertence ao dia certo (limite entre dias)', () => {
    expect(lessonsForDay(index, spDate(2026, 11, 21)).map((l) => l.id)).toContain('late')
    expect(lessonsForDay(index, spDate(2026, 11, 22)).map((l) => l.id)).toEqual(['next'])
  })

  it('dia sem aulas devolve sempre a mesma lista vazia', () => {
    const empty = lessonsForDay(index, spDate(2026, 11, 23))
    expect(empty).toEqual([])
    expect(lessonsForDay(index, spDate(2026, 11, 24))).toBe(empty)
  })

  it('dá o mesmo resultado que o filtro direto em todos os dias do mês', () => {
    for (const day of monthGrid(spDate(2026, 11, 1)).flat()) {
      expect(lessonsForDay(index, day).map((l) => l.id)).toEqual(lessonsOnDay(lessons, day).map((l) => l.id))
    }
  })

  it('funciona com datas em TZDate ou Date comum', () => {
    const asTz = lessons.map((l) => ({ ...l, start: toSP(l.start) }))
    expect([...indexLessonsByDay(asTz).entries()].map(([k, v]) => [k, v.map((l) => l.id)])).toEqual([...index.entries()].map(([k, v]) => [k, v.map((l) => l.id)]))
  })

  it('mantém a corretude com milhares de aulas: nada se perde, tudo no dia certo e em ordem', () => {
    // Instantes determinísticos: 40 dias × 12 horários, incluindo horas que cruzam a meia-noite de São Paulo.
    const many = Array.from({ length: 5000 }, (_, i) => lesson(`l${i}`, new Date(Date.UTC(2026, 11, 1) + (i % 40) * 86400000 + ((i * 7) % 24) * 3600000).toISOString()))
    const idx = indexLessonsByDay(many)
    expect([...idx.values()].flat()).toHaveLength(many.length)
    expect(new Set([...idx.values()].flat().map((l) => l.id)).size).toBe(many.length)
    for (const [key, list] of idx) {
      expect(list.every((l) => dayKey(l.start) === key)).toBe(true)
      expect(list.every((l, i) => i === 0 || list[i - 1]!.start.getTime() <= l.start.getTime())).toBe(true)
    }
    for (const day of monthGrid(spDate(2026, 11, 1)).flat()) {
      expect(lessonsForDay(idx, day).map((l) => l.id)).toEqual(lessonsOnDay(many, day).map((l) => l.id))
    }
  })
})

describe('componentes não percorrem a lista inteira de aulas', () => {
  it('nenhum .vue importa ou chama lessonsOnDay (consulta sempre pelo índice)', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, e.name)
        if (e.isDirectory()) walk(full)
        else if (e.name.endsWith('.vue')) files.push(full)
      }
    }
    walk(join(process.cwd(), 'src'))
    expect(files.length).toBeGreaterThan(10)
    const offenders = files.filter((f) => /lessonsOnDay\s*[(,}]|lessonsOnDay\s*from/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})

describe('índice compartilhado na store da agenda', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('só é reconstruído quando as aulas ou o filtro mudam, nunca ao selecionar datas', async () => {
    const data = useDataStore()
    await data.load()
    const agenda = useAgendaStore()
    const first = agenda.lessonsByDay
    agenda.select(spDate(2026, 11, 10)); agenda.shiftDays(7); agenda.goToday()
    expect(agenda.lessonsByDay).toBe(first)
    agenda.setFilter(data.students[0]!.id)
    expect(agenda.lessonsByDay).not.toBe(first)
    expect([...agenda.lessonsByDay.values()].flat().every((l) => l.studentId === data.students[0]!.id)).toBe(true)
    agenda.setFilter(null)
    expect([...agenda.lessonsByDay.values()].flat()).toHaveLength(data.lessons.length)
  })

  // Contrato do shallowRef (stores/data.ts): só substituir a lista inteira dispara reatividade.
  // Se este teste falhar porque a store voltou a usar `ref` profundo, atualize também a documentação.
  it('substituir a lista (imutável) atualiza o índice; alterar um elemento por dentro, não', async () => {
    const data = useDataStore()
    await data.load()
    const agenda = useAgendaStore()
    const first = agenda.lessonsByDay
    data.lessons[0]!.status = 'cancelled' // mutação direta: NÃO é detectada
    expect(agenda.lessonsByDay).toBe(first)
    data.allLessons = data.lessons.slice(1) // substituição imutável: é detectada
    expect(agenda.lessonsByDay).not.toBe(first)
    expect([...agenda.lessonsByDay.values()].flat()).toHaveLength(data.lessons.length)
  })
})

