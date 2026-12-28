// Remover da agenda e desfazer, como funções simples das stores: o "Desfazer" do aviso não depende de nenhum
// componente estar montado (o painel de detalhes já terá fechado).
import { describeConflict } from '@/domain/conflicts'
import type { RemovalBlock } from '@/domain/agendaRemoval'
import { useDataStore } from '@/stores/data'
import { useToastStore } from '@/stores/toast'
import { useUiStore } from '@/stores/ui'

export const removalBlockMessage: Record<RemovalBlock, string> = {
  not_found: 'A aula não existe mais.',
  already_removed: 'Esta aula já foi removida da agenda.',
  not_scheduled: 'Só aulas agendadas e sem resultado podem ser removidas. Corrija o resultado pela ação própria.',
  has_report: 'Esta aula tem relatório e não pode ser removida da agenda.',
  makeup_of_cancelled: 'Esta reposição está ligada a uma aula cancelada e não é removida da agenda. Se ela não vai acontecer, cancele-a: a aula original volta a ficar pendente.',
}

/** Desfaz a remoção e avisa o resultado. Conflito surgido depois: a aula continua removida e o motivo é dito. */
export function undoRemoval(lessonId: string): boolean {
  const data = useDataStore()
  const toast = useToastStore()
  const result = data.restoreLessonToAgenda(lessonId)
  if (result.ok) { toast.show({ message: 'Aula restaurada na agenda.' }); return true }
  if (result.error === 'conflict') {
    const c = describeConflict(result.conflicts[0]!, (id) => data.studentsById[id]?.name ?? 'Aluno')
    toast.show({
      tone: 'error',
      message: `Não foi possível desfazer: ${c.date}, ${c.candidate.range}, conflita com ${c.other.name} (${c.other.range}). A aula continua removida da agenda.`,
    })
  } else if (result.error === 'archived') {
    toast.show({ tone: 'error', message: 'Não foi possível desfazer: o aluno está arquivado ou ainda não retornou nessa data. A aula continua removida da agenda.' })
  } else if (result.error === 'paused') {
    toast.show({ tone: 'error', message: 'Não foi possível desfazer: o aluno está em pausa nessa data. A aula continua removida da agenda.' })
  } else if (result.error === 'not_in_schedule') {
    toast.show({ tone: 'error', message: 'Não foi possível desfazer: a programação do aluno mudou e não tem mais esse horário. A aula continua removida da agenda.' })
  } else if (result.error === 'not_removed') toast.show({ message: 'Esta aula já está na agenda.' })
  else toast.show({ tone: 'error', message: 'A aula não existe mais.' })
  return false
}

/** Remove da agenda, fecha o painel de detalhes e oferece "Desfazer". Devolve se removeu. */
export function removeWithUndo(lessonId: string): boolean {
  const data = useDataStore()
  const result = data.removeLessonFromAgenda(lessonId)
  if (!result.ok) { useToastStore().show({ tone: 'error', message: removalBlockMessage[result.error] }); return false }
  useUiStore().openLessonId = null
  useToastStore().show({ message: 'Aula removida da agenda.', action: { label: 'Desfazer', run: () => { undoRemoval(lessonId) } } })
  return true
}
