// Financeiro (5F). Regras puras, valores inteiros em centavos. Nada é apagado: cobranças são canceladas e
// pagamentos estornados. Cobrança (lançada), recebimento (pago) e previsão (aulas futuras) nunca se misturam.
import { billingExcludes, isBillingOn, type OffPeriod } from './billing'
import { originIds, rootIds } from './cancellation'
import { composition, hourlyAmount, isHourly, periodOn } from './price'
import { dayKey } from './calendar'
import { addDaysKey, isValidKey, type DateKey } from './dateKey'
import type { CancellationAuthor, Lesson, LessonResolution, Student } from './types'

export const SITUATIONS = ['completed', 'student_absence', 'cancel_early', 'cancel_late', 'teacher_absence', 'makeup', 'lost'] as const
export type Situation = (typeof SITUATIONS)[number]
export type PolicyAction = 'charge' | 'none' | 'review'
export interface BillingPolicy {
  /** Intervalos com as cobranças desabilitadas (geral). Ausente = sempre habilitadas. */
  off?: OffPeriod[]
  actions: Record<Situation, PolicyAction>; noticeHours: number; dueDays: number
}

export const situationLabel: Record<Situation, string> = {
  completed: 'Aula concluída', student_absence: 'Falta do aluno', cancel_early: 'Cancelamento pelo aluno com antecedência',
  cancel_late: 'Cancelamento pelo aluno fora do prazo', teacher_absence: 'Ausência da professora', makeup: 'Reposição',
  lost: 'Aula perdida',
}
export const actionLabel: Record<PolicyAction, string> = { charge: 'Cobrar integralmente', none: 'Não cobrar', review: 'Revisar manualmente' }

/** Padrões seguros: só a aula concluída cobra sozinha; o que é ambíguo vai para revisão. */
export const defaultPolicy = (): BillingPolicy => ({
  actions: { completed: 'charge', student_absence: 'review', cancel_early: 'review', cancel_late: 'review', teacher_absence: 'none', makeup: 'review', lost: 'review' },
  noticeHours: 24, dueDays: 7,
})

export interface ChargeValues { studentId: string; description: string; amountCents: number; date: DateKey; due: DateKey }
export interface Charge extends ChargeValues {
  id: string
  lessonId?: string
  /** Aula de origem: identificador estável que impede duas cobranças da mesma ocorrência (e da reposição dela). */
  occurrenceKey?: string
  source: 'manual' | 'auto'
  /** Composição do valor por hora no lançamento. */
  hourly?: { rateCents: number; minutes: number }
  /** Cobrança complementar de reposição: só o que excedeu as origens já cobradas. */
  complement?: { excessMinutes: number; billedMinutes: number; originLessonIds: string[]; originChargeIds: string[]; replacesChargeId?: string }
  /** Cobrança integral de reposição (sem crédito): aulas originais atendidas por ela. */
  coversLessonIds?: string[]
  /** Minutos efetivamente cobrados de cada origem, gravados no lançamento e nunca recalculados. */
  coverageAllocations?: CoverageAllocation[]
  createdAt: Date
  cancelledAt?: Date
  /** Valores anteriores a cada edição. */
  revisions: (ChargeValues & { replacedAt: Date })[]
  /** Como a aula de `lessonId` estava no lançamento; é com isto que o estado atual é comparado. */
  basis?: LessonBasis
  /** Decisões sobre alterações da aula, da mais antiga para a mais recente. Nada é removido. */
  reviews?: ChargeReview[]
}

export interface CoverageAllocation { originLessonId: string; coveredMinutes: number }

/**
 * Fotografia do que, na aula, afeta a cobrança. `null` = registrado como ausente; campo `undefined` = fotografia
 * anterior à 5F.2, que não o registrava (não é comparado, para não inventar o passado nem gerar falso aviso).
 */
export interface LessonBasis {
  status: Lesson['status']
  removed: boolean
  start: number
  durationMinutes: number
  priceCents: number
  kind?: Lesson['kind']
  resolution?: LessonResolution | null
  cancelledBy?: CancellationAuthor | null
  cancelledAt?: number | null
  cancelReason?: string | null
  /** Reposição: aula original. */
  makeupForId?: string | null
  /** Aula original: reposição ativa. */
  makeupId?: string | null
}
export interface ChargeReview {
  decision: 'keep' | 'cancel'
  decidedAt: Date
  reason: string
  /** Estado da aula que foi avaliado (`null`: a aula não existia mais). É a referência do próximo aviso. */
  seen: LessonBasis | null
}
export function basisOf(l: Lesson, lessons: readonly Lesson[]): Required<LessonBasis> {
  return {
    status: l.status, removed: !!l.agendaRemoval, start: l.start.getTime(), durationMinutes: l.durationMinutes, priceCents: l.priceCents,
    kind: l.kind, resolution: l.resolution ?? null,
    cancelledBy: l.cancellation?.by ?? null, cancelledAt: l.cancellation?.cancelledAt.getTime() ?? null, cancelReason: l.cancellation?.reason ?? null,
    makeupForId: originIds(l).join(',') || null,
    makeupId: lessons.find((m) => originIds(m).includes(l.id) && m.status !== 'cancelled' && !m.agendaRemoval)?.id ?? null,
  }
}

export const PAYMENT_METHODS = ['pix', 'cash', 'transfer', 'card', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const methodLabel: Record<PaymentMethod, string> = { pix: 'PIX', cash: 'Dinheiro', transfer: 'Transferência', card: 'Cartão', other: 'Outra' }
export interface Allocation { chargeId: string; cents: number }
export interface Payment {
  id: string
  studentId: string
  amountCents: number
  date: DateKey
  method: PaymentMethod
  note?: string
  allocations: Allocation[]
  createdAt: Date
  reversedAt?: Date
}

export const hourlyOf = (l: Lesson): Charge['hourly'] => (l.hourlyCents === undefined ? undefined : { rateCents: l.hourlyCents, minutes: l.durationMinutes })
/** Composição a exibir, ou `null` se o valor não veio do preço por hora (ou foi editado). */
export const compositionOf = (c: Charge): string | null =>
  c.hourly && hourlyAmount(c.hourly.rateCents, c.hourly.minutes) === c.amountCents ? composition(c.hourly.rateCents, c.hourly.minutes) : null

const excluded = (lesson: Lesson, student: Student | undefined, policy: BillingPolicy) =>
  billingExcludes(policy.off, lesson) || billingExcludes(student?.billingOff, lesson)

/** Reposição que dispensou cobrança por haver crédito. */
const creditKey = (event: string) => `${event}:credit`
/** Reposição encerrada pela professora (ou fora do controle financeiro). */
export const closedKey = (event: string) => `${event}:closed`
/** Decisão sobre o que a reposição durou além do que já foi cobrado na origem. */
const excessKey = (event: string) => `${event}:excess`

const complementKey = (makeupId: string) => `complement:${makeupId}`

/** Ocorrências com cobrança ativa e as que só têm cobrança cancelada. */
function occurrences(charges: readonly Charge[]) {
  const active = new Set(charges.flatMap((c) => (!c.cancelledAt && c.occurrenceKey ? [c.occurrenceKey] : [])))
  const voided = new Set(charges.flatMap((c) => (c.cancelledAt && c.occurrenceKey && !active.has(c.occurrenceKey) ? [c.occurrenceKey] : [])))
  return { active, voided }
}

/** Id livre: a cobrança cancelada permanece e a substituta ganha um sufixo. */
export function freeChargeId(charges: readonly Charge[], key: string): string {
  const ids = new Set(charges.map((c) => c.id))
  let id = autoChargeId(key)
  for (let n = 2; ids.has(id); n++) id = `${autoChargeId(key)}:${n}`
  return id
}

export interface LessonAmount { priceCents: number; hourly?: Charge['hourly'] }

/** Reposição sem crédito: preço vigente na data dela × duração real (ou o valor fixo). `null` = falta informação. */
export function makeupPrice(lesson: Lesson, student: Student | undefined, minutes = lesson.durationMinutes): LessonAmount | null {
  if (!student) return null
  const period = periodOn(student, dayKey(lesson.start))
  if (!validCents(period.priceCents)) return null
  if (!isHourly(period.model)) return { priceCents: period.priceCents }
  const priceCents = hourlyAmount(period.priceCents, minutes)
  return validCents(priceCents) ? { priceCents, hourly: { rateCents: period.priceCents, minutes } } : null
}

const validCents = (n: number) => Number.isSafeInteger(n) && n > 0

export function paidCents(chargeId: string, payments: readonly Payment[]): number {
  return payments.filter((p) => !p.reversedAt).flatMap((p) => p.allocations).filter((a) => a.chargeId === chargeId).reduce((sum, a) => sum + a.cents, 0)
}
export const balanceOf = (c: Charge, payments: readonly Payment[]): number => (c.cancelledAt ? 0 : c.amountCents - paidCents(c.id, payments))

export type ChargeStatus = 'pending' | 'partial' | 'paid' | 'cancelled'
export const statusLabel: Record<ChargeStatus, string> = { pending: 'Pendente', partial: 'Parcialmente paga', paid: 'Paga', cancelled: 'Cancelada' }
export function chargeStatus(c: Charge, payments: readonly Payment[]): ChargeStatus {
  if (c.cancelledAt) return 'cancelled'
  const paid = paidCents(c.id, payments)
  return paid >= c.amountCents ? 'paid' : paid > 0 ? 'partial' : 'pending'
}
/** Vencida é sempre calculada: saldo restante e vencimento anterior a hoje. */
export const isOverdue = (c: Charge, payments: readonly Payment[], today: DateKey): boolean => c.due < today && balanceOf(c, payments) > 0

// ---- Cobertura de reposições (fonte única: cobrança, revisão, previsão e formulário usam o mesmo resultado)

/** Minutos que a cobrança registrou ter cobrado; `undefined` em registro que não os guardou. */
const chargedMinutes = (c: Charge): number | undefined => c.hourly?.minutes ?? c.basis?.durationMinutes

const isMakeupCharge = (c: Charge, byId: ReadonlyMap<string, Lesson>): boolean =>
  c.coversLessonIds !== undefined || (!!c.lessonId && byId.get(c.lessonId)?.kind === 'makeup')

/** Origens citadas por uma cobrança. Citar não significa cobrir: os minutos vêm de `distributionOf`. */
const citedOrigins = (c: Charge, byId: ReadonlyMap<string, Lesson>): string[] =>
  [...new Set([...(c.coversLessonIds ?? []), ...(c.occurrenceKey ? [c.occurrenceKey] : [])].flatMap((id) => rootIds(id, byId)))]

/**
 * Minutos de cada origem pagos por esta cobrança; `null` = não dá para verificar (só revisão manual).
 * Sem distribuição gravada, só há certeza quando existe uma única origem possível.
 */
function distributionOf(c: Charge, byId: ReadonlyMap<string, Lesson>): CoverageAllocation[] | null {
  if (c.coverageAllocations) {
    let left = chargedMinutes(c) ?? Infinity
    return c.coverageAllocations.map(({ originLessonId, coveredMinutes }) => {
      const minutes = Math.max(0, Math.min(coveredMinutes, left))
      left -= minutes
      return { originLessonId, coveredMinutes: minutes }
    })
  }
  const ids = citedOrigins(c, byId)
  if (ids.length !== 1) return ids.length ? null : []
  // Cobrança da própria aula original cobre a aula; de reposição, só o que ela registrou ter cobrado.
  const minutes = chargedMinutes(c) ?? (isMakeupCharge(c, byId) ? undefined : byId.get(ids[0]!)?.durationMinutes)
  return minutes === undefined ? null : [{ originLessonId: ids[0]!, coveredMinutes: minutes }]
}

/** Cobrança ativa de reposição cuja distribuição entre as origens não pode ser verificada. */
export const allocationUnverified = (c: Charge, byId: ReadonlyMap<string, Lesson>): boolean =>
  !c.cancelledAt && !c.complement && distributionOf(c, byId) === null

interface Ledger {
  /** Por aula original: quanto cada cobrança ativa pagou, sem passar da duração da aula. */
  paid: Map<string, { chargeId: string; minutes: number }[]>
  /** Origens citadas por cobrança sem distribuição verificável. */
  unclear: Set<string>
}

/** Fonte única dos minutos pagos por origem. Complemento paga minutos a mais da reposição, nunca uma origem. */
function ledger(charges: readonly Charge[], byId: ReadonlyMap<string, Lesson>): Ledger {
  const paid: Ledger['paid'] = new Map()
  const unclear = new Set<string>()
  for (const charge of charges) {
    if (charge.cancelledAt || charge.complement) continue
    const parts = distributionOf(charge, byId)
    if (!parts) {
      for (const id of citedOrigins(charge, byId)) unclear.add(id)
      continue
    }
    for (const { originLessonId, coveredMinutes } of parts) {
      const list = paid.get(originLessonId) ?? []
      const room = (byId.get(originLessonId)?.durationMinutes ?? coveredMinutes) - list.reduce((sum, x) => sum + x.minutes, 0)
      const minutes = Math.min(coveredMinutes, room)
      if (minutes > 0) paid.set(originLessonId, [...list, { chargeId: charge.id, minutes }])
    }
  }
  return { paid, unclear }
}

/** Quanto de uma aula original já está pago por cobranças ativas. */
export function originCoverage(originId: string, byId: ReadonlyMap<string, Lesson>, charges: readonly Charge[]): { minutes: number; unclear: boolean } {
  const { paid, unclear } = ledger(charges, byId)
  return { minutes: (paid.get(originId) ?? []).reduce((sum, x) => sum + x.minutes, 0), unclear: unclear.has(originId) }
}

/** Distribui os minutos cobrados de uma reposição pelas origens, na ordem em que foram escolhidas. */
export function allocateCoverage(lesson: Lesson, byId: ReadonlyMap<string, Lesson>, charges: readonly Charge[], minutes: number): CoverageAllocation[] {
  let left = minutes
  return rootsOfLesson(lesson, byId).map((originLessonId) => {
    const room = (byId.get(originLessonId)?.durationMinutes ?? 0) - originCoverage(originLessonId, byId, charges).minutes
    const coveredMinutes = Math.max(0, Math.min(left, room))
    left -= coveredMinutes
    return { originLessonId, coveredMinutes }
  })
}

/** Outra reposição ativa e anterior (fora da cadeia desta) que já consome a mesma origem. */
function claimedElsewhere(lesson: Lesson, roots: readonly string[], byId: ReadonlyMap<string, Lesson>): Set<string> {
  const chain = new Set<string>([lesson.id])
  const climb = (l: Lesson) => originIds(l).forEach((id) => {
    const parent = byId.get(id)
    if (parent && !chain.has(id)) { chain.add(id); climb(parent) }
  })
  climb(lesson)
  const claimed = new Set<string>()
  for (const other of byId.values()) {
    if (other.kind !== 'makeup' || chain.has(other.id) || other.status === 'cancelled' || other.agendaRemoval) continue
    if (other.start.getTime() > lesson.start.getTime() || (other.start.getTime() === lesson.start.getTime() && other.id > lesson.id)) continue
    for (const id of originIds(other).flatMap((i) => rootIds(i, byId))) if (roots.includes(id)) claimed.add(id)
  }
  return claimed
}

export interface MakeupCoverage {
  /** Aulas originais (seguindo reposições usadas como origem), sem repetição. */
  origins: { lessonId: string; minutes: number }[]
  /** Origens com cobrança válida (pendente, parcial ou paga) que dão crédito a esta reposição. */
  billed: { lessonId: string; chargeId: string; minutes: number }[]
  billedMinutes: number
  /** Minutos pagos por complementos ativos desta reposição. */
  complementMinutes: number
  coveredMinutes: number
  remainingMinutes: number
  /** A própria reposição tem cobrança integral ativa. */
  own: boolean
  /** Parte de `coveredMinutes` paga pelas origens e pela cobrança da própria reposição. */
  fromOrigins: number
  fromOwn: number
  /** Parte de `coveredMinutes` paga por complementos. */
  fromComplement: number
  /**
   * Origem não identificada, já usada em outra reposição, sem distribuição verificável ou com complemento ativo de
   * reposição cancelada: só revisão manual, e nada novo é lançado.
   */
  ambiguous: boolean
}

export function makeupCoverage(lesson: Lesson, byId: ReadonlyMap<string, Lesson>, charges: readonly Charge[]): MakeupCoverage {
  const ids = [...new Set(originIds(lesson).flatMap((id) => rootIds(id, byId)))]
  const claimed = claimedElsewhere(lesson, ids, byId)
  const others = charges.filter((c) => c.lessonId !== lesson.id)
  const { paid, unclear } = ledger(others, byId)
  const origins = ids.flatMap((id) => {
    const root = byId.get(id)
    return root && root.kind !== 'makeup' ? [{ lessonId: id, minutes: root.durationMinutes }] : []
  })
  const billed = origins.flatMap(({ lessonId }) => (claimed.has(lessonId) ? [] : (paid.get(lessonId) ?? []).map((x) => ({ lessonId, ...x }))))
  const mine = charges.filter((c) => c.lessonId === lesson.id && !c.cancelledAt)
  const ownCharges = mine.filter((c) => !c.complement)
  const own = ownCharges.length > 0
  const billedMinutes = billed.reduce((sum, b) => sum + b.minutes, 0)
  const complementMinutes = mine.reduce((sum, c) => sum + (c.complement?.excessMinutes ?? 0), 0)
  const duration = lesson.durationMinutes
  const fromOwn = own ? Math.min(duration, ownCharges.reduce((sum, c) => sum + (chargedMinutes(c) ?? duration), 0)) : 0
  const fromOrigins = Math.min(duration - fromOwn, billedMinutes)
  const fromComplement = Math.min(duration - fromOwn - fromOrigins, complementMinutes)
  const coveredMinutes = fromOwn + fromOrigins + fromComplement
  // Complemento ativo de outra reposição (cancelada) das mesmas origens: a hora pode já ter sido paga.
  const stranded = !own && charges.some((c) => {
    if (c.cancelledAt || !c.complement || c.lessonId === lesson.id) return false
    const previous = c.lessonId ? byId.get(c.lessonId) : undefined
    return (!previous || previous.status === 'cancelled' || !!previous.agendaRemoval) && c.complement.originLessonIds.some((id) => ids.includes(id))
  })
  return {
    origins, billed, billedMinutes, complementMinutes, coveredMinutes, own, fromOrigins, fromOwn, fromComplement,
    remainingMinutes: duration - coveredMinutes,
    ambiguous: claimed.size > 0 || origins.length !== ids.length || stranded || ids.some((id) => unclear.has(id)),
  }
}

/** Origens da reposição que já têm cobrança válida, com a duração faturada de cada uma. */
export const billedOrigins = (lesson: Lesson, byId: ReadonlyMap<string, Lesson>, charges: readonly Charge[]) =>
  makeupCoverage(lesson, byId, charges).billed

/** Origens incluídas em complemento ativo: cobrar uma delas sozinha é ambíguo (a hora pode já ter sido paga). */
const complemented = (charges: readonly Charge[]) =>
  new Set(charges.flatMap((c) => (c.cancelledAt ? [] : c.complement?.originLessonIds ?? [])))

/**
 * Origem sem cobrança própria cuja hora já está paga por um complemento: cobrá-la contaria o mesmo minuto duas vezes.
 * Ela continua visível na revisão; para cobrar, o complemento precisa ser cancelado antes.
 */
export function paidByComplement(originId: string, byId: ReadonlyMap<string, Lesson>, charges: readonly Charge[]): boolean {
  return charges.some((c) => {
    if (c.cancelledAt || !c.complement?.originLessonIds.includes(originId)) return false
    const makeup = c.lessonId ? byId.get(c.lessonId) : undefined
    // Cobrar a aula inteira só é seguro se ela couber no que a reposição ainda tem sem pagamento.
    return !!makeup && makeup.status !== 'cancelled' && !makeup.agendaRemoval
      && makeupCoverage(makeup, byId, charges).remainingMinutes < (byId.get(originId)?.durationMinutes ?? 0)
  })
}

const rootsOfLesson = (lesson: Lesson, byId: ReadonlyMap<string, Lesson>) =>
  [...new Set(originIds(lesson).flatMap((id) => rootIds(id, byId)))]

// ---- Aulas → cobranças

/** Aula de origem (segue as reposições). `null` quando a origem não pode ser identificada. */
export function originOf(lesson: Lesson, byId: ReadonlyMap<string, Lesson>): Lesson | null {
  let current = lesson
  const seen = new Set<string>()
  while (current.kind === 'makeup') {
    const parent: Lesson | undefined = current.makeupForId ? byId.get(current.makeupForId) : undefined
    if (!parent || seen.has(parent.id)) return null
    seen.add(current.id)
    current = parent
  }
  return current
}

/** Situação financeira de uma aula, ou `null` se não há o que decidir (agendada ou removida da agenda). */
export function situationOf(lesson: Lesson, noticeHours: number): Situation | 'unknown' | null {
  if (lesson.agendaRemoval || lesson.status === 'scheduled') return null
  // Reposição cancelada não decide nada: vale o cancelamento da aula de origem.
  if (lesson.kind === 'makeup') return lesson.status === 'cancelled' ? null : lesson.status === 'completed' ? 'makeup' : 'unknown'
  if (lesson.status !== 'cancelled') return lesson.status
  const cancel = lesson.cancellation
  if (!cancel) return 'unknown'
  // Aula perdida tem política própria; a do cancelamento deixa de valer para o que ainda não foi decidido.
  if (lesson.resolution === 'lost') return 'lost'
  if (cancel.by === 'teacher') return 'teacher_absence'
  return lesson.start.getTime() - cancel.cancelledAt.getTime() >= noticeHours * 3_600_000 ? 'cancel_early' : 'cancel_late'
}

/** A preferência de falta cadastrada no aluno é uma regra definida e prevalece sobre a geral. */
function actionFor(situation: Situation | 'unknown', lesson: Lesson, student: Student | undefined, policy: BillingPolicy): PolicyAction {
  if (situation === 'unknown') return 'review'
  // Cancelada pela professora e marcada como perdida é ambígua: não cobra sozinha.
  if (situation === 'lost' && lesson.cancellation?.by === 'teacher' && policy.actions.lost === 'charge') return 'review'
  if (situation === 'student_absence' && student && student.absencePolicy !== 'unset') return student.absencePolicy === 'charge' ? 'charge' : 'none'
  return policy.actions[situation]
}

export interface BillingState {
  charges: readonly Charge[]
  /** Decisão já tomada para cada ocorrência (`aula:situação`). Mudar a política não revê o passado. */
  decided: Readonly<Record<string, PolicyAction>>
}

export const autoChargeId = (occurrenceKey: string) => `charge:${occurrenceKey}`
/** Chave da decisão: a aula perdida é um evento distinto do cancelamento que a originou. */
const eventOf = (l: Lesson): string => `${l.id}:${l.status === 'cancelled' && l.resolution === 'lost' ? 'lost' : l.status}`

function lessonCharge(
  charges: readonly Charge[], origin: Lesson, lesson: Lesson, lessons: readonly Lesson[], policy: BillingPolicy, now: Date, amount: LessonAmount,
): Charge {
  const date = dayKey(lesson.start)
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const makeup = lesson.kind === 'makeup'
  return {
    id: freeChargeId(charges, origin.id), occurrenceKey: origin.id, lessonId: lesson.id, studentId: lesson.studentId, source: 'auto',
    description: `${lesson.kind === 'makeup' ? 'Reposição' : 'Aula'} de ${date.split('-').reverse().join('/')}`,
    amountCents: amount.priceCents, hourly: amount.hourly, date, due: addDaysKey(date, policy.dueDays), createdAt: now, revisions: [],
    basis: basisOf(lesson, lessons), coversLessonIds: makeup ? rootsOfLesson(lesson, byId) : undefined,
    coverageAllocations: makeup ? allocateCoverage(lesson, byId, charges, amount.hourly?.minutes ?? lesson.durationMinutes) : undefined,
  }
}

/** Aplica a política às ocorrências ainda não decididas. Idempotente: sem novidade, devolve o mesmo estado. */
export function syncCharges(state: BillingState, lessons: readonly Lesson[], students: readonly Student[], policy: BillingPolicy, now: Date): BillingState {
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const studentById = new Map(students.map((s) => [s.id, s]))
  const { active, voided } = occurrences(state.charges)
  const { paid, unclear } = ledger(state.charges, byId)
  const keys = new Set([...active, ...paid.keys()])
  const shared = complemented(state.charges)
  const added: Charge[] = []
  const decided: Record<string, PolicyAction> = {}
  for (const lesson of lessons) {
    const situation = situationOf(lesson, policy.noticeHours)
    if (!situation) continue
    const event = eventOf(lesson)
    const off = excluded(lesson, studentById.get(lesson.studentId), policy)
    // Fora do controle: fica decidido sem cobrança, para que reativar não cobre o passado.
    if (off && situation === 'makeup' && !state.decided[closedKey(event)]) decided[closedKey(event)] = 'none'
    if (state.decided[event]) continue
    if (off) { decided[event] = 'none'; continue }
    const origin = originOf(lesson, byId)
    // Cancelamento já decidido (cobrar ou não) continua valendo quando a aula vira perdida.
    const earlier = situation === 'lost' ? state.decided[`${lesson.id}:cancelled`] : undefined
    const action = earlier && earlier !== 'review' ? 'none' : origin ? actionFor(situation, lesson, studentById.get(lesson.studentId), policy) : 'review'
    const student = studentById.get(lesson.studentId)
    let amount: LessonAmount | null = origin && { priceCents: origin.priceCents, hourly: hourlyOf(origin) }
    let decision = action
    if (situation === 'makeup' && origin) {
      // Com crédito válido nada é cobrado aqui; o excedente aparece na revisão.
      const cover = makeupCoverage(lesson, byId, [...state.charges, ...added])
      if (cover.billed.length && !cover.ambiguous) {
        decided[event] = 'none'
        decided[creditKey(event)] = 'none'
        continue
      }
      amount = makeupPrice(lesson, student)
      // Cobertura parcial por complemento ou vínculo ambíguo: nunca cobra sozinha.
      if (cover.ambiguous || cover.complementMinutes || (decision === 'charge' && !amount)) decision = 'review'
    } else if (decision === 'charge' && origin && (voided.has(origin.id) || shared.has(origin.id) || (unclear.has(origin.id) && !keys.has(origin.id)))) {
      // Cobrança anterior cancelada: uma nova só por decisão da professora.
      decision = 'review'
    }
    decided[event] = decision
    if (decision === 'charge' && origin && amount && amount.priceCents > 0 && !keys.has(origin.id)) {
      added.push(lessonCharge([...state.charges, ...added], origin, lesson, lessons, policy, now, amount))
      keys.add(origin.id)
    }
  }
  if (!Object.keys(decided).length) return state
  return { charges: added.length ? [...state.charges, ...added] : state.charges, decided: { ...state.decided, ...decided } }
}

export interface ReviewItem {
  lesson: Lesson; situation: Situation | 'unknown'; origin: Lesson | null; event: string
  /** A hora desta aula já foi paga num complemento: não oferece cobrança. */
  paidByComplement?: boolean
  /** Cobertura sem verificação: só permite registrar que não há cobrança. */
  ambiguous?: boolean
  /** Reposição mais longa que o já cobrado: só a professora decide sobre a diferença. */
  excess?: { minutes: number; billedMinutes: number; complementMinutes: number; billed: MakeupCoverage['billed'] }
}

/** Ocorrências que esperam decisão da professora. */
export function reviewItems(state: BillingState, lessons: readonly Lesson[], policy: BillingPolicy): ReviewItem[] {
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const { paid, unclear } = ledger(state.charges, byId)
  const keys = new Set([...occurrences(state.charges).active, ...paid.keys()])
  return lessons.flatMap((lesson): ReviewItem[] => {
    const event = eventOf(lesson)
    const situation = situationOf(lesson, policy.noticeHours)
    if (!situation) return []
    const origin = originOf(lesson, byId)
    if (situation === 'makeup' && origin) {
      if (state.decided[closedKey(event)]) return []
      const cover = makeupCoverage(lesson, byId, state.charges)
      if (cover.own) return []
      const { billed, billedMinutes, complementMinutes, remainingMinutes: minutes } = cover
      if (billed.length || complementMinutes || cover.ambiguous) {
        // A decisão vale para a cobertura avaliada: se ela mudar, a diferença volta à revisão.
        const key = `${excessKey(event)}:${billedMinutes}${complementMinutes ? `+${complementMinutes}` : ''}${cover.ambiguous ? ':ambiguous' : ''}`
        return minutes > 0 && !state.decided[key]
          ? [{ lesson, situation, origin, event: key, excess: { minutes, billedMinutes, complementMinutes, billed }, ...(cover.ambiguous ? { ambiguous: true } : {}) }] : []
      }
      // Sem crédito: pendência se a política pediu revisão ou se o crédito que dispensava a cobrança foi cancelado.
      const pending = state.decided[event] === 'review' || !!state.decided[creditKey(event)]
      return pending && !keys.has(origin.id) ? [{ lesson, situation, origin, event }] : []
    }
    if (state.decided[event] !== 'review') return []
    const id = (origin ?? lesson).id
    return keys.has(id) ? [] : [{
      lesson, situation, origin, event,
      ...(paidByComplement(id, byId, state.charges) ? { paidByComplement: true } : {}), ...(unclear.has(id) ? { ambiguous: true } : {}),
    }]
  }).sort((a, b) => b.lesson.start.getTime() - a.lesson.start.getTime())
}

const statusName: Record<Lesson['status'], string> = {
  scheduled: 'agendada', completed: 'concluída', cancelled: 'cancelada', student_absence: 'falta do aluno', teacher_absence: 'ausência da professora',
}
const authorName: Record<CancellationAuthor, string> = { student: 'aluno', teacher: 'professora' }
const resolutionName: Record<LessonResolution, string> = { pending: 'pendente', makeup_scheduled: 'reposição agendada', lost: 'aula perdida' }

/** O que mudou na aula entre as duas fotografias, ou `null`. Concluir uma aula cobrada antecipadamente não conta. */
function changeReason(before: LessonBasis | null, now: LessonBasis | null): string | null {
  if (!now) return before ? 'A aula não existe mais.' : null
  if (!before) return 'A aula voltou a existir.'
  // Só compara o que a fotografia anterior registrou.
  const changed = (key: keyof LessonBasis) => before[key] !== undefined && before[key] !== now[key]
  const reasons: string[] = []
  if (changed('removed')) reasons.push(now.removed ? 'A aula foi removida da agenda.' : 'A aula voltou para a agenda.')
  const statusChanged = changed('status') && !(before.status === 'scheduled' && now.status === 'completed')
  if (statusChanged) reasons.push(`A aula passou de ${statusName[before.status]} para ${statusName[now.status]}.`)
  if (changed('start')) reasons.push('A data ou o horário mudou.')
  if (changed('durationMinutes')) reasons.push('A duração mudou.')
  if (changed('priceCents')) reasons.push('O valor da aula mudou.')
  if (changed('kind')) reasons.push('O tipo da aula mudou.')
  // Quando o status muda, os dados do cancelamento mudam junto: o aviso do status já basta.
  if (!changed('status')) {
    if (changed('cancelledBy')) {
      const name = (by: LessonBasis['cancelledBy']) => (by ? authorName[by] : 'não informado')
      reasons.push(`O responsável pelo cancelamento mudou de ${name(before.cancelledBy)} para ${name(now.cancelledBy)}.`)
    }
    if (changed('cancelledAt')) reasons.push('A data do cancelamento mudou.')
    if (changed('cancelReason')) reasons.push('O motivo do cancelamento mudou.')
    if (changed('resolution')) {
      const name = (r: LessonBasis['resolution']) => (r ? resolutionName[r] : 'sem desfecho')
      reasons.push(`O desfecho mudou de ${name(before.resolution)} para ${name(now.resolution)}.`)
    }
  }
  if (changed('makeupForId') || changed('makeupId')) reasons.push('O vínculo de reposição mudou.')
  return reasons.join(' ') || null
}

/**
 * Motivo para revisar uma cobrança ligada a uma aula. A referência é a última fotografia analisada; sem revisão, a do
 * lançamento (`basis`, que nunca muda). Há no máximo um aviso pendente por cobrança, calculado na hora.
 */
export function attentionReason(charge: Charge, lessons: readonly Lesson[]): string | null {
  if (charge.cancelledAt || !charge.basis) return null
  const last = charge.reviews?.at(-1)
  const lesson = lessons.find((l) => l.id === charge.lessonId)
  return changeReason(last ? last.seen : charge.basis, lesson ? basisOf(lesson, lessons) : null)
}
export const needsAttention = (charge: Charge, lessons: readonly Lesson[]): boolean => attentionReason(charge, lessons) !== null

/** Manter ou cancelar, por decisão explícita. Valor, origem e pagamentos ficam como estão. */
export function decideCharge(
  charge: Charge, decision: ChargeReview['decision'], lessons: readonly Lesson[], payments: readonly Payment[], now: Date,
): Result<Charge> {
  const reason = attentionReason(charge, lessons)
  if (!reason) return fail('Não há alteração a revisar nesta cobrança.')
  let next = charge
  if (decision === 'cancel') {
    const cancelled = cancelCharge(charge, payments, now)
    if (!cancelled.ok) return cancelled
    next = cancelled.value
  }
  const lesson = lessons.find((l) => l.id === charge.lessonId)
  const review: ChargeReview = { decision, decidedAt: now, reason, seen: lesson ? basisOf(lesson, lessons) : null }
  return { ok: true, value: { ...next, reviews: [...(charge.reviews ?? []), review] } }
}

// ---- Previsão

export interface Forecast {
  cents: number; lessons: number; toReview: number
  /** Estimativa do que depende de decisão manual; não entra em `cents`. */
  reviewCents?: number
}

/** Aulas futuras agendadas do período, sem as que já têm cobrança. Não é dinheiro lançado nem recebido. */
export function forecast(
  lessons: readonly Lesson[], charges: readonly Charge[], policy: BillingPolicy, now: Date, month: string, studentId = '', students: readonly Student[] = [],
): Forecast {
  const off = new Set(students.filter((s) => !isBillingOn(s.billingOff)).map((s) => s.id))
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const { active, voided } = occurrences(charges)
  const { paid, unclear } = ledger(charges, byId)
  const keys = new Set([...active, ...paid.keys()])
  const shared = complemented(charges)
  const studentById = new Map(students.map((s) => [s.id, s]))
  const result: Forecast = { cents: 0, lessons: 0, toReview: 0 }
  const future = !isBillingOn(policy.off) ? [] : lessons.filter((l) => !off.has(l.studentId) && l.status === 'scheduled' && !l.agendaRemoval && l.start.getTime() > now.getTime()
    && dayKey(l.start).startsWith(month) && (!studentId || l.studentId === studentId))
  const toReview = (cents = 0) => {
    result.toReview++
    if (cents) result.reviewCents = (result.reviewCents ?? 0) + cents
  }
  const add = (cents: number) => {
    result.cents += cents
    result.lessons++
  }
  for (const lesson of future) {
    const origin = originOf(lesson, byId)
    if (lesson.kind === 'makeup' && origin) {
      const cover = makeupCoverage(lesson, byId, charges)
      // Já lançada: não é previsão.
      if (cover.own) continue
      const student = studentById.get(lesson.studentId)
      if (cover.billed.length || cover.complementMinutes || cover.ambiguous) {
        // O que falta cobrir é sempre decisão manual; no preço fixo não há valor a estimar.
        const price = cover.remainingMinutes > 0 ? makeupPrice(lesson, student, cover.remainingMinutes) : null
        if (cover.remainingMinutes > 0) toReview(price?.hourly ? price.priceCents : 0)
        continue
      }
      const action = policy.actions.makeup
      if (action === 'none') continue
      const price = makeupPrice(lesson, student)
      if (action === 'charge' && price) add(price.priceCents)
      else toReview(price?.priceCents)
      continue
    }
    if (origin && keys.has(origin.id)) continue
    const action = origin ? policy.actions.completed : 'review'
    if (action === 'none') continue
    if (action === 'review' || !origin || voided.has(origin.id) || shared.has(origin.id) || unclear.has(origin.id)) { toReview(origin?.priceCents); continue }
    if (origin.priceCents <= 0) continue
    keys.add(origin.id)
    add(origin.priceCents)
  }
  return result
}

/** Painel do mês (`AAAA-MM`). Saldos e contagens pelas cobranças com referência no mês; recebido pela data do pagamento. */
export function monthSummary(charges: readonly Charge[], payments: readonly Payment[], today: DateKey, month: string, studentId = '') {
  const mine = <T extends { studentId: string; date: DateKey }>(list: readonly T[]) =>
    list.filter((x) => x.date.startsWith(month) && (!studentId || x.studentId === studentId))
  const active = mine(charges).filter((c) => !c.cancelledAt)
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
  const open = active.filter((c) => balanceOf(c, payments) > 0)
  return {
    chargedCents: sum(active.map((c) => c.amountCents)),
    receivedCents: sum(mine(payments).filter((p) => !p.reversedAt).map((p) => p.amountCents)),
    pendingCents: sum(open.map((c) => balanceOf(c, payments))),
    overdueCents: sum(open.filter((c) => c.due < today).map((c) => balanceOf(c, payments))),
    paidCount: active.length - open.length,
    pendingCount: open.length,
  }
}

/**
 * Fonte única dos números mostrados na Home, no perfil e no Financeiro: o mês pedido (previsto, cobrado, recebido,
 * saldos) e a previsão de todas as aulas já geradas (até 90 dias à frente).
 */
export function financeOverview(
  data: { students?: readonly Student[]; lessons: readonly Lesson[]; charges: readonly Charge[]; payments: readonly Payment[]; policy: BillingPolicy },
  now: Date, month: string, studentId = '',
) {
  const { lessons, charges, payments, policy, students } = data
  return {
    ...monthSummary(charges, payments, dayKey(now), month, studentId),
    forecast: forecast(lessons, charges, policy, now, month, studentId, students),
    horizon: forecast(lessons, charges, policy, now, '', studentId, students),
  }
}

// ---- Cobranças e pagamentos

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })

export const AMBIGUOUS = 'A cobertura desta aula não pode ser verificada. Revise as cobranças anteriores antes de lançar.'

function chargeError(v: ChargeValues): string | null {
  if (!v.studentId) return 'Escolha o aluno.'
  if (!v.description.trim()) return 'Informe a descrição.'
  if (!validCents(v.amountCents)) return 'Informe um valor maior que zero.'
  if (!isValidKey(v.date)) return 'Informe a data de referência.'
  if (!isValidKey(v.due) || v.due < v.date) return 'O vencimento deve ser igual ou posterior à data de referência.'
  return null
}

export function createCharge(charges: readonly Charge[], values: ChargeValues, lesson: Lesson | undefined, lessons: readonly Lesson[], id: string, now: Date): Result<Charge> {
  const error = chargeError(values)
  if (error) return fail(error)
  let occurrenceKey: string | undefined
  if (lesson) {
    if (lesson.studentId !== values.studentId) return fail('A aula é de outro aluno.')
    const byId = new Map(lessons.map((l) => [l.id, l]))
    const cover = makeupCoverage(lesson, byId, charges)
    if (lesson.kind === 'makeup' && !cover.own && cover.ambiguous) return fail(AMBIGUOUS)
    if (cover.billed.length || cover.complementMinutes) {
      return fail('Esta reposição usa o crédito das aulas originais: a diferença é cobrada pelo complemento, na revisão.')
    }
    occurrenceKey = (originOf(lesson, byId) ?? lesson).id
    if (occurrences(charges).active.has(occurrenceKey)) return fail('Esta ocorrência já tem uma cobrança.')
    if (paidByComplement(occurrenceKey, byId, charges)) return fail('A hora desta aula já está paga por um complemento de reposição. Cancele o complemento antes de cobrar a aula.')
    const paid = originCoverage(occurrenceKey, byId, charges)
    if (paid.unclear) return fail(AMBIGUOUS)
    if (paid.minutes) return fail('Esta aula já está incluída, no todo ou em parte, na cobrança de uma reposição.')
  }
  const byLessonId = new Map(lessons.map((l) => [l.id, l]))
  const coverageAllocations = lesson?.kind === 'makeup' ? allocateCoverage(lesson, byLessonId, charges, lesson.durationMinutes) : undefined
  return { ok: true, value: { coverageAllocations, ...values, description: values.description.trim(), id, lessonId: lesson?.id, occurrenceKey, source: 'manual', coversLessonIds: lesson?.kind === 'makeup' ? rootsOfLesson(lesson, new Map(lessons.map((l) => [l.id, l]))) : undefined, createdAt: now, revisions: [], basis: lesson && basisOf(lesson, lessons) } }
}

/** Valor sugerido do excedente pelo preço por hora vigente na data da reposição; `null` = informar à mão. */
export function suggestComplement(item: ReviewItem, student: Student | undefined): { rateCents: number; cents: number } | null {
  if (!student || !item.excess) return null
  const period = periodOn(student, dayKey(item.lesson.start))
  return isHourly(period.model) && period.priceCents > 0
    ? { rateCents: period.priceCents, cents: hourlyAmount(period.priceCents, item.excess.minutes) } : null
}

/** Cobrança complementar, sempre por confirmação explícita, só do que continua sem cobertura. */
export function createComplement(
  charges: readonly Charge[], item: ReviewItem, amountCents: number, confirmed: boolean, student: Student | undefined,
  lessons: readonly Lesson[], policy: BillingPolicy, now: Date,
): Result<Charge> {
  if (!item.excess) return fail('Não há excedente a cobrar nesta aula.')
  if (!confirmed) return fail('Confirme a cobrança complementar.')
  const key = complementKey(item.lesson.id)
  const previous = charges.filter((c) => c.occurrenceKey === key)
  const byId = new Map(lessons.map((l) => [l.id, l]))
  const cover = makeupCoverage(item.lesson, byId, charges)
  if (cover.ambiguous) return fail(AMBIGUOUS)
  if (cover.complementMinutes && !cover.remainingMinutes) return fail('Esta reposição já tem um complemento.')
  if (cover.own || cover.remainingMinutes !== item.excess.minutes) return fail('A cobertura desta reposição mudou. Revise novamente.')
  const date = dayKey(item.lesson.start), today = dayKey(now)
  const values: ChargeValues = {
    studentId: item.lesson.studentId, description: `Complemento de reposição de ${date.split('-').reverse().join('/')}`,
    amountCents, date, due: addDaysKey(today > date ? today : date, policy.dueDays),
  }
  const error = chargeError(values)
  if (error) return fail(error)
  const suggestion = suggestComplement(item, student)
  return { ok: true, value: {
    ...values, id: freeChargeId(charges, key), occurrenceKey: key, lessonId: item.lesson.id, source: 'manual', createdAt: now, revisions: [],
    basis: basisOf(item.lesson, lessons),
    hourly: suggestion ? { rateCents: suggestion.rateCents, minutes: item.excess.minutes } : undefined,
    complement: {
      excessMinutes: item.excess.minutes, billedMinutes: item.excess.billedMinutes,
      originLessonIds: rootsOfLesson(item.lesson, byId), originChargeIds: [...new Set(item.excess.billed.map((b) => b.chargeId))],
      replacesChargeId: previous.filter((c) => c.cancelledAt).at(-1)?.id,
    },
  } }
}

export function editCharge(charge: Charge, values: ChargeValues, payments: readonly Payment[], now: Date): Result<Charge> {
  if (charge.cancelledAt) return fail('Cobrança cancelada não pode ser editada.')
  const next = { ...values, studentId: charge.studentId }
  const error = chargeError(next)
  if (error) return fail(error)
  if (next.amountCents < paidCents(charge.id, payments)) return fail('O valor não pode ser menor que o já pago.')
  const { studentId, description, amountCents, date, due } = charge
  return { ok: true, value: { ...charge, ...next, description: next.description.trim(), revisions: [...charge.revisions, { studentId, description, amountCents, date, due, replacedAt: now }] } }
}

export function cancelCharge(charge: Charge, payments: readonly Payment[], now: Date): Result<Charge> {
  if (charge.cancelledAt) return fail('A cobrança já está cancelada.')
  if (paidCents(charge.id, payments) > 0) return fail('Estorne os pagamentos antes de cancelar a cobrança.')
  return { ok: true, value: { ...charge, cancelledAt: now } }
}

export interface PaymentInput { studentId: string; amountCents: number; date: DateKey; method: string; note?: string; allocations: Allocation[] }

export function createPayment(charges: readonly Charge[], payments: readonly Payment[], input: PaymentInput, today: DateKey, id: string, now: Date): Result<Payment> {
  if (!input.studentId) return fail('Escolha o aluno.')
  if (!validCents(input.amountCents)) return fail('Informe um valor maior que zero.')
  if (!isValidKey(input.date) || input.date > today) return fail('Informe a data do pagamento, até hoje.')
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) return fail('Escolha a forma de pagamento.')
  const allocations = input.allocations.filter((a) => a.cents !== 0)
  if (!allocations.length) return fail('Informe quanto vai para cada cobrança.')
  if (new Set(allocations.map((a) => a.chargeId)).size !== allocations.length) return fail('Cobrança repetida na distribuição.')
  for (const a of allocations) {
    const charge = charges.find((c) => c.id === a.chargeId)
    if (!charge || charge.studentId !== input.studentId || charge.cancelledAt) return fail('Cobrança inválida para este aluno.')
    if (!validCents(a.cents) || a.cents > balanceOf(charge, payments)) return fail('Não é possível pagar mais que o saldo da cobrança.')
  }
  if (allocations.reduce((sum, a) => sum + a.cents, 0) !== input.amountCents) return fail('A soma distribuída deve ser igual ao valor pago.')
  return { ok: true, value: { id, studentId: input.studentId, amountCents: input.amountCents, date: input.date, method: input.method as PaymentMethod, note: input.note?.trim() || undefined, allocations, createdAt: now } }
}

/** Distribui o valor pelas cobranças em aberto, da que vence primeiro. A sobra não vira crédito. */
export function distribute(amountCents: number, charges: readonly Charge[], payments: readonly Payment[]): Allocation[] {
  let left = amountCents
  return [...charges].sort((a, b) => a.due.localeCompare(b.due)).flatMap((c) => {
    const cents = Math.min(left, balanceOf(c, payments))
    left -= cents
    return cents > 0 ? [{ chargeId: c.id, cents }] : []
  })
}
