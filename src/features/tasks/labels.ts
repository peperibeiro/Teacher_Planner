import { CalendarX, ClipboardCheck, NotebookPen, UserX } from '@lucide/vue'
import type { Component } from 'vue'
import type { TaskTag } from '@/domain/tasks'
import type { TaskType } from '@/domain/types'

export const typeInfo: Record<TaskType, { label: string; icon: Component; futureRule: string }> = {
  prepare_plan: { label: 'Preparar plano', icon: NotebookPen, futureRule: 'Na versão final, concluir significa que o planejamento foi feito. O prazo é de três dias antes da aula.' },
  review_lesson: { label: 'Avaliar aula', icon: ClipboardCheck, futureRule: 'Na versão final, só poderá ser concluída depois de salvar o relatório da aula. O prazo é de 30 minutos após o fim.' },
  resolve_cancellation: { label: 'Resolver cancelamento', icon: CalendarX, futureRule: 'Na versão final, só poderá ser concluída depois de registrar uma reposição ou marcar a aula como perdida.' },
  absence_alert: { label: 'Verificar faltas', icon: UserX, futureRule: 'Na versão final, depende do registro e da comunicação exigida; o aplicativo não envia nada a plataformas externas.' },
}

export const tagInfo: Record<TaskTag, { label: string; tone: 'neutral' | 'mint' | 'sky' | 'rose' }> = {
  normal: { label: 'Pendente', tone: 'sky' },
  urgent: { label: 'Urgente', tone: 'rose' },
  done: { label: 'Concluída', tone: 'mint' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
}
