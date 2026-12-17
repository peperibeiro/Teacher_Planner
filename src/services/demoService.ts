import { demoLessons, demoNotifications, demoSummary, demoTeacher, studentColors } from '@/mocks/demo'

// Fronteira de dados: na Etapa 6 estas funções passam a consultar o Supabase.
export async function getHomeDemo() {
  return { teacher: demoTeacher, summary: demoSummary, lessons: demoLessons }
}
export async function getNotifications() {
  return demoNotifications
}
export function colorOf(key: string) {
  return studentColors.find((c) => c.key === key) ?? studentColors[0]!
}
