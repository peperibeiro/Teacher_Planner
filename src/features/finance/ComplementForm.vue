<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseField from '@/components/BaseField.vue'
import { suggestComplement, type ReviewItem } from '@/domain/finance'
import { centsToInput, parseMoneyToCents } from '@/domain/money'
import { composition } from '@/domain/price'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'

const props = defineProps<{ item: ReviewItem }>()
const data = useDataStore()
const fin = useFinanceStore()
const suggestion = computed(() => suggestComplement(props.item, data.studentsById[props.item.lesson.studentId]))
const amount = ref(suggestion.value ? centsToInput(suggestion.value.cents) : '')
const confirmed = ref(false)
const error = ref('')
function submit() {
  const result = fin.addComplement(props.item.event, parseMoneyToCents(amount.value) ?? 0, confirmed.value)
  error.value = result.ok ? '' : result.error
}
</script>

<template>
  <form class="complement" novalidate @submit.prevent="submit">
    <span v-if="suggestion" class="small muted tabular">Sugestão: {{ composition(suggestion.rateCents, item.excess!.minutes) }}</span>
    <span v-else class="small muted">Sem preço por hora na data da reposição: informe o valor.</span>
    <BaseField v-model="amount" label="Valor do complemento (R$)" />
    <label class="check small">
      <input v-model="confirmed" type="checkbox" />
      <span>Confirmo a cobrança complementar</span>
    </label>
    <p v-if="error" class="fin-error" role="alert">{{ error }}</p>
    <div class="fin-actions"><BaseButton type="submit" variant="secondary">Lançar complemento</BaseButton></div>
  </form>
</template>

<style scoped src="./finance.css"></style>
<style scoped>
.complement { display: grid; gap: var(--space-2); }
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; }
</style>
