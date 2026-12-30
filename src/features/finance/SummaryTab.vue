<script setup lang="ts">
import { computed } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import { formatCents } from '@/domain/money'
import { useFinanceStore } from '@/stores/finance'

const props = defineProps<{ month: string; studentId: string }>()
const fin = useFinanceStore()
const s = computed(() => fin.overview(props.month, props.studentId))
const f = computed(() => s.value.forecast)
const cards = computed(() => [
  ['Recebido no mês', formatCents(s.value.receivedCents), 'Pagamentos registrados, sem estornos', 'mint'],
  ['Saldo pendente', formatCents(s.value.pendingCents), 'Cobranças do mês ainda não pagas', 'sky'],
  ['Saldo vencido', formatCents(s.value.overdueCents), 'Parte do pendente já vencida', 'rose'],
  ['Previsão (não é dinheiro lançado)', formatCents(f.value.cents), `${f.value.lessons} aulas futuras, até 90 dias à frente`, 'lavender'],
] as const)
</script>

<template>
  <div class="stack">
    <div class="cards">
      <BaseCard v-for="[label, value, hint, tone] in cards" :key="label" as="section" :style="{ background: `var(--${tone})` }">
        <h2 class="small">{{ label }}</h2>
        <p class="value tabular">{{ value }}</p>
        <p class="small">{{ hint }}</p>
      </BaseCard>
    </div>
    <p>Cobranças do mês: <strong>{{ s.paidCount }}</strong> pagas e <strong>{{ s.pendingCount }}</strong> pendentes.</p>
    <p v-if="f.toReview" class="muted small">{{ f.toReview }} aulas futuras ficaram fora da previsão porque a política pede revisão manual.</p>
    <p v-if="f.reviewCents" class="muted small">Estimativa sujeita a revisão: {{ formatCents(f.reviewCents) }}. Não é cobrança nem recebimento.</p>
  </div>
</template>

<style scoped src="./finance.css"></style>
<style scoped>
.cards { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); }
.cards h2 { font: 600 14px var(--font-ui); margin: 0; }
.value { font-size: 28px; font-weight: 700; margin: var(--space-2) 0; overflow-wrap: anywhere; }
</style>
