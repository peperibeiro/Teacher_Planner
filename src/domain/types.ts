// Tipos de domínio puros (sem Vue nem Supabase). Espelham docs/DATA_MODEL.md.
export type LessonKind = 'normal' | 'makeup'
export type LessonStatus = 'scheduled' | 'completed' | 'cancelled' | 'student_absence' | 'teacher_absence'

export interface Student {
  id: string
  name: string
  level: string
  age?: number
  objective: string
  notes: string
  /** Chave da cor de identificação do aluno (ver tokens `--student-*` em tokens.css). */
  colorKey: string
  pricePerLesson: number
  /** Link individual do Google Meet (https). Cadastrado por aluno, nunca global. */
  meetUrl?: string
  /** Link individual da pasta do Google Drive (https). */
  driveUrl?: string
}

export interface Lesson {
  id: string
  studentId: string
  start: Date
  /** Duração em minutos. Não há duração fixa; o horário final é calculado a partir dela. */
  durationMinutes: number
  kind: LessonKind
  status: LessonStatus
}

export type TaskType = 'prepare_plan' | 'review_lesson' | 'resolve_cancellation' | 'absence_alert'
/** Estado da tarefa. Urgência NÃO é estado: é calculada a partir do prazo (domain/tasks.ts). */
export type TaskStatus = 'pending' | 'done' | 'cancelled'

export interface Task {
  id: string
  type: TaskType
  studentId: string
  lessonId?: string
  title: string
  description: string
  createdAt: Date
  dueAt: Date
  status: TaskStatus
  completedAt?: Date
}

/** Notificação ligada a uma tarefa; título e resumo vêm da própria tarefa. */
export interface AppNotification {
  id: string
  taskId: string
  createdAt: Date
  read: boolean
}
