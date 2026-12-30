<script setup lang="ts">
// Formulário compartilhado por cadastro e edição. Sem `student`, cadastra.
// O pai usa `:key` com o id: os campos são carregados uma vez, ao abrir.
import { parseMoneyToCents } from '@/domain/money'
import { composition } from '@/domain/price'
import { Plus, Trash2 } from '@lucide/vue'
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import ColorPicker from '@/components/ColorPicker.vue'
import { colorUsage } from '@/components/colorUsage'
import { DURATIONS, isValidDuration, openSlots, WEEKDAYS } from '@/domain/schedule'
import { slotErrorField } from '@/domain/studentForm'
import type { SlotInput } from '@/domain/studentValidation'
import type { Student } from '@/domain/types'
import { studentColors } from '@/mocks/demo'
import { useDataStore } from '@/stores/data'
import { absenceLabels } from './labels'
import LeaveDialog from './LeaveDialog.vue'
import StudentPreview from './StudentPreview.vue'
import { useLeaveProtection } from './useLeaveProtection'
import { useStudentForm } from './useStudentForm'

const props = defineProps<{ student?: Student }>()
const data = useDataStore()
const router = useRouter()
const route = useRoute()
const {
  form, isDirty, errors, plan, savedId, slotKeys, addSlot, removeSlot, preview, save, today, asksDate, pendingDate, changedSlots, asksPrice, priceDate, dayChanged,
} = useStudentForm(props.student)
const leave = useLeaveProtection(() => isDirty.value)

const id = useId()
const root = ref<HTMLFormElement>()
const previewTitle = ref<HTMLHeadingElement>()
const usedBy = computed(() => colorUsage(data.students, props.student?.id))

const weekdayOptions = WEEKDAYS.map((name, i) => ({ value: String(i + 1), label: name[0]!.toUpperCase() + name.slice(1) }))
// Durações históricas do próprio aluno continuam disponíveis para não obrigar a troca ao editar outros campos.
const historic = props.student ? openSlots(props.student.schedule).map((s) => s.durationMinutes).filter((m) => !isValidDuration(m)) : []
const durationOptions = [...DURATIONS, ...new Set(historic)].map((m) => ({ value: String(m), label: isValidDuration(m) ? `${m} min` : `${m} min (atual)` }))
const policyOptions = Object.entries(absenceLabels).map(([value, label]) => ({ value, label }))

const slotError = (i: number, field: keyof SlotInput) => {
  const message = errors.value.slots?.[i]
  return message && slotErrorField(form.slots[i]!, message) === field ? message : undefined
}
const brDate = (key: string) => key.split('-').reverse().join('/')

// Vindo de "Cadastrar link" no detalhe da aula: o foco vai para o campo pedido.
onMounted(() => {
  const field = { meet: 'meetUrl', drive: 'driveUrl' }[String(route.query.campo)]
  if (field) requestAnimationFrame(() => root.value?.querySelector<HTMLInputElement>(`[data-field="${field}"] input`)?.focus())
})

async function showPreview() {
  const valid = preview()
  await nextTick()
  if (valid) return previewTitle.value?.focus()
  const invalid = root.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
  const target = invalid?.matches('fieldset') ? invalid.querySelector<HTMLElement>('input') : invalid
  target?.focus()
}

// Edição iniciada no perfil volta ao perfil do mesmo aluno; cadastro e edição vinda da listagem voltam à listagem.
function confirm() {
  const id = save()
  if (id) router.push(route.query.origem === 'perfil' ? { name: 'student-detail', params: { id } } : { name: 'students' })
}
const back = computed(() => (props.student ? { name: 'student-detail', params: { id: props.student.id } } : { name: 'students' }))
const priceModels = [{ value: 'hourly', label: 'Por hora' }, { value: 'fixed', label: 'Valor fixo por aula' }]
const priceHint = computed(() => {
  const cents = parseMoneyToCents(form.price)
  if (cents === null) return undefined
  return form.priceModel === 'hourly' ? `Ex.: ${composition(cents, 90)}` : 'Mesmo valor para qualquer duração.'
})
</script>

<template>
  <form ref="root" class="student-form" novalidate @submit.prevent="showPreview">
    <BaseCard>
      <h2>Dados do aluno</h2>
      <div class="grid">
        <BaseField v-model="form.name" class="wide" label="Nome completo" :error="errors.name" />
        <BaseField v-model="form.level" label="Nível de inglês" hint="Ex.: Beginner, Intermediate, Advanced" :error="errors.level" />
        <BaseField v-model="form.age" label="Idade (opcional)" :error="errors.age" />
        <BaseField v-model="form.objective" class="wide" label="Objetivo" />
        <BaseTextarea v-model="form.notes" class="wide" label="Observações" />
        <ColorPicker v-model="form.colorKey" class="wide" :colors="studentColors" :used-by="usedBy" :error="errors.colorKey" />
      </div>
    </BaseCard>

    <BaseCard>
      <h2>Aulas e links</h2>
      <div class="grid">
        <BaseSelect v-model="form.priceModel" label="Modelo de preço" :options="priceModels" />
        <BaseField v-model="form.price" :label="form.priceModel === 'hourly' ? 'Valor por hora (R$)' : 'Valor por aula (R$)'" placeholder="80,00" :hint="priceHint" :error="errors.price" />
        <BaseField v-if="asksPrice" v-model="priceDate" type="date" label="Novo valor vale a partir de" :min="today" :error="errors.priceDate" hint="Aulas anteriores a essa data mantêm o valor que já tinham." />
        <BaseSelect v-model="form.absencePolicy" label="Cobrança por falta do aluno" hint="Só registra a preferência." :options="policyOptions" />
        <label class="wide check">
          <input v-model="form.billing" type="checkbox" />
          <span>Participa do controle financeiro<small class="muted"> — desligado, não gera cobranças, previsões nem revisões novas. Reativar não cobra o período anterior.</small></span>
        </label>
        <BaseField v-model="form.meetUrl" class="wide" data-field="meetUrl" type="url" label="Link do Google Meet (opcional)" :error="errors.meetUrl" />
        <BaseField v-model="form.driveUrl" class="wide" data-field="driveUrl" type="url" label="Link do Google Drive (opcional)" :error="errors.driveUrl" />
      </div>
    </BaseCard>

    <BaseCard>
      <h2>Programação semanal</h2>
      <div class="grid">
        <BaseField v-model="form.startDate" type="date" label="Data inicial" :error="errors.startDate" />
        <BaseField v-model="form.endDate" type="date" label="Data final (opcional)" :error="errors.endDate" />
      </div>
      <p v-if="pendingDate" class="note small">
        Há uma mudança de horários programada para {{ brDate(pendingDate) }}. Os horários abaixo são os que valem depois dela.
      </p>
      <p v-if="form.slots.length === 0" class="muted">Nenhum horário. Sem horários, nenhuma aula é gerada.</p>
      <fieldset v-for="(slot, i) in form.slots" :key="slotKeys[i]" class="slot">
        <legend>Horário {{ i + 1 }}</legend>
        <BaseSelect
          :model-value="slot.weekday ? String(slot.weekday) : ''" label="Dia da semana" placeholder="Escolha"
          :options="weekdayOptions" :error="slotError(i, 'weekday')" @update:model-value="slot.weekday = Number($event)" />
        <BaseField v-model="slot.startTime" type="time" label="Início" :error="slotError(i, 'startTime')" />
        <BaseSelect
          :model-value="String(slot.durationMinutes)" label="Duração" :options="durationOptions"
          :error="slotError(i, 'durationMinutes')" @update:model-value="slot.durationMinutes = Number($event)" />
        <BaseButton class="remove" variant="ghost" :aria-label="`Remover horário ${i + 1}`" @click="removeSlot(i)">
          <Trash2 :size="18" aria-hidden="true" />Remover
        </BaseButton>
      </fieldset>
      <BaseButton class="add" variant="secondary" @click="addSlot"><Plus :size="18" aria-hidden="true" />Adicionar horário</BaseButton>

      <fieldset v-if="asksDate" class="apply">
        <legend>Quando a mudança passa a valer?</legend>
        <label class="choice">
          <input v-model="form.applyMode" type="radio" :name="`${id}-apply`" value="keep" />
          {{ changedSlots ? 'A partir de hoje' : 'Manter a data já programada' }}
        </label>
        <label class="choice">
          <input v-model="form.applyMode" type="radio" :name="`${id}-apply`" value="from_date" />
          A partir de uma data
        </label>
        <BaseField v-if="form.applyMode === 'from_date'" v-model="form.applyDate" type="date" label="Data da mudança" :error="errors.applyDate" />
      </fieldset>
    </BaseCard>

    <p v-if="Object.keys(errors).length" class="summary-error" role="alert">Revise os campos destacados.</p>
    <p v-if="dayChanged" class="note small" role="status">O dia mudou enquanto a tela estava aberta. Veja a prévia novamente.</p>
    <div class="actions">
      <BaseButton type="submit" :variant="plan ? 'secondary' : 'primary'">Ver prévia</BaseButton>
      <BaseButton variant="ghost" :to="back">Cancelar</BaseButton>
    </div>

    <BaseCard v-if="plan" tone="white">
      <h2 ref="previewTitle" tabindex="-1">Prévia antes de salvar</h2>
      <StudentPreview :plan="plan" :students-by-id="data.studentsById" :today="today" />
      <div class="actions">
        <BaseButton :disabled="!plan.ok || savedId !== null" @click="confirm">
          {{ student ? 'Salvar alterações' : 'Cadastrar aluno' }}
        </BaseButton>
      </div>
    </BaseCard>
  </form>
  <LeaveDialog :open="leave.open.value" @keep="leave.keepEditing" @discard="leave.discard" />
</template>

<style scoped>
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; }
.student-form { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); }
h2 { margin-bottom: var(--space-4); }
h2:focus:not(:focus-visible) { outline: none; }
.grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); align-items: start; }
.wide { grid-column: 1 / -1; }
.note { margin-top: var(--space-4); padding: var(--space-2) var(--space-3); background: var(--sky); border-radius: var(--radius-sm); }
.grid + p { margin-top: var(--space-4); }
.slot, .apply { min-width: 0; margin: var(--space-4) 0 0; padding: 0; border: 0; }
.slot { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) auto; gap: var(--space-3); align-items: start; }
legend { padding: 0; margin-bottom: var(--space-2); font-weight: 600; font-size: 14px; }
.remove { margin-top: 25px; }
.add { margin-top: var(--space-4); }
.apply { display: grid; gap: var(--space-2); justify-items: start; }
.choice { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; cursor: pointer; }
.choice input { width: 20px; height: 20px; margin: 0; accent-color: var(--primary); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-4); }
.student-form > .actions { margin-top: 0; }
.summary-error { font-weight: 600; }
@media (max-width: 767px) {
  .grid, .slot { grid-template-columns: minmax(0, 1fr); }
  .remove { margin-top: 0; justify-self: start; }
}
</style>
