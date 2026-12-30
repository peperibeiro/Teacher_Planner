// Regras do formulário de cadastro e edição: valores iniciais, data efetiva da mudança e envio para as regras
// de domínio existentes. Funções puras.
import { isBillingOn } from './billing'
import { isValidKey, type DateKey } from './dateKey'
import { centsToInput, parseMoneyToCents } from './money'
import { isHourly, pendingPrice } from './price'
import { DURATION_ERROR, isValidDuration, isValidTime, openSlots, slotKey } from './schedule'
import type { ScheduleApply } from './studentPlan'
import { validateStudentForm, type FormErrors, type SlotInput, type StudentFormInput } from './studentValidation'
import type { Student } from './types'

export interface StudentFormState extends StudentFormInput {
  /** `keep`: não informa data (hoje, se os horários mudaram; senão mantém o que já estava programado). */
  applyMode: 'keep' | 'from_date'
  applyDate: string
  /** Início da vigência do valor. `null` enquanto não foi mexido: vale o padrão (`defaultPriceDate`). */
  priceDate: string | null
}

export type StudentFormErrors = FormErrors & { applyDate?: string; priceDate?: string }

export function emptyForm(today: DateKey): StudentFormState {
  return {
    name: '', level: '', age: '', objective: '', notes: '', colorKey: '', price: '', priceModel: 'hourly', billing: true, meetUrl: '', driveUrl: '',
    absencePolicy: 'unset', startDate: today, endDate: '', slots: [], applyMode: 'keep', applyDate: '', priceDate: null,
  }
}

const toInput = ({ weekday, startTime, durationMinutes }: SlotInput): SlotInput => ({ weekday, startTime, durationMinutes })
const byWeek = (a: SlotInput, b: SlotInput) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime)

/** Carrega o cadastro. Os horários são os de `openSlots` (vigentes e pendentes); os encerrados ficam no histórico. */
export function formFromStudent(s: Student, today: DateKey): StudentFormState {
  return {
    ...emptyForm(today),
    name: s.name, level: s.level, age: s.age === undefined ? '' : String(s.age), objective: s.objective, notes: s.notes,
    colorKey: s.colorKey, price: centsToInput(s.priceCents), priceModel: s.priceModel ?? 'fixed', billing: isBillingOn(s.billingOff), meetUrl: s.meetUrl ?? '', driveUrl: s.driveUrl ?? '',
    absencePolicy: s.absencePolicy, startDate: s.schedule.startDate, endDate: s.schedule.endDate ?? '',
    slots: openSlots(s.schedule).map(toInput).sort(byWeek),
  }
}

/** Os horários do formulário diferem da programação final do aluno. */
export function slotsChanged(slots: readonly SlotInput[], student: Student): boolean {
  const signature = (list: readonly SlotInput[]) => list.map(slotKey).sort().join()
  return signature(slots) !== signature(openSlots(student.schedule))
}

/** Primeira data futura em que a programação cadastrada muda, se houver mudança pendente. */
export function pendingChangeDate(student: Student, today: DateKey): DateKey | undefined {
  return student.schedule.slots.flatMap((s) => (s.validFrom && s.validFrom > today ? [s.validFrom] : [])).sort()[0]
}

/** A data da mudança só é perguntada ao editar, quando os horários mudaram ou há mudança pendente a antecipar. */
export function asksApplyDate(form: StudentFormState, student: Student | undefined, today: DateKey): boolean {
  return !!student && (slotsChanged(form.slots, student) || pendingChangeDate(student, today) !== undefined)
}

export function applyOf(form: StudentFormState, student: Student | undefined, today: DateKey): ScheduleApply | undefined {
  return asksApplyDate(form, student, today) && form.applyMode === 'from_date' ? { mode: 'from_date', date: form.applyDate } : undefined
}

/** O valor digitado difere do último definido para o aluno. */
function priceTyped(form: StudentFormState, student: Student): boolean {
  const cents = parseMoneyToCents(form.price)
  return isHourly(form.priceModel) !== isHourly(student.priceModel) || (cents !== null && cents !== student.priceCents)
}

/** A vigência é perguntada ao editar, quando o valor mudou ou há mudança de valor programada. */
export function asksPriceDate(form: StudentFormState, student: Student | undefined, today: DateKey): boolean {
  return !!student && (priceTyped(form, student) || pendingPrice(student, today) !== undefined)
}

/** Hoje para um valor novo; sem valor novo, a data já programada (mantê-la não muda nada). */
export function defaultPriceDate(form: StudentFormState, student: Student | undefined, today: DateKey): DateKey {
  return student && !priceTyped(form, student) ? pendingPrice(student, today)?.from ?? today : today
}

export function priceFromOf(form: StudentFormState, student: Student | undefined, today: DateKey): DateKey | undefined {
  return asksPriceDate(form, student, today) ? form.priceDate ?? defaultPriceDate(form, student, today) : undefined
}

export function validateForm(form: StudentFormState, colorKeys: readonly string[], student: Student | undefined, today: DateKey) {
  const { errors, draft } = validateStudentForm(form, colorKeys, student ? openSlots(student.schedule) : [])
  const all: StudentFormErrors = { ...errors }
  if (asksApplyDate(form, student, today) && form.applyMode === 'from_date') {
    if (!isValidKey(form.applyDate)) all.applyDate = 'Informe a data em que a mudança passa a valer.'
    else if (form.applyDate < today) all.applyDate = 'Escolha hoje ou uma data futura.'
  }
  const priceFrom = priceFromOf(form, student, today)
  if (priceFrom !== undefined) {
    if (!isValidKey(priceFrom)) all.priceDate = 'Informe a data em que o valor passa a valer.'
    else if (priceFrom < today) all.priceDate = 'Escolha hoje ou uma data futura.'
  }
  return { errors: all, draft: all.applyDate || all.priceDate ? null : draft }
}

/**
 * Representação do que foi preenchido, para saber se há algo a perder ao sair. A ordem dos horários não conta,
 * nem a data da mudança quando ela não é perguntada ou não está sendo usada.
 */
export function formSnapshot(form: StudentFormState, student: Student | undefined, today: DateKey): string {
  const asks = asksApplyDate(form, student, today)
  return JSON.stringify({
    ...form,
    slots: form.slots.map(slotKey).sort(),
    applyMode: asks ? form.applyMode : 'keep',
    applyDate: asks && form.applyMode === 'from_date' ? form.applyDate : '',
    priceDate: priceFromOf(form, student, today) ?? '',
  })
}

/** Campo da linha de horário a que se refere o erro devolvido pela validação. */
export function slotErrorField(s: SlotInput, message?: string): 'weekday' | 'startTime' | 'durationMinutes' {
  if (!Number.isInteger(s.weekday) || s.weekday < 1 || s.weekday > 7) return 'weekday'
  if (!isValidTime(s.startTime)) return 'startTime'
  if (message !== undefined) return message === DURATION_ERROR ? 'durationMinutes' : 'startTime'
  return isValidDuration(s.durationMinutes) ? 'startTime' : 'durationMinutes'
}
