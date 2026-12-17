// Dados de exemplo apenas para demonstrar a interface (Etapa 1 revisada). Substituídos pelo Supabase na Etapa 6.
import { addDays, setHours, setMinutes, startOfDay } from 'date-fns'
import type { Lesson, LessonStatus, Student } from '@/domain/types'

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

export interface DemoNotification { id: number; title: string; text: string }

export const demoTeacher = { name: 'Ana' }
export const demoSummary = { pendingTasks: 4, forecast: 3240 }

// Sem links de Meet/Drive: eles são cadastrados por aluno (Etapa 3) e não há links fictícios.
export const demoStudents: Student[] = [
  { id: 'maria', name: 'Maria Clara', level: 'Intermediário', objective: 'Conversação', notes: '', colorKey: 'violet', pricePerLesson: 80 },
  { id: 'pedro', name: 'Pedro Henrique', level: 'Básico', age: 14, objective: 'Reforço escolar', notes: '', colorKey: 'coral', pricePerLesson: 50 },
  { id: 'joana', name: 'Joana Lima', level: 'Avançado', objective: 'Entrevistas de emprego', notes: '', colorKey: 'teal', pricePerLesson: 90 },
  { id: 'lucas', name: 'Lucas Andrade', level: 'Intermediário', objective: 'Viagem', notes: '', colorKey: 'blue', pricePerLesson: 120 },
  { id: 'beatriz', name: 'Beatriz Nunes', level: 'Básico', age: 11, objective: 'Vocabulário', notes: '', colorKey: 'rose', pricePerLesson: 45 },
]

interface Rule { studentId: string; weekday: number; time: [number, number]; duration: number }
// weekday: ISO (1 = segunda … 7 = domingo). Durações variadas de propósito: 30, 60 e 90 min.
const rules: Rule[] = [
  { studentId: 'maria', weekday: 1, time: [9, 0], duration: 60 },
  { studentId: 'maria', weekday: 4, time: [9, 0], duration: 60 },
  { studentId: 'pedro', weekday: 2, time: [14, 30], duration: 30 },
  { studentId: 'joana', weekday: 1, time: [19, 0], duration: 60 },
  { studentId: 'joana', weekday: 4, time: [19, 0], duration: 60 },
  { studentId: 'lucas', weekday: 3, time: [10, 0], duration: 90 },
  { studentId: 'lucas', weekday: 6, time: [10, 0], duration: 60 },
  { studentId: 'beatriz', weekday: 2, time: [16, 0], duration: 30 },
  { studentId: 'beatriz', weekday: 5, time: [8, 30], duration: 30 },
]

const isoWeekday = (d: Date) => (d.getDay() === 0 ? 7 : d.getDay())
const at = (day: Date, [h, m]: [number, number]) => setMinutes(setHours(startOfDay(day), h), m)

/** Gera aulas de exemplo de 60 dias antes a 60 dias depois de `today`. */
export function buildDemoLessons(today: Date): Lesson[] {
  const base = startOfDay(today)
  const lessons: Lesson[] = []
  for (let offset = -60; offset <= 60; offset++) {
    const day = addDays(base, offset)
    for (const rule of rules) {
      if (isoWeekday(day) !== rule.weekday) continue
      const status: LessonStatus = offset < 0 ? 'completed' : 'scheduled'
      lessons.push({
        id: `${rule.studentId}-${offset}`, studentId: rule.studentId, start: at(day, rule.time),
        durationMinutes: rule.duration, kind: 'normal', status,
      })
    }
  }
  // Uma reposição hoje, no lugar da aula normal cancelada do Pedro na terça anterior.
  const makeupStart = at(base, [14, 30])
  const cancelled = lessons.filter((l) => l.studentId === 'pedro' && l.start < base).at(-1)
  if (cancelled) cancelled.status = 'cancelled'
  const lastBeatriz = lessons.filter((l) => l.studentId === 'beatriz' && l.start < base).at(-1)
  if (lastBeatriz) lastBeatriz.status = 'student_absence'
  const free = lessons.filter((l) => l.start.getTime() !== makeupStart.getTime())
  free.push({ id: 'pedro-makeup', studentId: 'pedro', start: makeupStart, durationMinutes: 30, kind: 'makeup', status: 'scheduled' })
  return free.sort((a, b) => a.start.getTime() - b.start.getTime())
}

export const demoNotifications: DemoNotification[] = [
  { id: 1, title: 'Preparar plano de aula', text: 'Exemplo: aula de Maria Clara em 3 dias.' },
  { id: 2, title: 'Avaliar aula', text: 'Exemplo: aula de Joana Lima terminou há 30 min.' },
]
