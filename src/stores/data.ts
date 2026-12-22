import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { markAllRead, markRead, unreadCount } from '@/domain/notifications'
import { summarize } from '@/domain/summary'
import { completeTask } from '@/domain/tasks'
import { nowSP } from '@/domain/time'
import type { AppNotification, Lesson, Student, Task } from '@/domain/types'
import { loadAppData } from '@/services/demoService'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

// Dados do aplicativo (mocks na Etapa 2). Na Etapa 6, `load` passa a consultar o Supabase.
export const useDataStore = defineStore('data', () => {
  // shallowRef: as listas NÃO são reativas por dentro. Só substituir a lista inteira (imutável) atualiza a
  // interface e o índice por dia: `lessons.value = lessons.value.map(...)`. Nunca `lessons.value[0].x = ...` nem `push`.
  const status = ref<LoadStatus>('idle')
  const error = ref<string | null>(null)
  const teacherName = ref('')
  const students = shallowRef<Student[]>([])
  const lessons = shallowRef<Lesson[]>([])
  const tasks = shallowRef<Task[]>([])
  const notifications = shallowRef<AppNotification[]>([])
  const now = ref<Date>(nowSP())

  const studentsById = computed<Record<string, Student>>(() => Object.fromEntries(students.value.map((s) => [s.id, s])))
  const tasksById = computed<Record<string, Task>>(() => Object.fromEntries(tasks.value.map((t) => [t.id, t])))
  const unread = computed(() => unreadCount(notifications.value))
  const summary = computed(() => summarize({ lessons: lessons.value, tasks: tasks.value, students: students.value, now: now.value }))

  async function load() {
    status.value = 'loading'
    error.value = null
    try {
      now.value = nowSP()
      const data = await loadAppData(now.value)
      teacherName.value = data.teacher.name
      students.value = data.students
      lessons.value = data.lessons
      tasks.value = data.tasks
      notifications.value = data.notifications
      status.value = 'ready'
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Erro desconhecido'
      status.value = 'error'
    }
  }

  /** Simulação da Etapa 2: qualquer tarefa pode ser concluída. As regras reais por tipo chegam nas Etapas 4 e 5. */
  function complete(taskId: string) {
    tasks.value = completeTask(tasks.value, taskId, now.value)
    notifications.value = notifications.value.map((n) => (n.taskId === taskId ? { ...n, read: true } : n))
  }
  const markNotificationRead = (id: string) => { notifications.value = markRead(notifications.value, id) }
  const markAllNotificationsRead = () => { notifications.value = markAllRead(notifications.value) }

  return { status, error, teacherName, students, lessons, tasks, notifications, now, studentsById, tasksById, unread, summary, load, complete, markNotificationRead, markAllNotificationsRead }
})
