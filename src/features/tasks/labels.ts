import { CalendarX, ClipboardCheck, ListTodo, NotebookPen, UserX } from '@lucide/vue'
import type { Component } from 'vue'
import type { TaskTiming } from '@/domain/taskFilters'
import type { TaskTag } from '@/domain/tasks'
import type { TaskType } from '@/domain/types'

export const typeInfo: Record<TaskType, { label: string; icon: Component; futureRule: string }> = {
  prepare_plan: { label: 'Preparar plano', icon: NotebookPen, futureRule: 'Anexar o link no planejamento da aula conclui a tarefa. O prazo é o horário da aula.' },
  review_lesson: { label: 'Avaliar aula', icon: ClipboardCheck, futureRule: 'Conclui-se ao salvar a avaliação da aula. O prazo é de 30 minutos após o fim.' },
  resolve_cancellation: { label: 'Resolver cancelamento', icon: CalendarX, futureRule: 'Na versão final, só poderá ser concluída depois de registrar uma reposição ou marcar a aula como perdida.' },
  absence_alert: { label: 'Verificar faltas', icon: UserX, futureRule: 'Na versão final, depende do registro e da comunicação exigida; o aplicativo não envia nada a plataformas externas.' },
  manual: { label: 'Tarefa manual', icon: ListTodo, futureRule: '' },
}

export const tagInfo: Record<TaskTag, { label: string; tone: 'neutral' | 'mint' | 'sky' | 'rose' }> = {
  normal: { label: 'Pendente', tone: 'sky' },
  urgent: { label: 'Urgente', tone: 'rose' },
  done: { label: 'Concluída', tone: 'mint' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
}

export const timingInfo: Record<TaskTiming, { label: string; tone: 'sky' | 'rose' }> = {
  overdue: { label: 'Atrasada', tone: 'rose' },
  soon: { label: 'Próxima', tone: 'sky' },
}
