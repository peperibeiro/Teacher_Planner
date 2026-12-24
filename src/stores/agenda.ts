import { addDays } from 'date-fns'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { dayKey, filterByStudent, indexLessonsByDay, startOfDay } from '@/domain/calendar'
import { nowSP } from '@/domain/time'
import { useDataStore } from './data'

export type CalendarMode = 'month' | 'week' | 'day'

// Seleção de data, visão e filtro por aluno, compartilhados entre a Home e a página Calendário.
export const useAgendaStore = defineStore('agenda', () => {
  const data = useDataStore()
  const today = ref<Date>(startOfDay(nowSP()))
  const selected = ref<Date>(today.value)
  const studentFilter = ref<string | null>(null)
  const mode = ref<CalendarMode>('month')

  // Virada do dia: quem estava em "hoje" passa para o novo dia; outra data escolhida é mantida.
  watch(() => dayKey(data.now), () => {
    const wasToday = dayKey(selected.value) === dayKey(today.value)
    today.value = startOfDay(data.now)
    if (wasToday) selected.value = today.value
  }, { flush: 'sync' })

  const visibleLessons = computed(() => filterByStudent(data.lessons, studentFilter.value))
  // Índice por dia, reconstruído só quando as aulas ou o filtro mudam; compartilhado por Home e Calendário.
  const lessonsByDay = computed(() => indexLessonsByDay(visibleLessons.value))

  const select = (date: Date) => { selected.value = startOfDay(date) }
  const shiftDays = (days: number) => select(addDays(selected.value, days))
  const goToday = () => { today.value = startOfDay(nowSP()); selected.value = today.value }
  const setFilter = (id: string | null) => { studentFilter.value = id || null }

  return { today, selected, studentFilter, mode, visibleLessons, lessonsByDay, select, shiftDays, goToday, setFilter }
})
