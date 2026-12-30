import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { readLeadDays, saveLeadDays } from '@/app/prepSettings'
import { planManualTask, reopenManual, type ManualDraft, type ManualResult } from '@/domain/manualTasks'
import { isPrepAvailable, isValidLeadDays, syncPrepTasks } from '@/domain/prepTasks'
import { planArchive, type ArchiveResult } from '@/domain/archive'
import { isOperational, planAgendaRemoval, planAgendaRestore, removalBlock, type RemovalBlock, type RemovalResult, type RestoreResult } from '@/domain/agendaRemoval'
import { evaluationOf, planEvaluation, settleReviewTask, type EvaluationDraft, type EvaluationResult } from '@/domain/evaluation'
import { planCancellation, type CancellationInput, type CancellationResult } from '@/domain/cancellation'
import { planLessonChange, type LessonChangeInput, type LessonChangeResult } from '@/domain/lessonChange'
import { planLessonPlan, syncRetirement, type PlanDraft, type PlanResult } from '@/domain/lessonPlan'
import { planLevel, type LevelInput, type LevelResult } from '@/domain/levels'
import { planLost, planMakeup, type LostResult, type MakeupInput, type MakeupResult } from '@/domain/makeup'
import { planOneOffLesson, type OneOffInput, type OneOffResult } from '@/domain/oneOffLesson'
import { markAllRead, markRead, unreadCount } from '@/domain/notifications'
import { summarize } from '@/domain/summary'
import { canCompleteManually, completeTask, syncOutcomeTasks } from '@/domain/tasks'
import type { Conflict } from '@/domain/conflicts'
import { planHorizon } from '@/domain/horizon'
import { dayKey } from '@/domain/calendar'
import { applyOutcome, type LessonOutcome } from '@/domain/lessonOutcome'
import { activeIndexOf, applyStudentPlan, planPause, planRestoreStudent, planResume, planSaveStudent, type PauseOptions, type PlanContext, type ScheduleApply, type StudentPlan } from '@/domain/studentPlan'
import type { StudentDraft } from '@/domain/studentValidation'
import type { DateKey } from '@/domain/dateKey'
import { nowSP } from '@/domain/time'
import type { AppNotification, Lesson, LessonEvaluation, LessonPlan, LevelRecord, RetireReason, Student, Task } from '@/domain/types'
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
  // FONTE ÚNICA das aulas, inclusive as removidas da agenda (4A.4): a recorrência precisa vê-las para não recriá-las.
  // Toda escrita é aqui, substituindo a lista inteira. `lessons` (abaixo) é a visão operacional e a que as telas leem.
  const allLessons = shallowRef<Lesson[]>([])
  const allTasks = shallowRef<Task[]>([])
  const allNotifications = shallowRef<AppNotification[]>([])
  // Avaliações (5A): entidade própria, uma por aula. Nunca são apagadas (arquivar ou corrigir a aula não as remove).
  const evaluations = shallowRef<LessonEvaluation[]>([])
  // Planejamentos (5C): entidade própria, um por ocorrência. Nunca são apagados.
  const lessonPlans = shallowRef<LessonPlan[]>([])
  // Níveis de desenvolvimento (5B): registro manual, com histórico. Nunca apagados.
  const developmentLevels = shallowRef<LevelRecord[]>([])
  const now = ref<Date>(nowSP())

  // Visão operacional: sem as aulas removidas da agenda. Calendários, resumos, listas e conflitos usam esta.
  const lessons = computed(() => allLessons.value.filter(isOperational))

  // Editar a programação ou pausar remove aulas futuras. Uma tarefa PENDENTE de aula que não existe mais fica oculta,
  // junto com a notificação dela. Nada é apagado: se a mesma aula voltar (pausa cancelada), a tarefa reaparece.
  // Tarefas concluídas ou canceladas continuam como histórico. A regra definitiva é da Etapa 4.
  // Tarefa manual é independente da agenda. A preparação só aparece a partir da antecedência configurada.
  const prepLeadDays = ref(readLeadDays())
  const lessonsById = computed(() => new Map(lessons.value.map((l) => [l.id, l])))
  const tasks = computed(() => allTasks.value.filter((t) => {
    if (t.status !== 'pending' || t.type === 'manual' || !t.lessonId) return true
    const lesson = lessonsById.value.get(t.lessonId)
    return !!lesson && (t.type !== 'prepare_plan' || isPrepAvailable(lesson.start, prepLeadDays.value, now.value))
  }))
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
    return { students: students.value, lessons: allLessons.value, activeIndex: activeIndex.value, now: nowSP() }
  }
  /** Atualiza o relógio reativo. Na virada do dia, a janela de aulas futuras avança junto. */
  function refreshNow() {
    const fresh = nowSP()
    if (fresh.getTime() === now.value.getTime()) return // mesma hora: não recalcular nada
    const previous = dayKey(now.value)
    now.value = fresh
    if (status.value === 'ready' && dayKey(now.value) !== previous) extendHorizon()
  }

  /** Chamar depois de toda mudança que pode retirar ou devolver aulas: o planejamento vai para o histórico ou volta. */
  function syncPlans(before: readonly Lesson[], reason: RetireReason) {
    lessonPlans.value = syncRetirement(lessonPlans.value, before, allLessons.value, reason, nowSP())
  }

  function commit(plan: StudentPlan, reason: RetireReason = 'schedule') {
    const before = allLessons.value
    const next = applyStudentPlan(students.value, allLessons.value, plan)
    students.value = next.students // substituição imutável (shallowRef)
    allLessons.value = next.lessons
    syncPlans(before, reason)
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
  const previewPause = (id: string, from: DateKey, opts?: PauseOptions) => planPause(planContext(), id, from, opts)
  const previewResume = (id: string, back: DateKey) => planResume(planContext(), id, back)
  function pauseStudent(id: string, from: DateKey, opts?: PauseOptions): StudentPlan {
    refreshNow()
    const plan = planPause(planContext(), id, from, opts)
    if (plan.ok) commit(plan, 'pause') // aluno já pausado: nada muda
    return plan
  }
  function resumeStudent(id: string, back: DateKey): StudentPlan {
    refreshNow()
    const plan = planResume(planContext(), id, back)
    if (plan.ok) commit(plan)
    return plan
  }

  const archiveState = () => ({ students: students.value, lessons: allLessons.value, tasks: allTasks.value })
  /** Prévia sem efeitos do arquivamento. */
  const previewArchive = (id: string, opts: PauseOptions = {}): ArchiveResult => {
    void now.value
    return planArchive(archiveState(), id, opts, nowSP())
  }
  /** Arquiva o aluno. Recusado, nada muda. */
  function archiveStudent(id: string, opts: PauseOptions = {}): ArchiveResult {
    refreshNow()
    const result = planArchive(archiveState(), id, opts, nowSP())
    if (!result.ok) return result
    students.value = result.students
    const before = allLessons.value
    allLessons.value = result.lessons
    syncPlans(before, 'archive')
    allTasks.value = result.tasks
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }
  const previewRestoreStudent = (id: string, back: DateKey) => planRestoreStudent(planContext(), id, back, allTasks.value)
  function restoreStudent(id: string, back: DateKey): StudentPlan {
    refreshNow()
    const plan = planRestoreStudent(planContext(), id, back, allTasks.value)
    if (!plan.ok) return plan
    if (plan.tasks) allTasks.value = plan.tasks
    commit(plan)
    return plan
  }

  /** Registra ou corrige o resultado de uma aula terminada. Devolve `false` se a mudança não é permitida. */
  function setLessonOutcome(id: string, outcome: LessonOutcome): boolean {
    refreshNow()
    const at = nowSP()
    const next = applyOutcome(allLessons.value, id, outcome, at)
    if (next === allLessons.value) return false
    const lesson = next.find((l) => l.id === id)!
    const sync = syncOutcomeTasks(allTasks.value, lesson, studentsById.value[lesson.studentId]?.name ?? 'aluno', at)
    allLessons.value = next // substituição imutável (shallowRef)
    // Aula que volta a ser concluída e já tem avaliação: a tarefa não fica pendente nem avisa.
    const settled = lesson.status === 'completed' && evaluationOf(evaluations.value, id)
      ? settleReviewTask(sync.tasks, id, at) : { tasks: sync.tasks, completedTaskIds: [] as string[] }
    allTasks.value = settled.tasks
    const done = new Set(settled.completedTaskIds)
    for (const taskId of [...sync.created.map((t) => t.id), ...sync.reopenedIds]) if (!done.has(taskId)) notifyAgain(taskId, at)
    return true
  }

  /** Cria ou edita a avaliação de uma aula concluída e conclui a tarefa "Avaliar aula" dela. Recusado, nada muda. */
  function saveEvaluation(lessonId: string, draft: EvaluationDraft): EvaluationResult {
    refreshNow()
    const result = planEvaluation({ lessons: allLessons.value, tasks: allTasks.value, evaluations: evaluations.value }, lessonId, draft, nowSP())
    if (!result.ok) return result
    evaluations.value = result.evaluations
    allTasks.value = result.tasks
    markTasksRead(result.completedTaskIds)
    return result
  }
  /** Cria ou edita o planejamento de uma aula; o link conclui "Preparar plano". Recusado, nada muda. */
  function saveLessonPlan(lessonId: string, draft: PlanDraft): PlanResult {
    refreshNow()
    const at = nowSP()
    const result = planLessonPlan({ lessons: allLessons.value, tasks: allTasks.value, plans: lessonPlans.value }, lessonId, draft, at)
    if (!result.ok) return result
    lessonPlans.value = result.plans
    allTasks.value = result.tasks
    markTasksRead(result.completedTaskIds)
    for (const taskId of result.reopenedTaskIds) notifyAgain(taskId, at)
    return result
  }
  /** Registra um nível de desenvolvimento ou edita um registro (`editingId`). Recusado, nada muda. */
  function saveLevel(studentId: string, input: LevelInput, editingId?: string): LevelResult {
    refreshNow()
    const result = planLevel({ students: students.value, levels: developmentLevels.value }, studentId, input, nowSP(), editingId)
    if (result.ok) developmentLevels.value = result.levels
    return result
  }
  /** Notificações de tarefas concluídas por uma ação deixam de contar como não lidas. */
  function markTasksRead(taskIds: readonly string[]) {
    const done = new Set(taskIds)
    if (done.size) allNotifications.value = allNotifications.value.map((n) => (done.has(n.taskId) ? { ...n, read: true } : n))
  }

  /** Cancela uma aula. Recusado (já cancelada, dados faltando), nada muda. */
  function cancelLesson(id: string, input: CancellationInput): CancellationResult {
    refreshNow()
    const at = nowSP()
    const result = planCancellation({ lessons: allLessons.value, tasks: allTasks.value, students: students.value }, id, input, at)
    if (!result.ok) return result
    allLessons.value = result.lessons
    allTasks.value = result.tasks
    const task = result.createdTask
    if (task) allNotifications.value = [...allNotifications.value, { id: `n:${task.id}`, taskId: task.id, createdAt: at, read: false }]
    for (const taskId of result.reopenedTaskIds) notifyAgain(taskId, at)
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }

  /** Tarefa reaberta volta a avisar, reaproveitando a notificação dela (sem duplicar). */
  function notifyAgain(taskId: string, at: Date) {
    const known = allNotifications.value.some((n) => n.taskId === taskId)
    allNotifications.value = known
      ? allNotifications.value.map((n) => (n.taskId === taskId ? { ...n, createdAt: at, read: false } : n))
      : [...allNotifications.value, { id: `n:${taskId}`, taskId, createdAt: at, read: false }]
  }

  const changeState = () => ({ lessons: allLessons.value, tasks: allTasks.value, students: students.value })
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
    allLessons.value = result.lessons
    allTasks.value = result.tasks
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }

  /** Prévia sem efeitos de uma aula avulsa. */
  const previewOneOff = (input: OneOffInput): OneOffResult => {
    void now.value
    return planOneOffLesson(changeState(), input, nowSP())
  }
  /** Cria a aula avulsa, com a mesma validação da prévia. Recusado, nada muda. */
  function createOneOff(input: OneOffInput): OneOffResult {
    refreshNow()
    const result = planOneOffLesson(changeState(), input, nowSP())
    if (result.ok) allLessons.value = result.lessons
    return result
  }

  /** Grava de uma só vez a aula, a tarefa e a notificação de um cancelamento resolvido. */
  function commitResolution(result: { lessons: Lesson[]; tasks: Task[]; completedTaskIds: string[] }) {
    allLessons.value = result.lessons
    allTasks.value = result.tasks
    markTasksRead(result.completedTaskIds)
  }
  /** Prévia sem efeitos da reposição de uma aula cancelada. */
  const previewMakeup = (originalId: string, input: MakeupInput): MakeupResult => {
    void now.value
    return planMakeup(changeState(), originalId, input, nowSP())
  }
  /** Cria a reposição e conclui "Resolver cancelamento". Recusado (inclusive repetição), nada muda. */
  function scheduleMakeup(originalId: string, input: MakeupInput): MakeupResult {
    refreshNow()
    const result = planMakeup(changeState(), originalId, input, nowSP())
    if (result.ok) commitResolution(result)
    return result
  }
  /** Encerra o cancelamento sem reposição. */
  function markLessonLost(originalId: string): LostResult {
    refreshNow()
    const result = planLost(changeState(), originalId, nowSP())
    if (result.ok) commitResolution(result)
    return result
  }

  /** Por que a aula não pode ser removida da agenda (ou `null`). Reativo: serve à interface. */
  const lessonRemovalBlock = (id: string): RemovalBlock | null => removalBlock(allLessons.value, id)
  /**
   * Remove a ocorrência da agenda (remoção lógica, sem apagar). Recusado, nada muda. As tarefas pendentes dela são
   * canceladas e a recorrência não a recria, nem na data original nem na atual.
   */
  function removeLessonFromAgenda(id: string): RemovalResult {
    refreshNow()
    const result = planAgendaRemoval({ lessons: allLessons.value, tasks: allTasks.value }, id, nowSP())
    if (!result.ok) return result
    const before = allLessons.value
    allLessons.value = result.lessons
    syncPlans(before, 'agenda')
    allTasks.value = result.tasks
    extendHorizon() // o horário liberado pode permitir criar o que estava em conflito
    return result
  }
  /** Desfaz a remoção: a mesma ocorrência volta como estava. Conflito surgido depois: continua removida. */
  function restoreLessonToAgenda(id: string): RestoreResult {
    refreshNow()
    const result = planAgendaRestore(changeState(), id, nowSP())
    if (!result.ok) return result
    const before = allLessons.value
    allLessons.value = result.lessons
    syncPlans(before, 'agenda')
    allTasks.value = result.tasks
    extendHorizon()
    return result
  }

  /** Aulas que a janela não conseguiu criar por conflito de horário, uma a uma. */
  const horizonConflicts = shallowRef<Conflict[]>([])
  /** Completa a janela de 90 dias de todos os alunos. Idempotente: sem novidade, não altera as aulas. */
  function extendHorizon() {
    const result = planHorizon(students.value, allLessons.value, nowSP())
    if (result.lessons !== allLessons.value) {
      const before = allLessons.value
      allLessons.value = [...result.lessons]
      syncPlans(before, 'schedule') // só devolve: a janela nunca retira aulas
    }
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
      allLessons.value = data.lessons
      evaluations.value = []
      developmentLevels.value = []
      lessonPlans.value = []
      allTasks.value = data.tasks
      allNotifications.value = data.notifications
      extendHorizon()
      syncPreparation()
      status.value = 'ready'
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Erro desconhecido'
      status.value = 'error'
    }
  }

  /** Gera ou alinha as preparações de aula. Idempotente; não há execução em segundo plano. */
  function syncPreparation() {
    const at = nowSP()
    const result = syncPrepTasks({
      tasks: allTasks.value, lessons: lessons.value, plans: lessonPlans.value, leadDays: prepLeadDays.value, now: at,
      studentName: (id) => studentsById.value[id]?.name ?? 'aluno',
    })
    if (result.tasks !== allTasks.value) allTasks.value = result.tasks
    for (const id of result.openedIds) notifyAgain(id, at)
  }
  // Roda depois que a operação termina de gravar aulas e tarefas (fila do Vue), e na virada do dia.
  watch([allLessons, lessonPlans, prepLeadDays, () => dayKey(now.value)], () => { if (status.value === 'ready') syncPreparation() })
  function setPrepLeadDays(days: number): boolean {
    if (!isValidLeadDays(days)) return false
    prepLeadDays.value = days
    saveLeadDays(days)
    return true
  }

  /** Cria ou edita (`editingId`) uma tarefa manual. Recusado, nada muda. */
  function saveManualTask(draft: ManualDraft, editingId?: string): ManualResult {
    refreshNow()
    const result = planManualTask({ tasks: allTasks.value, students: students.value, lessons: allLessons.value }, draft, nowSP(), { id: editingId, newId: `manual:${crypto.randomUUID()}` })
    if (result.ok) allTasks.value = result.tasks
    return result
  }
  const reopenTask = (id: string) => { allTasks.value = reopenManual(allTasks.value, id) }
  /** Só tarefa manual pode ser excluída. */
  function deleteTask(id: string) {
    if (!allTasks.value.some((t) => t.id === id && t.type === 'manual')) return
    allTasks.value = allTasks.value.filter((t) => t.id !== id)
  }

  /** Simulação da Etapa 2, exceto "Resolver cancelamento". As demais regras reais chegam nas Etapas 4 e 5. */
  function complete(taskId: string) {
    const task = tasksById.value[taskId]
    if (task && !canCompleteManually(task)) return
    allTasks.value = completeTask(allTasks.value, taskId, nowSP())
    allNotifications.value = allNotifications.value.map((n) => (n.taskId === taskId ? { ...n, read: true } : n))
  }
  const markNotificationRead = (id: string) => { allNotifications.value = markRead(allNotifications.value, id) }
  const markAllNotificationsRead = () => { allNotifications.value = markAllRead(allNotifications.value) }

  return { prepLeadDays, setPrepLeadDays, syncPreparation, saveManualTask, reopenTask, deleteTask, status, error, teacherName, students, lessons, allLessons, allTasks, allNotifications, evaluations, lessonPlans, saveLessonPlan, developmentLevels, saveLevel, tasks, notifications, now, studentsById, tasksById, unread, summary, activeIndex, refreshNow, horizonConflicts, previewStudent, saveStudent, previewPause, previewResume, pauseStudent, resumeStudent, previewArchive, archiveStudent, previewRestoreStudent, restoreStudent, setLessonOutcome, saveEvaluation, cancelLesson, previewOneOff, createOneOff, previewMakeup, scheduleMakeup, markLessonLost, previewLessonChange, changeLesson, lessonRemovalBlock, removeLessonFromAgenda, restoreLessonToAgenda, extendHorizon, load, complete, markNotificationRead, markAllNotificationsRead }
})
