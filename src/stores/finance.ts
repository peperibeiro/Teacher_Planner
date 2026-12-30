// Estado financeiro em memória (sem persistência até a Etapa 6). Acompanha as aulas da store principal.
import { isBillingOn, setBilling } from '@/domain/billing'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { dayKey } from '@/domain/calendar'
import {
  allocateCoverage, attentionReason, basisOf, closedKey, freeChargeId, makeupPrice, createComplement, hourlyOf, cancelCharge, createCharge, decideCharge, financeOverview, createPayment, defaultPolicy, editCharge, reviewItems, syncCharges,
  type BillingPolicy, type Charge, type ChargeReview, type ChargeValues, type Payment, type PaymentInput, type PolicyAction, type Result,
} from '@/domain/finance'
import { originIds, rootIds } from '@/domain/cancellation'
import { addDaysKey } from '@/domain/dateKey'
import { nowSP } from '@/domain/time'
import { useDataStore } from './data'

export const useFinanceStore = defineStore('finance', () => {
  const data = useDataStore()
  // Listas imutáveis, como na store principal: substituir inteiras.
  const charges = shallowRef<Charge[]>([])
  const payments = shallowRef<Payment[]>([])
  const decided = shallowRef<Record<string, PolicyAction>>({})
  const policy = ref<BillingPolicy>(defaultPolicy())
  let sequence = 0

  const today = computed(() => dayKey(data.now))
  const reviews = computed(() => reviewItems({ charges: charges.value, decided: decided.value }, data.allLessons, policy.value))

  function sync() {
    if (data.status !== 'ready') return
    const next = syncCharges({ charges: charges.value, decided: decided.value }, data.allLessons, data.students, policy.value, nowSP())
    if (next.charges !== charges.value) charges.value = [...next.charges]
    if (next.decided !== decided.value) decided.value = { ...next.decided }
  }
  watch([() => data.allLessons, () => data.status], sync, { immediate: true, flush: 'sync' })

  const replace = (charge: Charge) => { charges.value = charges.value.map((c) => (c.id === charge.id ? charge : c)) }

  function addCharge(values: ChargeValues, lessonId?: string): Result<Charge> {
    const lesson = lessonId ? data.allLessons.find((l) => l.id === lessonId) : undefined
    const result = createCharge(charges.value, values, lesson, data.allLessons, `charge:manual:${++sequence}`, nowSP())
    if (result.ok) charges.value = [...charges.value, result.value]
    return result
  }
  function updateCharge(id: string, values: ChargeValues): Result<Charge> {
    const charge = charges.value.find((c) => c.id === id)
    if (!charge) return { ok: false, error: 'Cobrança não encontrada.' }
    const result = editCharge(charge, values, payments.value, nowSP())
    if (result.ok) replace(result.value)
    return result
  }
  function voidCharge(id: string): Result<Charge> {
    const charge = charges.value.find((c) => c.id === id)
    if (!charge) return { ok: false, error: 'Cobrança não encontrada.' }
    const result = cancelCharge(charge, payments.value, nowSP())
    if (result.ok) replace(result.value)
    return result
  }
  function addPayment(input: PaymentInput): Result<Payment> {
    const result = createPayment(charges.value, payments.value, input, dayKey(nowSP()), `payment:${++sequence}`, nowSP())
    if (result.ok) payments.value = [...payments.value, result.value]
    return result
  }
  /** Estorno: o registro e a distribuição ficam; só deixam de contar. */
  function reversePayment(id: string): boolean {
    const payment = payments.value.find((p) => p.id === id)
    if (!payment || payment.reversedAt) return false
    payments.value = payments.value.map((p) => (p === payment ? { ...p, reversedAt: nowSP() } : p))
    return true
  }

  /** Decide uma ocorrência em revisão: lançar a cobrança ou não cobrar. */
  function resolveReview(event: string, charge: boolean): boolean {
    const item = reviews.value.find((r) => r.event === event)
    if (!item) return false
    // Diferença de reposição: apenas encerra a revisão; o valor, se houver, é um lançamento manual.
    if (charge && (item.excess || item.paidByComplement || item.ambiguous)) return false
    if (charge) {
      const origin = item.origin ?? item.lesson
      const makeup = item.lesson.kind === 'makeup'
      const amount = makeup ? makeupPrice(item.lesson, data.studentsById[item.lesson.studentId])
        : { priceCents: origin.priceCents || item.lesson.priceCents, hourly: origin.priceCents ? hourlyOf(origin) : undefined }
      if (!amount || amount.priceCents <= 0) return false
      const date = dayKey(item.lesson.start)
      const byId = new Map(data.allLessons.map((l) => [l.id, l]))
      charges.value = [...charges.value, {
        coverageAllocations: makeup ? allocateCoverage(item.lesson, byId, charges.value, amount.hourly?.minutes ?? item.lesson.durationMinutes) : undefined,
        id: freeChargeId(charges.value, origin.id), coversLessonIds: makeup ? originIds(item.lesson).flatMap((id) => rootIds(id, new Map(data.allLessons.map((l) => [l.id, l])))) : undefined, occurrenceKey: origin.id, lessonId: item.lesson.id, studentId: item.lesson.studentId, source: 'manual',
        description: `Cobrança revisada da aula de ${date.split('-').reverse().join('/')}`, amountCents: amount.priceCents, date, hourly: amount.hourly,
        due: addDaysKey(today.value > date ? today.value : date, policy.value.dueDays), createdAt: nowSP(), revisions: [], basis: basisOf(item.lesson, data.allLessons),
      }]
    }
    decided.value = {
      ...decided.value, [event]: charge ? 'charge' : 'none',
      ...(item.lesson.kind === 'makeup' && !item.excess ? { [closedKey(event)]: 'none' as const } : {}),
    }
    return true
  }

  /** Complemento do excedente de uma reposição em revisão. */
  function addComplement(event: string, amountCents: number, confirmed: boolean): Result<Charge> {
    const item = reviews.value.find((r) => r.event === event)
    if (!item) return { ok: false, error: 'Esta revisão não existe mais.' }
    const result = createComplement(charges.value, item, amountCents, confirmed, data.studentsById[item.lesson.studentId], data.allLessons, policy.value, nowSP())
    // Sem gravar decisão: a pendência some enquanto houver complemento ativo e volta se ele for cancelado.
    if (result.ok) charges.value = [...charges.value, result.value]
    return result
  }

  /** Manter ou cancelar uma cobrança cuja aula mudou. */
  function reviewCharge(id: string, decision: ChargeReview['decision']): Result<Charge> {
    const charge = charges.value.find((c) => c.id === id)
    if (!charge) return { ok: false, error: 'Cobrança não encontrada.' }
    const result = decideCharge(charge, decision, data.allLessons, payments.value, nowSP())
    if (result.ok) replace(result.value)
    return result
  }

  /** Números de um mês (`AAAA-MM`; padrão o atual), para todos os alunos ou um só. Reativo dentro de `computed`. */
  const overview = (month = today.value.slice(0, 7), studentId = '') => financeOverview(
    { students: data.students, lessons: data.allLessons, charges: charges.value, payments: payments.value, policy: policy.value }, data.now, month, studentId)

  /** Vale para as ocorrências decididas daqui em diante. */
  function savePolicy(next: BillingPolicy): boolean {
    const whole = (n: number) => Number.isInteger(n) && n >= 0 && n <= 720
    if (!whole(next.noticeHours) || !whole(next.dueDays)) return false
    sync()
    policy.value = { ...next, off: policy.value.off, actions: { ...next.actions } }
    return true
  }

  const enabled = computed(() => isBillingOn(policy.value.off))
  /** Cobranças habilitadas (geral). Não apaga nada; reativar não cobra o período desligado. */
  function setEnabled(on: boolean) {
    sync()
    policy.value = { ...policy.value, off: setBilling(policy.value.off, on, nowSP().getTime()) }
  }
  /** Aviso de aula alterada; não surge enquanto o geral ou o aluno estiver fora do controle. */
  const attentionOf = (c: Charge) =>
    enabled.value && isBillingOn(data.studentsById[c.studentId]?.billingOff) ? attentionReason(c, data.allLessons) : null

  return { enabled, setEnabled, attentionOf, addComplement, charges, payments, decided, policy, today, reviews, sync, addCharge, updateCharge, voidCharge, addPayment, reversePayment, resolveReview, reviewCharge, overview, savePolicy }
})
