<script setup lang="ts">
import { nextTick, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import ChoiceField from '@/components/ChoiceField.vue'
import { CRITERIA, RATINGS } from '@/domain/evaluation'
import { contentLabel, fieldLabel, ratingLabel, textFields } from './labels'
import type { useEvaluationForm } from './useEvaluationForm'

const props = defineProps<{ controller: ReturnType<typeof useEvaluationForm> }>()
const emit = defineEmits<{ done: [] }>()

const ratings = RATINGS.map((value) => ({ value, label: ratingLabel[value] }))
const contents = Object.entries(contentLabel).map(([value, label]) => ({ value, label }))
const yesNo = [{ value: 'yes', label: 'Sim' }, { value: 'no', label: 'Não' }]

const root = ref<HTMLFormElement | null>(null)
// `controller.form` é o objeto reativo do composable.
const form = props.controller.form

async function submit() {
  props.controller.submit()
  await nextTick()
  if (!props.controller.open.value) emit('done')
  else root.value?.querySelector<HTMLElement>('[aria-invalid] input')?.focus()
}
function cancel() {
  props.controller.close()
  emit('done')
}
</script>

<template>
  <form ref="root" class="form" novalidate aria-label="Avaliação da aula" @submit.prevent="submit">
    <ChoiceField v-for="c in CRITERIA" :key="c" v-model="form[c]" :label="fieldLabel[c]" :options="ratings" :error="controller.fieldError(c)" />
    <ChoiceField v-model="form.content" :label="fieldLabel.content" :options="contents" :error="controller.fieldError('content')" />
    <ChoiceField v-model="form.evolved" :label="fieldLabel.evolved" :options="yesNo" :error="controller.fieldError('evolved')" />
    <BaseTextarea v-for="[key, label] in textFields" :key="key" v-model="form[key]" :label="`${label} (opcional)`" :rows="3" />
    <p v-if="controller.error.value" role="alert"><strong>{{ controller.message.value }}</strong></p>
    <div class="buttons">
      <BaseButton variant="secondary" @click="cancel">Voltar</BaseButton>
      <BaseButton type="submit">Salvar avaliação</BaseButton>
    </div>
  </form>
</template>

<style scoped>
.form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); justify-self: stretch; }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
p { margin: 0; }
</style>
