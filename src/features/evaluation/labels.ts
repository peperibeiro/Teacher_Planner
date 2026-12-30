import type { RequiredField } from '@/domain/evaluation'
import type { ContentCoverage, LessonEvaluation, Rating } from '@/domain/types'

export const ratingLabel: Record<Rating, string> = { good: 'Bom', average: 'Mediano', insufficient: 'Insuficiente' }
export const contentLabel: Record<ContentCoverage, string> = { complete: 'Completo', incomplete: 'Incompleto' }
export const evolvedLabel = (evolved: boolean): string => (evolved ? 'Sim' : 'Não')

export const fieldLabel: Record<RequiredField, string> = {
  participation: 'Participação', comprehension: 'Compreensão', reading: 'Leitura', writing: 'Escrita',
  pronunciation: 'Pronúncia', engagement: 'Engajamento', content: 'Conteúdo ministrado', evolved: 'Evolução durante a aula',
}

export const textFields = [
  ['evolutionNotes', 'Descrição da evolução'], ['notes', 'Observações'], ['suggestions', 'Sugestões para a próxima aula'],
] as const satisfies readonly (readonly [keyof LessonEvaluation, string])[]
