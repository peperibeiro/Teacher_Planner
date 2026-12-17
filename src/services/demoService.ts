import { buildDemoLessons, demoNotifications, demoStudents, demoSummary, demoTeacher, studentColors } from '@/mocks/demo'

// Fronteira de dados: na Etapa 6 estas funções passam a consultar o Supabase.
export async function getHomeDemo(today: Date = new Date()) {
  return { teacher: demoTeacher, summary: demoSummary, students: demoStudents, lessons: buildDemoLessons(today) }
}
export async function getNotifications() {
  return demoNotifications
}

/** Cores do aluno como referências aos tokens CSS (`--student-<chave>-strong|soft`). */
export function colorOf(key: string) {
  const known = studentColors.find((c) => c.key === key) ?? studentColors[0]!
  return { key: known.key, label: known.label, strong: `var(--student-${known.key}-strong)`, soft: `var(--student-${known.key}-soft)` }
}
