import type { PriceModel } from './types'
import { isValidKey } from './dateKey'
import { isValidDriveUrl, isValidMeetUrl } from './links'
import { parseMoneyToCents } from './money'
import { DURATION_ERROR, isValidTime, refusedDurations } from './schedule'
import type { AbsencePolicy, ScheduleSlot } from './types'

export type SlotInput = Pick<ScheduleSlot, 'weekday' | 'startTime' | 'durationMinutes'>

/** Valores exatamente como estão nos campos do formulário. */
export interface StudentFormInput {
  priceModel?: PriceModel
  billing?: boolean
  name: string; level: string; age: string; objective: string; notes: string; colorKey: string
  price: string; meetUrl: string; driveUrl: string; absencePolicy: AbsencePolicy
  startDate: string; endDate: string; slots: SlotInput[]
}

export interface StudentDraft {
  name: string; level: string; age?: number; objective: string; notes: string; colorKey: string
  priceCents: number; priceModel?: PriceModel; billing?: boolean; meetUrl?: string; driveUrl?: string; absencePolicy: AbsencePolicy
  startDate: string; endDate?: string; slots: SlotInput[]
}

export type FormErrors = Partial<Record<'name' | 'level' | 'age' | 'price' | 'meetUrl' | 'driveUrl' | 'startDate' | 'endDate' | 'colorKey', string>> & { slots?: Record<number, string> }

export function validateStudentForm(f: StudentFormInput, colorKeys: readonly string[], keptSlots: readonly SlotInput[] = []): { errors: FormErrors; draft: StudentDraft | null } {
  const errors: FormErrors = {}
  const name = f.name.trim(), level = f.level.trim()
  if (name.length < 2) errors.name = 'Informe o nome do aluno.'
  if (!level) errors.level = 'Informe o nível de inglês.'
  let age: number | undefined
  if (f.age.trim() !== '') {
    age = Number(f.age)
    if (!Number.isInteger(age) || age < 1 || age > 120) errors.age = 'Use um número inteiro entre 1 e 120 ou deixe em branco.'
  }
  const priceCents = parseMoneyToCents(f.price)
  if (f.price.trim() === '') errors.price = f.priceModel === 'hourly' ? 'Informe o valor por hora.' : 'Informe o valor recebido por aula.'
  else if (priceCents === null) errors.price = 'Use um valor em reais, como 80 ou 80,50.'
  if (!colorKeys.includes(f.colorKey)) errors.colorKey = 'Escolha uma cor de identificação.'
  const meetUrl = f.meetUrl.trim(), driveUrl = f.driveUrl.trim()
  if (meetUrl && !isValidMeetUrl(meetUrl)) errors.meetUrl = 'Use um link https do Google Meet (meet.google.com).'
  if (driveUrl && !isValidDriveUrl(driveUrl)) errors.driveUrl = 'Use um link https do Google Drive ou de um documento Google.'
  if (!isValidKey(f.startDate)) errors.startDate = 'Informe a data inicial.'
  if (f.endDate && !isValidKey(f.endDate)) errors.endDate = 'Data final inválida.'
  else if (f.endDate && isValidKey(f.startDate) && f.endDate < f.startDate) errors.endDate = 'A data final deve ser igual ou posterior à inicial.'
  const rows: Record<number, string> = {}
  const seen = new Set<string>()
  const refused = refusedDurations(f.slots, keptSlots)
  f.slots.forEach((s, i) => {
    if (!Number.isInteger(s.weekday) || s.weekday < 1 || s.weekday > 7) rows[i] = 'Escolha o dia da semana.'
    else if (!isValidTime(s.startTime)) rows[i] = 'Informe a hora de início.'
    else if (refused.has(i)) rows[i] = DURATION_ERROR
    else {
      const k = `${s.weekday}|${s.startTime}`
      if (seen.has(k)) rows[i] = 'Horário repetido.'
      seen.add(k)
    }
  })
  if (Object.keys(rows).length) errors.slots = rows
  if (Object.keys(errors).length) return { errors, draft: null }
  return {
    errors,
    draft: {
      name, level, age, objective: f.objective.trim(), notes: f.notes.trim(), colorKey: f.colorKey, priceCents: priceCents!, priceModel: f.priceModel, billing: f.billing,
      meetUrl: meetUrl || undefined, driveUrl: driveUrl || undefined, absencePolicy: f.absencePolicy,
      startDate: f.startDate, endDate: f.endDate || undefined, slots: f.slots.map((s) => ({ weekday: s.weekday, startTime: s.startTime, durationMinutes: s.durationMinutes })),
    },
  }
}
