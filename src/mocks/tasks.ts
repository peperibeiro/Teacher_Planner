// Tarefas e notificações de exemplo, derivadas das aulas simuladas (Etapa 2). Substituídas pelo Supabase na Etapa 6.
import { addDays, addHours, addMinutes, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { lessonEnd } from '@/domain/calendar'
import { toSP } from '@/domain/time'
import type { AppNotification, Lesson, Student, Task, TaskType } from '@/domain/types'

export const taskTitles: Record<TaskType, string> = {
  prepare_plan: 'Preparar plano de aula',
  review_lesson: 'Avaliar aula',
  resolve_cancellation: 'Resolver cancelamento',
  absence_alert: 'Verificar faltas',
}

const when = (d: Date) => format(toSP(d), "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })

export function buildDemoTasks(lessons: Lesson[], students: Student[], now: Date): Task[] {
  const name = new Map(students.map((s) => [s.id, s.name]))
  const tasks: Task[] = []
  const add = (t: Omit<Task, 'id' | 'title'>) =>
    tasks.push({ ...t, id: `${t.type}:${t.lessonId}`, title: taskTitles[t.type] })
  const upcoming = lessons.filter((l) => l.kind === 'normal' && l.status === 'scheduled' && l.start > now && l.start < addDays(now, 7))
  upcoming.forEach((l, i) => {
    const done = i === 0
    add({ type: 'prepare_plan', studentId: l.studentId, lessonId: l.id, createdAt: addDays(l.start, -7), dueAt: addDays(l.start, -3),
      description: `Planejar a aula de ${name.get(l.studentId)} de ${when(l.start)}.`,
      status: done ? 'done' : 'pending', completedAt: done ? addHours(now, -2) : undefined })
  })
  for (const l of lessons) {
    const end = lessonEnd(l)
    const ageDays = (now.getTime() - end.getTime()) / 86_400_000
    if (l.status === 'completed' && ageDays > 0 && ageDays <= 7) {
      const done = ageDays > 3
      add({ type: 'review_lesson', studentId: l.studentId, lessonId: l.id, createdAt: end, dueAt: addMinutes(end, 30),
        description: `Registrar a avaliação da aula de ${name.get(l.studentId)} de ${when(l.start)}.`,
        status: done ? 'done' : 'pending', completedAt: done ? addHours(end, 3) : undefined })
    }
    if (l.status === 'cancelled' && ageDays > 0 && ageDays <= 14) {
      add({ type: 'resolve_cancellation', studentId: l.studentId, lessonId: l.id, createdAt: l.start, dueAt: l.start,
        description: `A aula de ${name.get(l.studentId)} de ${when(l.start)} foi cancelada. Remarcar ou marcar como perdida.`, status: 'pending' })
      add({ type: 'prepare_plan', studentId: l.studentId, lessonId: l.id, createdAt: addDays(l.start, -7), dueAt: addDays(l.start, -3),
        description: `Plano da aula cancelada de ${when(l.start)}.`, status: 'cancelled' })
    }
    if (l.status === 'student_absence' && ageDays > 0 && ageDays <= 14) {
      add({ type: 'absence_alert', studentId: l.studentId, lessonId: l.id, createdAt: end, dueAt: addDays(end, 1),
        description: `${name.get(l.studentId)} faltou em ${when(l.start)}. Verifique se a falta precisa ser comunicada à plataforma externa.`, status: 'pending' })
    }
  }
  return tasks
}

/** Uma notificação por tarefa não cancelada; tarefas concluídas já foram vistas. */
export function buildDemoNotifications(tasks: Task[], now: Date): AppNotification[] {
  return tasks
    .filter((t) => t.status !== 'cancelled' && t.createdAt <= now)
    .map((t, i) => ({ id: `n:${t.id}`, taskId: t.id, createdAt: t.createdAt, read: t.status === 'done' || i % 3 === 2 }))
}
