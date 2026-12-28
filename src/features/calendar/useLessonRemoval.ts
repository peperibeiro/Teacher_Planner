import { computed } from 'vue'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { removalBlockMessage, removeWithUndo } from './lessonRemoval'

/** Estado da seção "Remover da agenda" no detalhe da aula. A aula continua só na store. */
export function useLessonRemoval(lesson: () => Lesson) {
  const data = useDataStore()
  const block = computed(() => data.lessonRemovalBlock(lesson().id))
  const available = computed(() => block.value === null)
  /** Reposição ligada a um cancelamento pendente: a remoção genérica fica bloqueada e o motivo é dito. */
  const blockedByCancellation = computed(() => block.value === 'makeup_of_cancelled')
  const blockedMessage = computed(() => (block.value ? removalBlockMessage[block.value] : ''))
  const remove = () => { if (available.value) removeWithUndo(lesson().id) }
  return { available, blockedByCancellation, blockedMessage, remove }
}
