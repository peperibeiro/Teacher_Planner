import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notificationsOpen = ref(false)
  const moreOpen = ref(false)
  const openLessonId = ref<string | null>(null)
  const openTaskId = ref<string | null>(null)
  function closePanels() {
    notificationsOpen.value = false
    moreOpen.value = false
    openLessonId.value = null
    openTaskId.value = null
  }
  return { notificationsOpen, moreOpen, openLessonId, openTaskId, closePanels }
})
