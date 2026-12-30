// Tabela de rotas, separada de `router.ts` para ser testada com histórico em memória.
import type { RouteRecordRaw } from 'vue-router'
import CalendarView from '@/views/CalendarView.vue'
import FinanceView from '@/views/FinanceView.vue'
import HomeView from '@/views/HomeView.vue'
import LessonsView from '@/views/LessonsView.vue'
import SettingsView from '@/views/SettingsView.vue'
import StudentsView from '@/views/StudentsView.vue'
import TasksView from '@/views/TasksView.vue'
import TimerView from '@/views/TimerView.vue'
import { navItems } from './navigation'

declare module 'vue-router' {
  interface RouteMeta {
    title: string
    /** `name` do item de menu que fica ativo nesta rota. */
    nav: string
  }
}

const views = {
  home: HomeView, calendar: CalendarView, lessons: LessonsView, students: StudentsView,
  tasks: TasksView, timer: TimerView, finance: FinanceView, settings: SettingsView,
} as const

const menuRoutes: RouteRecordRaw[] = navItems.map((n) => ({
  path: n.path, name: n.name, component: views[n.name as keyof typeof views], meta: { title: n.label, nav: n.name },
}))

// Subpáginas de alunos, carregadas sob demanda. `/alunos/novo` tem prioridade sobre `/alunos/:id`.
const studentRoutes: RouteRecordRaw[] = [
  { path: '/alunos/novo', name: 'student-create', component: () => import('@/views/StudentCreateView.vue'), meta: { title: 'Novo aluno', nav: 'students' } },
  { path: '/alunos/:id', name: 'student-detail', component: () => import('@/views/StudentDetailView.vue'), props: true, meta: { title: 'Perfil do aluno', nav: 'students' } },
  { path: '/alunos/:id/editar', name: 'student-edit', component: () => import('@/views/StudentEditView.vue'), props: true, meta: { title: 'Editar aluno', nav: 'students' } },
]

// Endereço que não existe: volta ao Início, em vez de uma tela em branco.
const fallbackRoute: RouteRecordRaw = { path: '/:pathMatch(.*)*', redirect: '/' }

export const routes: RouteRecordRaw[] = [...menuRoutes, ...studentRoutes, fallbackRoute]
