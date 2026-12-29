import type { OffPeriod } from './billing'
// Tipos de domínio puros (sem Vue nem Supabase). Espelham docs/DATA_MODEL.md.
export type LessonKind = 'normal' | 'makeup'
export type LessonStatus = 'scheduled' | 'completed' | 'cancelled' | 'student_absence' | 'teacher_absence'

export type StudentStatus = 'active' | 'paused'
/** Preferência de cobrança de falta: apenas um cadastro, sem efeito financeiro nesta etapa. */
export type AbsencePolicy = 'unset' | 'charge' | 'no_charge'

/** Um horário semanal. Datas são chaves AAAA-MM-DD do calendário de São Paulo. */
export interface ScheduleSlot {
  id: string
  /** ISO: 1 = segunda … 7 = domingo. */
  weekday: number
  /** Hora local de São Paulo, "HH:mm". */
  startTime: string
  /** Múltiplo de 30, mínimo 30. */
  durationMinutes: number
  /** Vigência do horário. Ao alterar a agenda, o horário antigo é encerrado (validUntil) e o novo começa (validFrom). */
  validFrom?: string
  validUntil?: string
}

export interface Schedule {
  startDate: string
  endDate?: string
  slots: ScheduleSlot[]
}

export interface PauseInterval { from: string; to?: string }

/** Valor por aula em vigor a partir de `from` (até a entrada seguinte). */
export type PriceModel = 'hourly' | 'fixed'
export interface PriceChange { at: Date; from: { priceCents: number; hourlyCents?: number }; to: { priceCents: number; hourlyCents?: number } }
/** `model` ausente = valor fixo por aula (cadastros anteriores à 5F.3). */
export interface PricePeriod { from: string; priceCents: number; model?: PriceModel }

/** Aluno arquivado (Etapa 4D). `Student.status` não muda enquanto arquivado. */
export interface StudentArchive {
  archivedAt: Date
  previousStatus: StudentStatus
}

export interface Student {
  id: string
  name: string
  level: string
  age?: number
  objective: string
  notes: string
  /** Chave da cor de identificação do aluno (ver tokens `--student-*` em tokens.css). */
  colorKey: string
  /**
   * Valor por aula em centavos (inteiro): o último definido, que pode ainda não ter começado a valer.
   * Para saber o valor de uma data use `priceOn`; para cálculos sobre aulas use `Lesson.priceCents`.
   */
  priceCents: number
  /** Modelo do último valor definido. Ausente = fixo por aula. */
  priceModel?: PriceModel
  /** Intervalos fora do controle financeiro; um intervalo aberto = não participa. */
  billingOff?: OffPeriod[]
  /** Vigências do valor, em ordem. Ausente enquanto o valor nunca mudou. */
  priceHistory?: PricePeriod[]
  status: StudentStatus
  schedule: Schedule
  /** Períodos de pausa; nenhuma aula é gerada dentro deles. */
  pauses: PauseInterval[]
  /** Presente enquanto o aluno está arquivado. */
  archive?: StudentArchive
  /** Períodos em que esteve arquivado: como nas pausas, nada é gerado neles. O aberto é o arquivamento atual. */
  archivedPeriods?: PauseInterval[]
  absencePolicy: AbsencePolicy
  /** Link individual do Google Meet (https). Cadastrado por aluno, nunca global. */
  meetUrl?: string
  /** Link individual da pasta do Google Drive (https). */
  driveUrl?: string
}

export type CancellationAuthor = 'student' | 'teacher'

/** Desfecho de uma aula cancelada (enum `resolution` de docs/DATA_MODEL.md). Não é o estado da tarefa. */
export type LessonResolution = 'pending' | 'makeup_scheduled' | 'lost'

/** Registro do cancelamento de uma aula. */
export interface Cancellation {
  reason: string
  by: CancellationAuthor
  cancelledAt: Date
  previousStatus: Exclude<LessonStatus, 'cancelled'>
}

/**
 * Remoção lógica da agenda (Tarefa 4A.4). A aula continua armazenada, intacta (mesmo id, `origin`, preço, vínculos),
 * mas não é operacional: não aparece nas visões, não bloqueia horários e não conta em resumos. Não é cancelamento
 * nem falta, e `Lesson.status` não muda. Desfazer apaga este registro.
 */
export interface AgendaRemoval {
  removedAt: Date
  /** Estado antes da remoção (hoje sempre `scheduled`, único elegível). */
  previousStatus: LessonStatus
  /** Tarefas pendentes que a remoção cancelou; só elas voltam a `pending` ao desfazer. */
  taskIds: string[]
  /** Retirada pelo arquivamento do aluno: só estas voltam ao restaurá-lo. Ausente nas remoções manuais. */
  byArchive?: true
}

export interface Lesson {
  id: string
  studentId: string
  start: Date
  /** Duração em minutos. Não há duração fixa; o horário final é calculado a partir dela. */
  durationMinutes: number
  kind: LessonKind
  status: LessonStatus
  /** Valor congelado desta aula, em centavos. Reposição é sempre 0: a cobrança é da aula original. */
  priceCents: number
  /** Valor por hora usado em `priceCents`. Ausente = valor fixo por aula. */
  hourlyCents?: number
  /** Horário recorrente (ScheduleSlot.id) que originou a aula; ausente em aulas avulsas e reposições. */
  ruleId?: string
  /**
   * Presente quando data, horário ou duração foram alterados só nesta ocorrência (exceção individual).
   * Guarda o que a programação gerou, gravado na primeira alteração e nunca mais mudado.
   */
  origin?: { start: Date; durationMinutes: number }
  /** Só em aula avulsa reagendada (não tem `origin`): o primeiro início, gravado uma vez. */
  movedFrom?: Date
  /** Já tem relatório (Etapa 5): a aula fica protegida contra alterações da agenda. */
  hasReport?: boolean
  /** Reposição: id da aula original cancelada. */
  makeupForId?: string
  /** Reposição com várias origens (5F.4); `makeupForId` é a primeira. Leia sempre com `originIds`. */
  makeupForIds?: string[]
  /** Alterações explícitas do preço só desta aula, da mais antiga para a mais recente. */
  priceChanges?: PriceChange[]
  /** Preenchido ao cancelar pelo aplicativo. */
  cancellation?: Cancellation
  /** Só em aula original cancelada: nasce `pending`; a reposição ou a perda mudam o valor. Reposição cancelada não tem. */
  resolution?: LessonResolution
  /** Presente enquanto a aula está removida da agenda. */
  agendaRemoval?: AgendaRemoval
}

export type Rating = 'good' | 'average' | 'insufficient'
export type ContentCoverage = 'complete' | 'incomplete'

/** Avaliação pedagógica de uma aula ministrada (5A). No máximo uma por ocorrência, ligada por `lessonId`. */
export interface LessonEvaluation {
  id: string
  lessonId: string
  studentId: string
  participation: Rating
  comprehension: Rating
  reading: Rating
  writing: Rating
  pronunciation: Rating
  engagement: Rating
  content: ContentCoverage
  evolved: boolean
  evolutionNotes?: string
  notes?: string
  suggestions?: string
  createdAt: Date
  updatedAt: Date
}

/** Habilidades com nível de desenvolvimento (5B). Não são os critérios da avaliação por aula. */
export type Skill = 'speaking' | 'comprehension' | 'reading' | 'writing'
export type DevelopmentLevel = 'basic' | 'intermediate' | 'advanced'

/** Valores que um registro tinha antes de ser editado. */
export interface LevelRevision {
  level: DevelopmentLevel
  /** AAAA-MM-DD, calendário de São Paulo. */
  date: string
  note?: string
  replacedAt: Date
}

/** Nível registrado pela professora para uma habilidade, numa data. Nunca é calculado nem apagado. */
export interface LevelRecord {
  id: string
  studentId: string
  skill: Skill
  level: DevelopmentLevel
  date: string
  note?: string
  createdAt: Date
  updatedAt: Date
  revisions: LevelRevision[]
}

export type TaskType = 'prepare_plan' | 'review_lesson' | 'resolve_cancellation' | 'absence_alert' | 'manual'
/** Estado da tarefa. Urgência NÃO é estado: é calculada a partir do prazo (domain/tasks.ts). */
export type TaskStatus = 'pending' | 'done' | 'cancelled'

export interface Task {
  id: string
  type: TaskType
  /** Ausente só em tarefa manual sem aluno. */
  studentId?: string
  lessonId?: string
  title: string
  description: string
  createdAt: Date
  dueAt: Date
  status: TaskStatus
  completedAt?: Date
  /** Só em tarefa manual (`domain/manualTasks.ts`). `dueAt` é o fim do dia do prazo, ou da data se não houver prazo. */
  category?: string
  date?: string
  deadline?: string
}

/** Notificação ligada a uma tarefa; título e resumo vêm da própria tarefa. */
export interface AppNotification {
  id: string
  taskId: string
  createdAt: Date
  read: boolean
}

/**
 * Planejamento de uma ocorrência (5C). No máximo um por `lessonId`. Não guarda situação: ela vem do link
 * (`isPlanComplete`) e a coluna do quadro vem da aula (`domain/lessonPlan.ts`).
 */
export interface LessonPlan {
  id: string
  lessonId: string
  studentId: string
  objective: string
  content: string
  activities: string
  materials: string
  notes: string
  /** https. Sem ele o planejamento é um rascunho. */
  link?: string
  createdAt: Date
  updatedAt: Date
  /** Versões anteriores, da mais antiga para a mais nova. Nunca apagadas. */
  revisions: PlanRevision[]
  /** Presente enquanto a aula está fora da agenda. A aula pode ter sido apagada, então os dados dela ficam aqui. */
  retired?: PlanRetirement
}

/** Conteúdo completo de uma versão substituída. `savedAt` é quando essa versão foi salva. */
export interface PlanRevision {
  objective: string
  content: string
  activities: string
  materials: string
  notes: string
  link?: string
  savedAt: Date
}

/** Motivo da retirada: pausa, mudança no cadastro/programação, arquivamento ou remoção manual da agenda. */
export type RetireReason = 'pause' | 'schedule' | 'archive' | 'agenda'

export interface PlanRetirement {
  at: Date
  reason: RetireReason
  kind: LessonKind
  start: Date
  /** Início antes de um reagendamento; igual a `start` se a aula nunca mudou. */
  originalStart: Date
  durationMinutes: number
}
