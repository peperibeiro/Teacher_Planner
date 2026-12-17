// Dados de exemplo apenas para demonstrar a identidade visual (Etapa 1).
export type StudentColor = { key: string; label: string; strong: string; soft: string }

export const studentColors: StudentColor[] = [
  { key: 'teal', label: 'Verde-azulado', strong: '#2f8f83', soft: '#d9efe8' },
  { key: 'blue', label: 'Azul', strong: '#3b7fb5', soft: '#dfedf6' },
  { key: 'violet', label: 'Violeta', strong: '#7a63c4', soft: '#e9e3fa' },
  { key: 'rose', label: 'Rosa', strong: '#c2557d', soft: '#f8e1e9' },
  { key: 'coral', label: 'Coral', strong: '#cc6a4a', soft: '#fbe5dc' },
  { key: 'amber', label: 'Âmbar', strong: '#b07a14', soft: '#f8ecc9' },
  { key: 'olive', label: 'Oliva', strong: '#6b7f2a', soft: '#e8eed0' },
  { key: 'slate', label: 'Ardósia', strong: '#56677a', soft: '#e3e8ee' },
]

export interface DemoLesson {
  id: number; time: string; student: string; colorKey: string
  kind: 'Aula' | 'Reposição'; duration: string
}
export interface DemoNotification { id: number; title: string; text: string }

export const demoTeacher = { name: 'Ana' }
export const demoSummary = { lessonsToday: 3, pendingTasks: 4, forecast: 3240 }
export const demoLessons: DemoLesson[] = [
  { id: 1, time: '09:00', student: 'Maria Clara', colorKey: 'violet', kind: 'Aula', duration: '60 min' },
  { id: 2, time: '14:30', student: 'Pedro Henrique', colorKey: 'coral', kind: 'Reposição', duration: '30 min' },
  { id: 3, time: '19:00', student: 'Joana Lima', colorKey: 'teal', kind: 'Aula', duration: '60 min' },
]
export const demoNotifications: DemoNotification[] = [
  { id: 1, title: 'Preparar plano de aula', text: 'Exemplo: aula de Maria Clara em 3 dias.' },
  { id: 2, title: 'Avaliar aula', text: 'Exemplo: aula de Joana Lima terminou há 30 min.' },
]
