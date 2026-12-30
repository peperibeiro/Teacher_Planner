// Janela de aulas futuras e conflitos entre programações. Funções puras.
import { dayKey, indexLessonsByDay } from './calendar'
import { detectConflicts, splitByConflict, type Conflict } from './conflicts'
import { addDaysKey, type DateKey } from './dateKey'
import { blockedPeriods } from './pauses'
import { lessonPrice } from './price'
import { applyPlan, HORIZON_DAYS, planReconcile } from './reconcile'
import { generateOccurrences } from './schedule'
import type { Lesson, Student } from './types'

/** Completa a janela de todos os alunos: cria o que não conflita e devolve, uma a uma, as que ficaram de fora. */
export function planHorizon(students: readonly Student[], lessons: readonly Lesson[], now: Date): { lessons: readonly Lesson[]; conflicts: Conflict[] } {
  let next = lessons
  const conflicts: Conflict[] = []
  for (const student of students) {
    if (student.archive) continue
    const plan = planReconcile({ student, lessons: next, now })
    if (plan.toCreate.length === 0 && plan.toRemove.length === 0) continue
    const active = indexLessonsByDay(next.filter((l) => l.status !== 'cancelled' && !l.agendaRemoval))
    const split = splitByConflict(plan.toCreate, active, new Set(plan.toRemove.map((l) => l.id)))
    conflicts.push(...split.conflicts)
    if (split.free.length || plan.toRemove.length) next = applyPlan(next, { toCreate: split.free, toRemove: plan.toRemove })
  }
  return { lessons: next, conflicts }
}

/** Datas em que uma programação muda de comportamento. Entre duas delas, toda semana é igual. */
function turningPoints(student: Student): DateKey[] {
  const { schedule } = student
  return [
    schedule.startDate,
    ...(schedule.endDate ? [addDaysKey(schedule.endDate, 1)] : []),
    ...schedule.slots.flatMap((s) => [...(s.validFrom ? [s.validFrom] : []), ...(s.validUntil ? [addDaysKey(s.validUntil, 1)] : [])]),
    ...blockedPeriods(student).flatMap((p) => [p.from, ...(p.to ? [addDaysKey(p.to, 1)] : [])]),
  ]
}

/**
 * Sobreposições entre programações DEPOIS da janela de aulas geradas. Basta olhar uma semana a partir de cada
 * ponto de mudança: não é preciso gerar anos de aulas. Devolve a primeira ocorrência de cada par de horários.
 */
export function farConflicts(student: Student, students: readonly Student[], now: Date): Conflict[] {
  const first = addDaysKey(dayKey(now), HORIZON_DAYS + 1)
  const found = new Map<string, Conflict>()
  // O próprio aluno também entra: dois horários dele podem se sobrepor só depois da janela.
  for (const other of [student, ...students.filter((s) => s.id !== student.id)]) {
    const self = other === student
    const starts = [first, ...turningPoints(student), ...turningPoints(other)].filter((d) => d >= first).sort()
    for (const start of new Set(starts)) {
      // Começa na véspera para alcançar a aula que atravessa a meia-noite na mudança.
      const week = (s: Student): Lesson[] => generateOccurrences(s.id, s.schedule, { from: addDaysKey(start, -1), to: addDaysKey(start, 7) }, blockedPeriods(s))
        .map((l) => ({ ...l, ...lessonPrice(s, dayKey(l.start), l.durationMinutes) }))
      for (const c of detectConflicts(week(student), indexLessonsByDay(self ? [] : week(other)))) {
        if (c.sameStudent !== self || dayKey(c.candidate.start) < first) continue
        const key = `${c.candidate.ruleId}|${other.id}|${c.other.ruleId}`
        if (!found.has(key)) found.set(key, c)
      }
    }
  }
  return [...found.values()].sort((a, b) => a.candidate.start.getTime() - b.candidate.start.getTime())
}
