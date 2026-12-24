import { computed, ref } from 'vue'
import { availableOutcomes, hasEnded, isCorrection, type LessonOutcome } from '@/domain/lessonOutcome'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { statusInfo } from './labels'

/** Estado da interface do registro de resultado. A situação da aula continua só na store. */
export function useLessonOutcome(lesson: () => Lesson) {
  const data = useDataStore()
  const pending = ref<LessonOutcome | null>(null)
  const correcting = ref(false)
  const feedback = ref('')

  const options = computed(() => availableOutcomes(lesson(), data.now))
  const correction = computed(() => isCorrection(lesson()))
  const waiting = computed(() => lesson().status !== 'cancelled' && !hasEnded(lesson(), data.now))

  function save(outcome: LessonOutcome) {
    const saved = data.setLessonOutcome(lesson().id, outcome)
    pending.value = null
    correcting.value = false
    feedback.value = saved ? `Resultado salvo: ${statusInfo[outcome].label}.` : 'Não foi possível salvar. Confira a situação da aula.'
  }
  function choose(outcome: LessonOutcome) {
    if (!options.value.includes(outcome)) return
    feedback.value = ''
    if (correction.value) pending.value = outcome
    else save(outcome)
  }
  const confirm = () => { if (pending.value) save(pending.value) }
  const cancel = () => { pending.value = null; correcting.value = false }
  const startCorrection = () => { feedback.value = ''; correcting.value = true }

  return { pending, correcting, feedback, options, correction, waiting, choose, confirm, cancel, startCorrection }
}
