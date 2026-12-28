// Dados de exemplo apenas para demonstrar a interface. Substituídos pelo Supabase na Etapa 6.
// Os alunos têm programação semanal real; as aulas são geradas por `generateOccurrences` (mesma função do cadastro).
import { subDays } from 'date-fns'
import { dayKey } from '@/domain/calendar'
import { addDaysKey } from '@/domain/dateKey'
import { HORIZON_DAYS } from '@/domain/reconcile'
import { spDate } from '@/domain/time'
import { generateOccurrences } from '@/domain/schedule'
import type { Lesson, Student, ScheduleSlot } from '@/domain/types'

/** Chaves de cor de aluno. Os valores vivem em tokens.css (`--student-<chave>-strong|soft`). */
export interface StudentColor { key: string; label: string }
export const studentColors: StudentColor[] = [
  { key: 'violet', label: 'Lilás' },
  { key: 'blue', label: 'Azul' },
  { key: 'teal', label: 'Menta' },
  { key: 'rose', label: 'Rosa' },
  { key: 'coral', label: 'Coral' },
  { key: 'amber', label: 'Âmbar' },
  { key: 'olive', label: 'Oliva' },
  { key: 'slate', label: 'Ardósia' },
]

export const demoTeacher = { name: 'Livia' }

type Slot = [weekday: number, time: string, minutes: number]
const slots = (list: Slot[]): ScheduleSlot[] => list.map(([weekday, startTime, durationMinutes], i) => ({ id: `slot-${i + 1}`, weekday, startTime, durationMinutes }))

/** Sem links de Meet/Drive: são cadastrados por aluno e não há links fictícios. `today` define o início da agenda (60 dias atrás). */
export function buildDemoStudents(today: Date): Student[] {
  const todayKey = dayKey(today)
  const startDate = addDaysKey(todayKey, -60)
  const base = { notes: '', absencePolicy: 'unset' as const, pauses: [] as Student['pauses'], status: 'active' as const }
  const mk = (id: string, name: string, level: string, objective: string, colorKey: string, price: number, list: Slot[], age?: number): Student =>
    ({ ...base, id, name, level, objective, age, colorKey, priceCents: price * 100, schedule: { startDate, slots: slots(list) } })
  return [
    mk('maria', 'Maria Clara', 'Intermediate', 'Conversação', 'violet', 80, [[1, '09:00', 60], [4, '09:00', 60]]),
    mk('pedro', 'Pedro Henrique', 'Beginner', 'Reforço escolar', 'coral', 50, [[2, '14:30', 30]], 14),
    mk('joana', 'Joana Lima', 'Advanced', 'Entrevistas de emprego', 'teal', 90, [[1, '19:00', 60], [4, '19:00', 60]]),
    mk('lucas', 'Lucas Andrade', 'Intermediate', 'Viagem', 'blue', 120, [[3, '10:00', 90], [6, '10:00', 60]]),
    mk('beatriz', 'Beatriz Nunes', 'Beginner', 'Vocabulário', 'rose', 45, [[2, '16:00', 30], [5, '08:30', 30]], 11),
    { ...mk('rafael', 'Rafael Torres', 'Elementary', 'Prova de proficiência', 'amber', 70, [[3, '14:00', 30], [5, '14:00', 30]]), status: 'paused', pauses: [{ from: addDaysKey(todayKey, -20) }] },
  ]
}

/** Aulas de 60 dias antes a 90 dias depois de `today`, geradas pelas programações. Datas passadas aparecem como concluídas. */
export function buildDemoLessons(today: Date, students: Student[]): Lesson[] {
  const todayKey = dayKey(today)
  const window = { from: addDaysKey(todayKey, -60), to: addDaysKey(todayKey, HORIZON_DAYS) }
  const lessons = students.flatMap((s) => generateOccurrences(s.id, s.schedule, window, s.pauses).map((l): Lesson => ({ ...l, priceCents: s.priceCents })))
    .map((l): Lesson => (dayKey(l.start) < todayKey ? { ...l, status: 'completed' } : l))
  const lastPast = (studentId: string) => lessons.filter((l) => l.studentId === studentId && l.status === 'completed').at(-1)
  const cancelled = lastPast('pedro')
  const absent = lastPast('beatriz')
  const out = lessons.map((l): Lesson => {
    if (l === absent) return { ...l, status: 'student_absence' }
    if (l !== cancelled) return l
    // Cancelamento de exemplo completo: avisado pelo aluno na véspera, já com a reposição abaixo marcada.
    return { ...l, status: 'cancelled', resolution: 'makeup_scheduled', cancellation: { reason: 'Compromisso escolar no horário da aula.', by: 'student', cancelledAt: subDays(l.start, 1), previousStatus: 'scheduled' } }
  })
  if (cancelled) {
    // Reposição de hoje, às 13:00 (horário livre), apontando para a aula cancelada.
    const [y, m, d] = todayKey.split('-').map(Number)
    out.push({ id: 'pedro-makeup', studentId: 'pedro', start: spDate(y!, m! - 1, d!, 13, 0), durationMinutes: 30, kind: 'makeup', status: 'scheduled', priceCents: 0, makeupForId: cancelled.id })
  }
  return out.sort((a, b) => a.start.getTime() - b.start.getTime())
}
