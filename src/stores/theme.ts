import { defineStore } from 'pinia'
import { ref } from 'vue'
import { applyTheme, readTheme, saveTheme, type Theme } from '@/app/theme'

export const useThemeStore = defineStore('theme', () => {
  const theme = ref<Theme>(readTheme())
  applyTheme(theme.value)
  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    applyTheme(theme.value)
    saveTheme(theme.value)
  }
  return { theme, toggle }
})
