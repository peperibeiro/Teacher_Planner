import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { planCancellation, type CancellationInput, type CancellationResult } from '@/domain/cancellation'
import { planLessonChange, type LessonChangeInput, type LessonChangeResult } from '@/domain/lessonChange'
import { markAllRead, markRead, unreadCount } from '@/domain/notifications'
import { summarize } from '@/domain/summary'
import { canCompleteManually, completeTask } from '@/domain/tasks'
import type { Conflict } from '@/domain/conflicts'
import { planHorizon } from '@/domain/horizon'
import { dayKey } from '@/domain/calendar'
import { applyOutcome, type LessonOutcome } from '@/domain/lessonOutcome'
import { activeIndexOf, applyStudentPlan, planPause, planResume, planSaveStudent, type PlanContext, type ScheduleApply, type StudentPlan } from '@/domain/studentPlan'
import type { StudentDraft } from '@/domain/studentValidation'
import type { DateKey } from '@/domain/dateKey'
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
    // Tarefa cancelada não avisa mais; a notificação continua guardada.
    const visible = new Set(tasks.value.filter((t) => t.status !== 'cancelled').map((t) => t.id))
    return allNotifications.value.filter((n) => visible.has(n.taskId))
  })

  const studentsById = computed<Record<string, Student>>(() => Object.fromEntries(students.value.map((s) => [s.id, s])))
  const tasksById = computed<Record<string, Task>>(() => Object.fromEntries(tasks.value.map((t) => [t.id, t])))
  const unread = computed(() => unreadCount(notifications.value))
  const summary = computed(() => summarize({ lessons: lessons.value, tasks: tasks.value, now: now.value }))

  // Índice por dia das aulas que ocupam horário (sem canceladas): reconstruído só quando a lista é substituída.
  const activeIndex = computed(() => activeIndexOf(lessons.value))
  // Cada plano usa a hora do momento da operação, não a do carregamento. Ler `now` mantém as prévias reativas;
  // a hora nova não é gravada aqui porque as prévias rodam dentro de `computed`.
  const planContext = (): PlanContext => {
    void now.value
    return { students: students.value, lessons: lessons.value, activeIndex: activeIndex.value, now: nowSP() }
  }
  /** Atualiza o relógio reativo. Na virada do dia, a janela de aulas futuras avança junto. */
  function refreshNow() {
    const fresh = nowSP()
    if (fresh.getTime() === now.value.getTime()) return // mesma hora: não recalcular nada
    const previous = dayKey(now.value)
    now.value = fresh
    if (status.value === 'ready' && dayKey(now.value) !== previous) extendHorizon()
  }

  function commit(plan: StudentPlan) {
    const next = applyStudentPlan(students.value, lessons.value, plan)
    students.value = next.students // substituição imutável (shallowRef)
    lessons.value = next.lessons
    extendHorizon() // um horário liberado pode permitir criar o que estava em conflito
  }
  type SaveOptions = { id?: string; apply?: ScheduleApply; priceFrom?: DateKey }
  /** Prévia sem efeitos: não altera a store. Chamar quantas vezes quiser. */
  const previewStudent = (draft: StudentDraft, opts: SaveOptions = {}) => planSaveStudent(planContext(), draft, opts)
  /** Salva só se não houver conflito. Salvar de novo o mesmo cadastro não duplica aulas. */
  function saveStudent(draft: StudentDraft, opts: SaveOptions = {}): StudentPlan {
    refreshNow()
    const plan = planSaveStudent(planContext(), draft, opts)
    if (plan.ok) commit(plan)
    return plan
  }
  const previewPause = (id: string, from: DateKey) => planPause(planContext(), id, from)
  const previewResume = (id: string, back: DateKey) => planResume(planContext(), id, back)
  function pauseStudent(id: string, from: DateKey): StudentPlan {
    refreshNow()
    const plan = planPause(planContext(), id, from)
    if (plan.ok) commit(plan) // aluno já pausado: nada muda
    return plan
  }
  function resumeStudent(id: string, back: DateKey): StudentPlan {
    refreshNow()
    const plan = planResume(planContext(), id, back)
    if (plan.ok) commit(plan)
    return plan
  }

  /** Registra ou corrige o resultado de uma aula terminada. Devolve `false` se a mudança não é permitida. */
  function setLessonOutcome(id: string, outcome: LessonOutcome): boolean {
    refreshNow()
    const next = applyOutcome(lessons.value, id, outcome, nowSP())
    if (next === lessons.value) return false
    lessons.value = next // substituição imutável (shallowRef)
    return true
  }

  /** Cancela uma aula. Recusado (já cancelada, dados faltando), nada muda. */
  function cancelLesson(id: string, input: CancellationInput): CancellationResult {
    refreshNow()
    const at = nowSP()
    const result = planCancellation({ lessons: lessons.value, tasks: allTasks.value, students: students.value }, id, input, at)
    if (!result.ok) return result
    lessons.value = result.lessons
    allTasks.value = result.tasks
    const task = result.createdTask
    if (task) allNotifications.value = [...allNotifications.value, { id: `n:${task.id}`, taskId: task.id, createdAt: at, read: false }]
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }

  const changeState = () => ({ lessons: lessons.value, tasks: allTasks.value, students: students.value })
  /** Prévia sem efeitos da alteração individual de uma aula. */
  const previewLessonChange = (id: string, input: LessonChangeInput): LessonChangeResult => {
    void now.value
    return planLessonChange(changeState(), id, input, nowSP())
  }
  /** Altera data, horário e duração só desta ocorrência. Recusado, nada muda. */
  function changeLesson(id: string, input: LessonChangeInput): LessonChangeResult {
    refreshNow()
    const result = planLessonChange(changeState(), id, input, nowSP())
    if (!result.ok) return result
    lessons.value = result.lessons
    allTasks.value = result.tasks
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }

  /** Aulas que a janela não conseguiu criar por conflito de horário, uma a uma. */
  const horizonConflicts = shallowRef<Conflict[]>([])
  /** Completa a janela de 90 dias de todos os alunos. Idempotente: sem novidade, não altera as aulas. */
  function extendHorizon() {
    const result = planHorizon(students.value, lessons.value, nowSP())
    if (result.lessons !== lessons.value) lessons.value = [...result.lessons]
    horizonConflicts.value = result.conflicts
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

  /** Simulação da Etapa 2, exceto "Resolver cancelamento". As demais regras reais chegam nas Etapas 4 e 5. */
  function complete(taskId: string) {
    const task = tasksById.value[taskId]
    if (task && !canCompleteManually(task)) return
    allTasks.value = completeTask(allTasks.value, taskId, now.value)
    allNotifications.value = allNotifications.value.map((n) => (n.taskId === taskId ? { ...n, read: true } : n))
  }
  const markNotificationRead = (id: string) => { allNotifications.value = markRead(allNotifications.value, id) }
  const markAllNotificationsRead = () => { allNotifications.value = markAllRead(allNotifications.value) }

  return { status, error, teacherName, students, lessons, allTasks, allNotifications, tasks, notifications, now, studentsById, tasksById, unread, summary, activeIndex, refreshNow, horizonConflicts, previewStudent, saveStudent, previewPause, previewResume, pauseStudent, resumeStudent, setLessonOutcome, cancelLesson, previewLessonChange, changeLesson, extendHorizon, load, complete, markNotificationRead, markAllNotificationsRead }
})
