import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './app/router'
import { closePanelsOnNavigation } from './app/panels'
import { useUiStore } from './stores/ui'
import './styles/base.css'

const pinia = createPinia()
closePanelsOnNavigation(router, useUiStore(pinia).closePanels)
createApp(App).use(pinia).use(router).mount('#app')
