import { buildDemoLessons, buildDemoStudents, demoTeacher, studentColors } from '@/mocks/demo'
import { buildDemoNotifications, buildDemoTasks } from '@/mocks/tasks'
import { nowSP } from '@/domain/time'

// Fronteira de dados: na Etapa 6 estas funções passam a consultar o Supabase.
export async function loadAppData(now: Date = nowSP()) {
  const students = buildDemoStudents(now)
  const lessons = buildDemoLessons(now, students)
  const tasks = buildDemoTasks(lessons, students, now)
  return { teacher: demoTeacher, students, lessons, tasks, notifications: buildDemoNotifications(tasks, now) }
}

/** Cores do aluno como referências aos tokens CSS (`--student-<chave>-strong|soft`). */
export function colorOf(key: string) {
  const known = studentColors.find((c) => c.key === key) ?? studentColors[0]!
  return { key: known.key, label: known.label, strong: `var(--student-${known.key}-strong)`, soft: `var(--student-${known.key}-soft)` }
}
