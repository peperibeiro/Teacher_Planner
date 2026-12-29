// Tarefas e notificações de exemplo, derivadas das aulas simuladas (Etapa 2). Substituídas pelo Supabase na Etapa 6.
import { addDays, addHours, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { lessonEnd } from '@/domain/calendar'
import { lessonTaskDescription, lessonTaskDueAt, taskTitles } from '@/domain/tasks'
import { toSP } from '@/domain/time'
import type { AppNotification, Lesson, Student, Task } from '@/domain/types'

const when = (d: Date) => format(toSP(d), "EEEE, d 'de' MMMM 'às' HH:mm", { locale: ptBR })

export function buildDemoTasks(lessons: Lesson[], students: Student[], now: Date): Task[] {
  const name = new Map(students.map((s) => [s.id, s.name]))
  const tasks: Task[] = []
  const add = (t: Omit<Task, 'id' | 'title'>) =>
    tasks.push({ ...t, id: `${t.type}:${t.lessonId}`, title: taskTitles[t.type] })
  const upcoming = lessons.filter((l) => l.kind === 'normal' && l.status === 'scheduled' && l.start > now && l.start < addDays(now, 7))
  // Pendentes: "Preparar plano" se conclui anexando o link no planejamento (5C), e os exemplos não têm planos.
  upcoming.forEach((l) => {
    add({ type: 'prepare_plan', studentId: l.studentId, lessonId: l.id, createdAt: addDays(l.start, -7), dueAt: lessonTaskDueAt('prepare_plan', l)!,
      description: lessonTaskDescription('prepare_plan', name.get(l.studentId)!, l.start),
      status: 'pending' })
  })
  for (const l of lessons) {
    const end = lessonEnd(l)
    const ageDays = (now.getTime() - end.getTime()) / 86_400_000
    if (l.status === 'completed' && ageDays > 0 && ageDays <= 7) {
      const done = ageDays > 3
      add({ type: 'review_lesson', studentId: l.studentId, lessonId: l.id, createdAt: end, dueAt: lessonTaskDueAt('review_lesson', l)!,
        description: lessonTaskDescription('review_lesson', name.get(l.studentId)!, l.start),
        status: done ? 'done' : 'pending', completedAt: done ? addHours(end, 3) : undefined })
    }
    if (l.status === 'cancelled' && ageDays > 0 && ageDays <= 14) {
      // Prazo da especificação (3.5): no momento do cancelamento.
      const at = l.cancellation?.cancelledAt ?? l.start
      add({ type: 'resolve_cancellation', studentId: l.studentId, lessonId: l.id, createdAt: at, dueAt: at,
        description: `A aula de ${name.get(l.studentId)} de ${when(l.start)} foi cancelada. Remarcar ou marcar como perdida.`,
        ...(l.resolution === 'pending' ? { status: 'pending' as const } : { status: 'done' as const, completedAt: at }) })
      add({ type: 'prepare_plan', studentId: l.studentId, lessonId: l.id, createdAt: addDays(l.start, -7), dueAt: addDays(l.start, -3),
        description: `Plano da aula cancelada de ${when(l.start)}.`, status: 'cancelled' })
    }
    if (l.status === 'student_absence' && ageDays > 0 && ageDays <= 14) {
      add({ type: 'absence_alert', studentId: l.studentId, lessonId: l.id, createdAt: end, dueAt: addDays(end, 1),
        description: lessonTaskDescription('absence_alert', name.get(l.studentId)!, l.start), status: 'pending' })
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
