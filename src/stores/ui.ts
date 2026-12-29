import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notificationsOpen = ref(false)
  const moreOpen = ref(false)
  const openLessonId = ref<string | null>(null)
  const openTaskId = ref<string | null>(null)
  const openPlanLessonId = ref<string | null>(null)
  /** O planejamento substitui o painel aberto, em vez de empilhar. */
  function openPlan(lessonId: string) {
    openLessonId.value = null
    openTaskId.value = null
    openPlanLessonId.value = lessonId
  }
  function closePanels() {
    notificationsOpen.value = false
    moreOpen.value = false
    openLessonId.value = null
    openTaskId.value = null
    openPlanLessonId.value = null
  }
  return { notificationsOpen, moreOpen, openLessonId, openTaskId, openPlanLessonId, openPlan, closePanels }
})
