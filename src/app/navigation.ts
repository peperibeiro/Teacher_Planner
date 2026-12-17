import { CalendarDays, Home, ListChecks, Settings, Users, Wallet } from 'lucide-vue-next'
import type { Component } from 'vue'

export interface NavItem { name: string; path: string; label: string; icon: Component; primary: boolean }

export const navItems: NavItem[] = [
  { name: 'home', path: '/', label: 'Início', icon: Home, primary: true },
  { name: 'calendar', path: '/calendario', label: 'Calendário', icon: CalendarDays, primary: true },
  { name: 'students', path: '/alunos', label: 'Alunos', icon: Users, primary: true },
  { name: 'tasks', path: '/tarefas', label: 'Tarefas', icon: ListChecks, primary: true },
  { name: 'finance', path: '/financeiro', label: 'Financeiro', icon: Wallet, primary: false },
  { name: 'settings', path: '/configuracoes', label: 'Configurações', icon: Settings, primary: false },
]
