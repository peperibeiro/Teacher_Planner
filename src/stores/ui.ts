import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const notificationsOpen = ref(false)
  const moreOpen = ref(false)
  return { notificationsOpen, moreOpen }
})
