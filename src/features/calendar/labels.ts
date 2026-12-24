import { CircleCheck, CircleX, Clock, UserX } from '@lucide/vue'
import type { Component } from 'vue'
import { clock, crossesMidnight, lessonEnd } from '@/domain/calendar'
import type { CancellationAuthor, Lesson, LessonKind, LessonResolution, LessonStatus } from '@/domain/types'

export const statusInfo: Record<LessonStatus, { label: string; icon: Component }> = {
  scheduled: { label: 'Agendada', icon: Clock },
  completed: { label: 'Concluída', icon: CircleCheck },
  cancelled: { label: 'Cancelada', icon: CircleX },
  student_absence: { label: 'Falta do aluno', icon: UserX },
  teacher_absence: { label: 'Falta da professora', icon: UserX },
}

export const cancellationAuthorLabel: Record<CancellationAuthor, string> = { student: 'Aluno', teacher: 'Professora' }

export const resolutionLabel: Record<LessonResolution, string> = { pending: 'Pendente', makeup_scheduled: 'Reposição agendada', lost: 'Aula perdida' }

export const kindLabel = (kind: LessonKind) => (kind === 'makeup' ? 'Reposição' : 'Aula normal')

export const timeRange = (lesson: Pick<Lesson, 'start' | 'durationMinutes'>) => `${clock(lesson.start)}–${clock(lessonEnd(lesson))}${crossesMidnight(lesson) ? ' (+1 dia)' : ''}`

export const durationLabel = (minutes: number) => `${minutes} min`
