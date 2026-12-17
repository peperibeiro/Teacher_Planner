import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import CalendarView from '@/views/CalendarView.vue'
import StudentsView from '@/views/StudentsView.vue'
import TasksView from '@/views/TasksView.vue'
import FinanceView from '@/views/FinanceView.vue'
import SettingsView from '@/views/SettingsView.vue'
import { navItems } from './navigation'

const views = {
  home: HomeView, calendar: CalendarView, students: StudentsView,
  tasks: TasksView, finance: FinanceView, settings: SettingsView,
} as const

export const router = createRouter({
  history: createWebHistory(),
  routes: navItems.map((n) => ({
    path: n.path, name: n.name, component: views[n.name as keyof typeof views], meta: { title: n.label },
  })),
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  document.title = `${String(to.meta.title ?? 'Início')} · Caderno de Aulas`
})
