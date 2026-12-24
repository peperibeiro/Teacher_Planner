// Estado do formulário de aluno: validação, prévia e salvamento pela store.
import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { dayKey } from '@/domain/calendar'
import {
  applyOf, asksApplyDate, asksPriceDate, defaultPriceDate, emptyForm, priceFromOf, formFromStudent, formSnapshot, pendingChangeDate, slotsChanged, validateForm,
  type StudentFormState,
} from '@/domain/studentForm'
import type { StudentPlan } from '@/domain/studentPlan'
import type { Student } from '@/domain/types'
import { studentColors } from '@/mocks/demo'
import { useDataStore } from '@/stores/data'

const colorKeys = studentColors.map((c) => c.key)

/** `student` é o aluno em edição no momento em que o formulário abre; sem ele, é um cadastro. */
export function useStudentForm(student?: Student) {
  const data = useDataStore()
  const today = computed(() => dayKey(data.now))
  const form = reactive<StudentFormState>(student ? formFromStudent(student, today.value) : emptyForm(today.value))
  const attempted = ref(false)
  const plan = shallowRef<StudentPlan | null>(null)
  const savedId = ref<string | null>(null)

  // Chave estável de cada linha de horário, para a lista não trocar campos de lugar ao remover.
  let nextKey = 0
  const slotKeys = ref(form.slots.map(() => nextKey++))
  function addSlot() {
    slotKeys.value.push(nextKey++)
    form.slots.push({ weekday: 0, startTime: '', durationMinutes: 60 })
  }
  function removeSlot(index: number) {
    slotKeys.value.splice(index, 1)
    form.slots.splice(index, 1)
  }

  const check = () => validateForm(form, colorKeys, student, today.value)
  const errors = computed(() => (attempted.value ? check().errors : {}))
  const asksDate = computed(() => asksApplyDate(form, student, today.value))
  const pendingDate = computed(() => (student ? pendingChangeDate(student, today.value) : undefined))
  const changedSlots = computed(() => !!student && slotsChanged(form.slots, student))

  const asksPrice = computed(() => asksPriceDate(form, student, today.value))
  const priceDate = computed({
    get: () => form.priceDate ?? defaultPriceDate(form, student, today.value),
    set: (value: string) => { form.priceDate = value },
  })

  // Referência do que já está guardado: o carregado ao abrir e, depois, o que foi salvo.
  const snapshot = () => formSnapshot(form, student, today.value)
  const baseline = ref(snapshot())
  /** A prévia foi descartada porque o dia virou com o formulário aberto. */
  const dayChanged = ref(false)
  const isDirty = computed(() => snapshot() !== baseline.value)

  // Qualquer alteração invalida a prévia: só se salva o que foi mostrado.
  watch(form, () => { plan.value = null }, { deep: true, flush: 'sync' })
  watch(today, () => {
    dayChanged.value = plan.value !== null
    plan.value = null
  }, { flush: 'sync' })

  const options = () => ({ id: student?.id, apply: applyOf(form, student, today.value), priceFrom: priceFromOf(form, student, today.value) })

  /** Calcula a prévia sem alterar a store. Devolve `false` se houver campos inválidos. */
  function preview(): boolean {
    data.refreshNow()
    attempted.value = true
    dayChanged.value = false
    const { draft } = check()
    plan.value = draft ? data.previewStudent(draft, options()) : null
    return !!draft
  }

  /** Salva o que está na prévia, uma única vez. Devolve o id salvo, ou `null` se nada foi gravado. */
  function save(): string | null {
    data.refreshNow() // se o dia virou, a prévia é descartada antes de gravar
    if (savedId.value || !plan.value?.ok) return null
    const { draft } = check()
    if (!draft) return null
    const result = data.saveStudent(draft, options())
    if (!result.ok) {
      plan.value = result
      return null
    }
    savedId.value = result.student.id
    baseline.value = snapshot()
    return savedId.value
  }

  return { form, isDirty, errors, plan, savedId, slotKeys, addSlot, removeSlot, preview, save, today, asksDate, pendingDate, changedSlots, asksPrice, priceDate, dayChanged }
}
