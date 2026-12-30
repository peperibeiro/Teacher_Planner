<script setup lang="ts">
import { CalendarPlus } from '@lucide/vue'
import { computed } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'
import { durationLabel, timeRange } from './labels'
import { durationChoices } from './useLessonChange'
import { useOneOffLesson } from './useOneOffLesson'

const props = defineProps<{ date: Date; studentId?: string | null }>()
const emit = defineEmits<{ created: [start: Date] }>()
const data = useDataStore()
const c = useOneOffLesson()
const students = computed(() => data.students.filter((s) => !s.archive).map((s) => ({
  value: s.id, label: s.status === 'active' ? s.name : `${s.name} (pausado)`, disabled: s.status !== 'active',
})))
function submit() {
  const start = c.submit()
  if (start) emit('created', start)
}
</script>

<template>
  <BaseButton variant="secondary" @click="c.start({ studentId: props.studentId, date: props.date })">
    <CalendarPlus :size="18" aria-hidden="true" />Nova aula avulsa
  </BaseButton>
  <BaseDrawer :open="c.open.value" title="Nova aula avulsa" @close="c.close">
    <form class="form" novalidate @submit.prevent="submit">
      <BaseSelect v-model="c.form.studentId" label="Aluno" placeholder="Escolha um aluno" :options="students" :error="c.error.value === 'student_required' ? c.message.value : undefined" />
      <BaseField v-model="c.form.date" type="date" label="Data" :min="c.today.value" :error="c.error.value === 'invalid_date' ? c.message.value : undefined" />
      <BaseField v-model="c.form.time" type="time" label="Horário inicial" :error="c.error.value === 'invalid_time' ? c.message.value : undefined" />
      <BaseSelect v-model="c.form.duration" label="Duração" :options="durationChoices()" :error="c.error.value === 'invalid_duration' ? c.message.value : undefined" />
      <p v-if="c.candidate.value" class="small tabular">
        <strong>Aula:</strong> {{ shortDateTime(c.candidate.value.start).slice(0, -5) }}{{ timeRange(c.candidate.value) }} · {{ durationLabel(c.candidate.value.durationMinutes) }}
      </p>
      <p v-if="c.price.value" class="small tabular"><strong>Valor desta aula:</strong> {{ c.price.value }}</p>
      <p class="small">Somente esta aula. A programação semanal do aluno não muda.</p>
      <div v-if="c.error.value && !c.error.value.startsWith('invalid_') && c.error.value !== 'student_required'" role="alert">
        <strong>{{ c.message.value }}</strong>
        <ul v-if="c.conflicts.value.length" class="small">
          <li v-for="k in c.conflicts.value.slice(0, 3)" :key="k.id">{{ k.text }}</li>
        </ul>
      </div>
      <div class="buttons">
        <BaseButton variant="secondary" @click="c.close">Cancelar sem salvar</BaseButton>
        <BaseButton type="submit">Agendar aula</BaseButton>
      </div>
    </form>
  </BaseDrawer>
</template>

<style scoped>
.form { display: grid; gap: var(--space-3); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
ul { margin: var(--space-1) 0 0; padding-left: var(--space-4); }
p { margin: 0; }
</style>
