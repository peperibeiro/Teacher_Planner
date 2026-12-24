import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { markAllRead, markRead, unreadCount } from '@/domain/notifications'
import { summarize } from '@/domain/summary'
import { completeTask } from '@/domain/tasks'
import { planReconcile } from '@/domain/reconcile'
import { detectConflicts } from '@/domain/conflicts'
import { activeIndexOf, applyStudentPlan, planPause, planResume, planSaveStudent, type PlanContext, type ScheduleApply, type StudentPlan } from '@/domain/studentPlan'
import type { StudentDraft } from '@/domain/studentValidation'
import type { DateKey } from '@/domain/dateKey'
import { applyPlan } from '@/domain/reconcile'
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
  const allTasks = shallowRef<Task[]>([])
  const allNotifications = shallowRef<AppNotification[]>([])
  const now = ref<Date>(nowSP())

  // Editar a programação ou pausar remove aulas futuras. Uma tarefa PENDENTE de aula que não existe mais fica oculta,
  // junto com a notificação dela. Nada é apagado: se a mesma aula voltar (pausa cancelada), a tarefa reaparece.
  // Tarefas concluídas ou canceladas continuam como histórico. A regra definitiva é da Etapa 4.
  const lessonIds = computed(() => new Set(lessons.value.map((l) => l.id)))
  const tasks = computed(() => allTasks.value.filter((t) => t.status !== 'pending' || !t.lessonId || lessonIds.value.has(t.lessonId)))
  const notifications = computed(() => {
    const visible = new Set(tasks.value.map((t) => t.id))
    return allNotifications.value.filter((n) => visible.has(n.taskId))
  })

  const studentsById = computed<Record<string, Student>>(() => Object.fromEntries(students.value.map((s) => [s.id, s])))
  const tasksById = computed<Record<string, Task>>(() => Object.fromEntries(tasks.value.map((t) => [t.id, t])))
  const unread = computed(() => unreadCount(notifications.value))
  const summary = computed(() => summarize({ lessons: lessons.value, tasks: tasks.value, students: students.value, now: now.value }))

  // Índice por dia das aulas que ocupam horário (sem canceladas): reconstruído só quando a lista é substituída.
  const activeIndex = computed(() => activeIndexOf(lessons.value))
  const planContext = (): PlanContext => ({ students: students.value, lessons: lessons.value, activeIndex: activeIndex.value, now: now.value })

  function commit(plan: StudentPlan) {
    const next = applyStudentPlan(students.value, lessons.value, plan)
    students.value = next.students // substituição imutável (shallowRef)
    lessons.value = next.lessons
  }
  /** Prévia sem efeitos: não altera a store. Chamar quantas vezes quiser. */
  const previewStudent = (draft: StudentDraft, opts: { id?: string; apply?: ScheduleApply } = {}) => planSaveStudent(planContext(), draft, opts)
  /** Salva só se não houver conflito. Salvar de novo o mesmo cadastro não duplica aulas. */
  function saveStudent(draft: StudentDraft, opts: { id?: string; apply?: ScheduleApply } = {}): StudentPlan {
    const plan = planSaveStudent(planContext(), draft, opts)
    if (plan.ok) commit(plan)
    return plan
  }
  const previewPause = (id: string, from: DateKey) => planPause(planContext(), id, from)
  const previewResume = (id: string, back: DateKey) => planResume(planContext(), id, back)
  function pauseStudent(id: string, from: DateKey): StudentPlan {
    const plan = planPause(planContext(), id, from)
    if (plan.ok) commit(plan) // aluno já pausado: nada muda
    return plan
  }
  function resumeStudent(id: string, back: DateKey): StudentPlan {
    const plan = planResume(planContext(), id, back)
    if (plan.ok) commit(plan)
    return plan
  }

  /** Completa a janela de 90 dias de todos os alunos. Idempotente: sem novidade, não altera nada. */
  function extendHorizon() {
    let next = lessons.value
    for (const student of students.value) {
      const plan = planReconcile({ student, lessons: next, now: now.value })
      if (plan.toCreate.length === 0 && plan.toRemove.length === 0) continue
      if (detectConflicts(plan.toCreate, activeIndexOf(next), new Set(plan.toRemove.map((l) => l.id))).length) continue
      next = applyPlan(next, plan)
    }
    if (next !== lessons.value) lessons.value = next
  }

  async function load() {
    status.value = 'loading'
    error.value = null
    try {
      now.value = nowSP()
      const data = await loadAppData(now.value)
      teacherName.value = data.teacher.name
      students.value = data.students
      lessons.value = data.lessons
      allTasks.value = data.tasks
      allNotifications.value = data.notifications
      extendHorizon()
      status.value = 'ready'
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Erro desconhecido'
      status.value = 'error'
    }
  }

  /** Simulação da Etapa 2: qualquer tarefa pode ser concluída. As regras reais por tipo chegam nas Etapas 4 e 5. */
  function complete(taskId: string) {
    allTasks.value = completeTask(allTasks.value, taskId, now.value)
    allNotifications.value = allNotifications.value.map((n) => (n.taskId === taskId ? { ...n, read: true } : n))
  }
  const markNotificationRead = (id: string) => { allNotifications.value = markRead(allNotifications.value, id) }
  const markAllNotificationsRead = () => { allNotifications.value = markAllRead(allNotifications.value) }

  return { status, error, teacherName, students, lessons, allTasks, allNotifications, tasks, notifications, now, studentsById, tasksById, unread, summary, activeIndex, previewStudent, saveStudent, previewPause, previewResume, pauseStudent, resumeStudent, extendHorizon, load, complete, markNotificationRead, markAllNotificationsRead }
})
