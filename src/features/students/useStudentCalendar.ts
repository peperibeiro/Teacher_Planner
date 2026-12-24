// Estado do calendário do perfil, sem DOM. É local à tela: não lê nem altera a agenda compartilhada.
import { computed, ref, watch } from 'vue'
import { dayKey, indexLessonsByDay, lessonsForDay, startOfDay } from '@/domain/calendar'
import type { Lesson } from '@/domain/types'
import type { CalendarMode } from '@/stores/agenda'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'

/** `getLessons` devolve só as aulas do aluno do perfil (inclusive canceladas e reposições). */
export function useStudentCalendar(getLessons: () => readonly Lesson[]) {
  const data = useDataStore()
  const ui = useUiStore()
  const mode = ref<CalendarMode>('month')
  const selected = ref<Date>(startOfDay(data.now))
  watch(() => dayKey(data.now), (_, previous) => { if (dayKey(selected.value) === previous) selected.value = startOfDay(data.now) })
  const lessonsByDay = computed(() => indexLessonsByDay(getLessons()))
  const dayLessons = computed(() => lessonsForDay(lessonsByDay.value, selected.value))
  const select = (date: Date) => { selected.value = startOfDay(date) }
  /** Abre o painel de detalhes que já existe no `AppShell`. */
  const open = (lessonId: string) => { ui.openLessonId = lessonId }
  return { mode, selected, lessonsByDay, dayLessons, select, open }
}
