import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notificationsOpen = ref(false)
  const moreOpen = ref(false)
  const openLessonId = ref<string | null>(null)
  const openTaskId = ref<string | null>(null)
  const openPlanLessonId = ref<string | null>(null)
  /** Formulário de tarefa manual: `{}` cria, `{ id }` edita. */
  const taskForm = ref<{ id?: string } | null>(null)
  function openTaskForm(id?: string) {
    openTaskId.value = null
    taskForm.value = { id }
  }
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
    taskForm.value = null
  }
  return { notificationsOpen, moreOpen, openLessonId, openTaskId, openPlanLessonId, taskForm, openTaskForm, openPlan, closePanels }
})
