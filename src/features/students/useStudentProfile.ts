// Dados do perfil, sem DOM. Deriva tudo da store: nada é copiado nem recalculado fora do domínio.
import { computed } from 'vue'
import { dayKey } from '@/domain/calendar'
import { safeLink } from '@/domain/links'
import { pauseNotes, weeklyPlan } from '@/domain/studentList'
import { lessonStats, studentFinance } from '@/domain/studentStats'
import { pauseTiming } from '@/domain/studentStatus'
import type { Student } from '@/domain/types'
import { useDataStore } from '@/stores/data'

export function useStudentProfile(getStudent: () => Student) {
  const data = useDataStore()
  const student = computed(getStudent)
  const today = computed(() => dayKey(data.now))
  const lessons = computed(() => data.lessons.filter((l) => l.studentId === student.value.id))
  const paused = computed(() => student.value.status === 'paused')
  /** Pausa já valendo: os horários cadastrados estão suspensos. */
  const suspended = computed(() => pauseTiming(student.value, today.value) === 'in_effect')
  const notices = computed(() => pauseNotes(student.value, today.value))
  const schedule = computed(() => {
    const plan = weeklyPlan(student.value, today.value)
    // Os avisos de pausa e retorno aparecem no cabeçalho.
    return { total: plan.total, lines: plan.lines, notes: plan.notes.filter((n) => !notices.value.includes(n)) }
  })
  const stats = computed(() => lessonStats(lessons.value))
  const finance = computed(() => studentFinance(student.value, lessons.value, data.now))
  const meet = computed(() => safeLink(student.value.meetUrl))
  const drive = computed(() => safeLink(student.value.driveUrl))
  return { student, lessons, today, paused, suspended, notices, schedule, stats, finance, meet, drive }
}
