import { BookOpen, CalendarDays, Home, ListChecks, Settings, Timer, Users, Wallet } from '@lucide/vue'
import type { Component } from 'vue'

export interface NavItem { name: string; path: string; label: string; icon: Component; primary: boolean }

export const navItems: NavItem[] = [
  { name: 'home', path: '/', label: 'Início', icon: Home, primary: true },
  { name: 'calendar', path: '/calendario', label: 'Calendário', icon: CalendarDays, primary: true },
  { name: 'lessons', path: '/aulas', label: 'Aulas', icon: BookOpen, primary: true },
  { name: 'students', path: '/alunos', label: 'Alunos', icon: Users, primary: true },
  { name: 'tasks', path: '/tarefas', label: 'Tarefas', icon: ListChecks, primary: true },
  { name: 'timer', path: '/temporizador', label: 'Temporizador', icon: Timer, primary: false },
  { name: 'finance', path: '/financeiro', label: 'Financeiro', icon: Wallet, primary: false },
  { name: 'settings', path: '/configuracoes', label: 'Configurações', icon: Settings, primary: false },
]

/** `aria-current` do item de menu: "page" na própria página, "true" numa subpágina da área, ausente nas demais. */
export function navCurrent(route: { name?: unknown; meta: { nav?: string } }, item: string): 'page' | 'true' | undefined {
  if (route.meta.nav !== item) return undefined
  return route.name === item ? 'page' : 'true'
}
