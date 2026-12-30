<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseSelect from '@/components/BaseSelect.vue'
import DataState from '@/components/DataState.vue'
import ChargesTab from '@/features/finance/ChargesTab.vue'
import { studentOptions } from '@/features/finance/options'
import PaymentsTab from '@/features/finance/PaymentsTab.vue'
import PoliciesTab from '@/features/finance/PoliciesTab.vue'
import SummaryTab from '@/features/finance/SummaryTab.vue'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'

const data = useDataStore()
const fin = useFinanceStore()
const tabs = { summary: 'Resumo', charges: 'Cobranças', payments: 'Pagamentos', policies: 'Políticas' } as const
const tab = ref<keyof typeof tabs>('summary')
const month = ref(fin.today.slice(5, 7))
const year = ref(fin.today.slice(0, 4))
const studentId = ref('')
const months = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1).padStart(2, '0'), label: new Date(2000, i, 1).toLocaleDateString('pt-BR', { month: 'long' }) }))
const years = computed(() => {
  const now = Number(fin.today.slice(0, 4))
  const first = Math.min(now - 1, ...fin.charges.map((c) => Number(c.date.slice(0, 4))))
  return Array.from({ length: now + 2 - first }, (_, i) => ({ value: String(first + i), label: String(first + i) }))
})
const period = computed(() => `${year.value}-${month.value}`)
</script>

<template>
  <div class="finance">
    <header>
      <h1>Financeiro</h1>
      <p class="muted">Previsão, cobranças e recebimentos, sempre separados.</p>
    </header>
    <p class="warning" role="note"><strong>Dados sem persistência segura:</strong> recarregar a página apaga cobranças, pagamentos e políticas. Não use como registro financeiro definitivo.</p>

    <DataState :status="data.status" :error="data.error" @retry="data.load">
      <label class="check">
        <input type="checkbox" :checked="fin.enabled" @change="fin.setEnabled(($event.target as HTMLInputElement).checked)" />
        <span>Cobranças habilitadas</span>
      </label>
      <p v-if="!fin.enabled" class="muted small" role="status">Sem cobranças automáticas, previsões ou revisões novas. O histórico continua aqui e o lançamento manual é permitido.</p>
      <div class="tabs" role="group" aria-label="Seções do financeiro">
        <button v-for="(label, key) in tabs" :key="key" type="button" :aria-pressed="tab === key" @click="tab = key">{{ label }}</button>
      </div>
      <div v-if="tab !== 'policies'" class="filters">
        <BaseSelect v-model="month" label="Mês" :options="months" />
        <BaseSelect v-model="year" label="Ano" :options="years" />
        <BaseSelect v-model="studentId" label="Aluno" :options="[{ value: '', label: 'Todos os alunos' }, ...studentOptions(data.students)]" />
      </div>
      <SummaryTab v-if="tab === 'summary'" :month="period" :student-id="studentId" />
      <ChargesTab v-else-if="tab === 'charges'" :month="period" :student-id="studentId" />
      <PaymentsTab v-else-if="tab === 'payments'" :month="period" :student-id="studentId" />
      <PoliciesTab v-else />
    </DataState>
  </div>
</template>

<style scoped>
.finance { display: grid; gap: var(--space-4); grid-template-columns: minmax(0, 1fr); }
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; }
.warning { padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm); background: var(--rose); }
.tabs { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-bottom: var(--space-4); }
.tabs button { min-height: 44px; padding: 0 var(--space-4); border: 1px solid var(--border); border-radius: 999px; background: var(--surface); color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
.tabs button[aria-pressed='true'] { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
.filters { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr)); margin-bottom: var(--space-4); }
</style>
