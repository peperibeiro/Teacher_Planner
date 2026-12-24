// Pausa e reativação: regras de apresentação (data efetiva, impacto, mensagens). Funções puras.
// O cálculo do que muda no calendário continua em `studentPlan.ts` e `reconcile.ts`.
import { dayKey } from './calendar'
import { addDaysKey, formatKeyBr, isValidKey, type DateKey } from './dateKey'
import { HORIZON_DAYS, makeupOrigins } from './reconcile'
import { scheduledReturn, type StudentPlan } from './studentPlan'
import type { Lesson, Student } from './types'

export type StatusAction = 'pause' | 'resume'

/** Data efetiva da pausa ou do retorno: precisa ser válida e não pode estar no passado. */
export function validateEffectiveDate(value: string, today: DateKey, returnsOn?: DateKey): string | null {
  if (!value || !isValidKey(value)) return 'Informe uma data válida.'
  if (returnsOn && value < returnsOn) return `A nova pausa não pode começar antes do retorno programado. Escolha ${formatKeyBr(returnsOn)} ou uma data posterior.`
  if (value < today) return 'A data não pode ser anterior a hoje.'
  return null
}

/** Situação da pausa de um aluno pausado: ainda vai começar ou já está valendo. */
export type PauseTiming = 'none' | 'scheduled' | 'in_effect'
export function pauseTiming(student: Student, today: DateKey): PauseTiming {
  const open = student.pauses.find((p) => p.to === undefined)
  if (student.status !== 'paused' || !open) return 'none'
  return open.from > today ? 'scheduled' : 'in_effect'
}

export type PreserveReason = 'cancelled' | 'makeup' | 'report' | 'has_makeup' | 'altered' | 'other'
export interface PreservedLesson { lesson: Lesson; reason: PreserveReason }

/** Por que uma aula futura permanece no calendário apesar da mudança. */
export function preserveReason(l: Lesson, origins: ReadonlySet<string>): PreserveReason {
  if (l.status === 'cancelled') return 'cancelled'
  if (l.kind === 'makeup') return 'makeup'
  if (l.hasReport) return 'report'
  if (origins.has(l.id)) return 'has_makeup'
  if (l.origin) return 'altered'
  return 'other'
}

export interface StatusImpact {
  action: StatusAction
  /** Data em que a pausa começa ou o retorno acontece. */
  effective: DateKey
  /** A data ainda não chegou: a situação muda agora, mas as aulas só mudam nela. */
  future: boolean
  removed: Lesson[]
  created: Lesson[]
  preserved: PreservedLesson[]
  skippedByMakeup: Lesson[]
  /** Retorno de uma pausa anterior: já programado antes da nova pausa, ou mantido ao cancelá-la. */
  returnsOn?: DateKey
  /** Ao cancelar a nova pausa: início da anterior, se ela ainda não começou. */
  suspendedFrom?: DateKey
  /** Pausa: aulas futuras que continuam normalmente até a data efetiva. */
  untilEffective: number
  /** Reativar antes de a pausa começar apenas cancela a pausa programada. */
  cancelsScheduledPause: boolean
  /** Retorno depois da janela de 90 dias: as aulas serão geradas quando a data entrar na janela. */
  beyondWindow: boolean
}

/** Resume o que o plano de pausa ou reativação faz no calendário. `before` é o aluno antes da ação. */
export function describeStatusImpact(plan: StudentPlan, action: StatusAction, before: Student, lessons: readonly Lesson[], now: Date): StatusImpact {
  const today = dayKey(now)
  const effective = plan.effectiveFrom
  const origins = makeupOrigins(lessons)
  const cancelsScheduledPause = action === 'resume' && before.pauses.some((p) => p.to === undefined && p.from > today && p.from >= effective)
  const returnsOn = action === 'pause' || cancelsScheduledPause ? scheduledReturn(before, today) : undefined
  const keptFrom = cancelsScheduledPause ? before.pauses.flatMap((p) => (p.to !== undefined && p.to >= today ? [p.from] : [])).sort()[0] : undefined
  return {
    action, effective, future: effective > today,
    returnsOn,
    suspendedFrom: keptFrom && keptFrom > today ? keptFrom : undefined,
    removed: plan.toRemove, created: plan.toCreate, skippedByMakeup: plan.skippedByMakeup,
    preserved: plan.preserved.map((lesson) => ({ lesson, reason: preserveReason(lesson, origins) })),
    untilEffective: action === 'pause'
      ? lessons.filter((l) => l.studentId === before.id && l.status === 'scheduled' && l.start.getTime() > now.getTime() && dayKey(l.start) < effective).length
      : 0,
    cancelsScheduledPause,
    beyondWindow: action === 'resume' && plan.toCreate.length === 0 && plan.student.schedule.slots.length > 0 && effective > addDaysKey(today, HORIZON_DAYS),
  }
}

/** Aviso da prévia de um aluno pausado sobre quando os conflitos são verificados (B-03). */
export function pausedPreviewText(student: Student, today: DateKey): string {
  const open = student.pauses.find((p) => p.to === undefined)
  return open && open.from > today
    ? `Aluno com pausa programada para ${formatKeyBr(open.from)}: os conflitos das aulas anteriores a essa data já são verificados agora; os do período da pausa em diante, na reativação.`
    : 'Aluno pausado: a pausa continua e os conflitos serão verificados na reativação.'
}

/** Aviso de aula regular não criada porque já há reposição no mesmo instante (M-01). */
export const MAKEUP_SKIP_TEXT = 'A aula regular não foi criada porque já existe uma reposição neste horário.'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** O que acontece com as aulas até uma pausa futura começar. */
export function untilPauseText({ returnsOn, effective }: StatusImpact): string {
  if (!returnsOn) return 'as aulas continuam até lá.'
  return returnsOn === effective ? 'não haverá aulas a partir do retorno.' : `as aulas voltam em ${formatKeyBr(returnsOn)} e continuam até lá.`
}
/** O que continua valendo depois de cancelar uma pausa programada. */
export function afterCancelText({ returnsOn, suspendedFrom }: StatusImpact): string {
  if (!returnsOn) return 'As aulas continuam.'
  const when = suspendedFrom ? `param em ${formatKeyBr(suspendedFrom)} e voltam em ${formatKeyBr(returnsOn)}` : `voltam só em ${formatKeyBr(returnsOn)}`
  return `A pausa anterior permanece: as aulas ${when}.`
}
const sentence = (text: string) => text[0]!.toUpperCase() + text.slice(1)

/** Mensagem exibida na lista depois de confirmar. */
export function statusMessage(impact: StatusImpact, name: string): string {
  const date = formatKeyBr(impact.effective)
  if (impact.action === 'pause') {
    const head = impact.future ? `Pausa de ${name} programada para ${date}. ${sentence(untilPauseText(impact))}` : `Pausa de ${name} registrada a partir de ${date}.`
    const tail = [
      impact.removed.length ? `${count(impact.removed.length, 'aula futura removida', 'aulas futuras removidas')}` : 'Nenhuma aula removida',
      impact.preserved.length ? `${count(impact.preserved.length, 'preservada', 'preservadas')}` : '',
    ].filter(Boolean).join(', ')
    return `${head} ${tail}.`
  }
  if (impact.cancelsScheduledPause) return `A pausa programada de ${name} foi cancelada. ${afterCancelText(impact)}`
  const head = impact.future ? `Retorno de ${name} programado para ${date}.` : `Reativação de ${name} registrada.`
  return `${head} ${impact.created.length ? count(impact.created.length, 'aula gerada', 'aulas geradas') : 'Nenhuma aula nova por enquanto'}.`
}
