<script setup lang="ts">
// Distribuição e evolução por habilidade. Cada marca da linha do tempo abre a avaliação original.
import { computed, ref } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { distribution, monthlyDistribution, percent, SMALL_SAMPLE, type PeriodEvaluations } from '@/domain/analysis'
import { CRITERIA, RATINGS, type Criterion } from '@/domain/evaluation'
import EvaluationDetails from '@/features/evaluation/EvaluationDetails.vue'
import { fieldLabel, ratingLabel } from '@/features/evaluation/labels'
import { shortDateTime } from '@/utils/format'
import { monthLabel } from './labels'

const props = defineProps<{ data: PeriodEvaluations }>()
const records = computed(() => props.data.considered)
const criterion = ref<Criterion>('participation')
const options = CRITERIA.map((c) => ({ value: c, label: fieldLabel[c] }))
const rows = computed(() => CRITERIA.map((c) => ({ key: c, label: fieldLabel[c], d: distribution(records.value, c) })))
const months = computed(() => monthlyDistribution(records.value, criterion.value))

const selectedId = ref<string | null>(null)
// Fora do período, a seleção some sozinha.
const selected = computed(() => records.value.find((r) => r.evaluation.id === selectedId.value))
const complete = computed(() => records.value.filter((r) => r.evaluation.content === 'complete').length)
const evolved = computed(() => records.value.filter((r) => r.evaluation.evolved).length)
</script>

<template>
  <BaseCard as="section" aria-labelledby="pedagogy-title">
    <h2 id="pedagogy-title">Desempenho nas aulas</h2>
    <p class="tabular"><strong>{{ records.length }}</strong> {{ records.length === 1 ? 'avaliação considerada' : 'avaliações consideradas' }}</p>
    <p v-if="data.unevaluated" class="muted small tabular">Aulas ministradas sem avaliação no período: {{ data.unevaluated }}. Elas não contam como nota.</p>
    <p v-if="data.setAside.length" class="muted small tabular">Avaliações de aulas corrigidas para falta ou cancelamento, fora das métricas: {{ data.setAside.length }}.</p>
    <p v-if="records.length === 0" class="muted">Nenhuma avaliação no período.</p>
    <template v-else>
      <p v-if="records.length < SMALL_SAMPLE" class="warn small">Amostra pequena (menos de {{ SMALL_SAMPLE }} avaliações): não indica tendência.</p>

      <h3>Distribuição por habilidade</h3>
      <ul class="legend small" aria-label="Legenda">
        <li v-for="r in RATINGS" :key="r"><span class="swatch" :class="r" aria-hidden="true" />{{ ratingLabel[r] }}</li>
      </ul>
      <ul class="rows">
        <li v-for="row in rows" :key="row.key">
          <p class="label">{{ row.label }}</p>
          <div class="bar" aria-hidden="true">
            <span v-for="r in RATINGS" :key="r" :class="r" :style="{ flexGrow: row.d[r] }" />
          </div>
          <p class="small muted tabular">
            <template v-for="(r, i) in RATINGS" :key="r">{{ i ? ' · ' : '' }}{{ ratingLabel[r] }} {{ row.d[r] }} ({{ percent(row.d[r], row.d.total) }}%)</template>
          </p>
        </li>
      </ul>
      <p class="small tabular">Conteúdo completo: {{ complete }} de {{ records.length }} · Aulas com evolução: {{ evolved }} de {{ records.length }}</p>

      <h3>Evolução</h3>
      <BaseSelect v-model="criterion" label="Habilidade" :options="options" />
      <p class="muted small">Da aula mais antiga para a mais recente. Toque numa marca para ver a avaliação original.</p>
      <ol class="timeline">
        <li v-for="r in records" :key="r.evaluation.id">
          <button
            type="button" :class="r.evaluation[criterion]" :aria-pressed="selectedId === r.evaluation.id"
            :aria-label="`${shortDateTime(r.lesson.start)}: ${ratingLabel[r.evaluation[criterion]]}`"
            :title="`${shortDateTime(r.lesson.start)}: ${ratingLabel[r.evaluation[criterion]]}`"
            @click="selectedId = selectedId === r.evaluation.id ? null : r.evaluation.id">
            {{ ratingLabel[r.evaluation[criterion]][0] }}
          </button>
        </li>
      </ol>
      <div v-if="selected" class="original">
        <p><strong>Aula de {{ shortDateTime(selected.lesson.start) }}</strong></p>
        <EvaluationDetails :evaluation="selected.evaluation" />
      </div>
      <details>
        <summary>Tabela por mês: {{ fieldLabel[criterion] }}</summary>
        <table class="tabular">
          <thead><tr><th scope="col">Mês</th><th v-for="r in RATINGS" :key="r" scope="col">{{ ratingLabel[r] }}</th><th scope="col">Total</th></tr></thead>
          <tbody>
            <tr v-for="m in months" :key="m.month"><th scope="row">{{ monthLabel(m.month) }}</th><td v-for="r in RATINGS" :key="r">{{ m[r] }}</td><td>{{ m.total }}</td></tr>
          </tbody>
        </table>
      </details>
    </template>
  </BaseCard>
</template>

<style scoped>
h2 { font-size: 20px; margin-bottom: var(--space-3); }
h3 { font-size: 16px; margin: var(--space-4) 0 var(--space-2); }
ul, ol { margin: 0; padding: 0; list-style: none; }
.warn { padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
.legend { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-bottom: var(--space-2); }
.legend li { display: inline-flex; align-items: center; gap: var(--space-1); }
.swatch { width: 12px; height: 12px; border-radius: 3px; }
.rows { display: grid; gap: var(--space-3); }
.label { font-weight: 600; font-size: 14px; }
.bar { display: flex; gap: 2px; height: 12px; margin: var(--space-1) 0; overflow: hidden; border-radius: 999px; }
.bar span { flex-basis: 0; }
.bar .good, .swatch.good { background: var(--student-teal-strong); }
.bar .average, .swatch.average { background: var(--student-amber-strong); }
.bar .insufficient, .swatch.insufficient { background: var(--student-rose-strong); }
.timeline { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-2) 0; }
.timeline button { width: 44px; height: 44px; border: 3px solid; border-radius: 50%; color: var(--text); font: 700 15px var(--font-ui); cursor: pointer; }
.timeline button.good { border-color: var(--student-teal-strong); background: var(--student-teal-soft); }
.timeline button.average { border-color: var(--student-amber-strong); background: var(--student-amber-soft); border-radius: var(--radius-sm); }
.timeline button.insufficient { border-color: var(--student-rose-strong); background: var(--student-rose-soft); border-radius: 4px; }
.timeline button[aria-pressed='true'] { box-shadow: var(--focus); }
.original { display: grid; gap: var(--space-2); margin-bottom: var(--space-3); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius-sm); }
summary { min-height: 44px; display: list-item; padding: var(--space-2) 0; font-weight: 600; cursor: pointer; }
table { width: 100%; border-collapse: collapse; font-size: 13px; }
th, td { padding: var(--space-1); border-bottom: 1px solid var(--border); text-align: left; overflow-wrap: anywhere; }
</style>
