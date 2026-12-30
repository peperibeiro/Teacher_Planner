<script setup lang="ts">
import { computed } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import type { attendance } from '@/domain/analysis'

const props = defineProps<{ data: ReturnType<typeof attendance> }>()
const cards = computed(() => [
  ['Aulas ministradas', props.data.delivered],
  ['Faltas do aluno', props.data.studentAbsences],
  ['Ausências da professora', props.data.teacherAbsences],
  ['Cancelamentos', props.data.cancellations],
  ['Reposições concluídas', props.data.makeupsDone],
  ['Reposições agendadas', props.data.makeupsScheduled],
] as const)
</script>

<template>
  <BaseCard as="section" aria-labelledby="attendance-title">
    <h2 id="attendance-title">Frequência</h2>
    <template v-if="data.attendancePct !== null">
      <p class="big tabular"><strong>{{ data.attendancePct }}%</strong> de frequência</p>
      <div class="bar" aria-hidden="true"><span :style="{ width: `${data.attendancePct}%` }" /></div>
      <p class="small tabular">Presenças: {{ data.delivered }} de {{ data.expected }} ({{ data.attendancePct }}%) · Faltas: {{ data.studentAbsences }} de {{ data.expected }} ({{ data.absencePct }}%)</p>
    </template>
    <p v-else class="muted">Sem aulas ministradas ou faltas no período: não há frequência a calcular.</p>
    <dl>
      <div v-for="[label, value] in cards" :key="label"><dt>{{ label }}</dt><dd class="tabular">{{ value }}</dd></div>
    </dl>
    <p class="muted small">Cálculo: ministradas ÷ (ministradas + faltas do aluno). Cancelamentos e ausências da professora não entram. A reposição concluída conta como ministrada.</p>
  </BaseCard>
</template>

<style scoped>
h2 { font-size: 20px; margin-bottom: var(--space-3); }
.big strong { font: 400 40px var(--font-display); }
.bar { height: 12px; margin: var(--space-2) 0; overflow: hidden; border-radius: 999px; background: var(--rose); }
.bar span { display: block; height: 100%; background: var(--student-teal-strong); }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: var(--space-2); margin: var(--space-4) 0 var(--space-3); }
dl div { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); }
dt { font-size: 13px; color: var(--text-muted); }
dd { margin: 0; font-size: 24px; }
</style>
