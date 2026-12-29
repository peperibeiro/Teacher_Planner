<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { balanceOf, distribute, methodLabel, PAYMENT_METHODS } from '@/domain/finance'
import { formatKeyBr } from '@/domain/dateKey'
import { centsToInput, formatCents, parseMoneyToCents } from '@/domain/money'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { studentOptions } from './options'

const props = defineProps<{ month: string; studentId: string }>()
const data = useDataStore()
const fin = useFinanceStore()

const form = reactive({ studentId: props.studentId, amount: '', date: fin.today, method: 'pix', note: '' })
const shares = ref<Record<string, string>>({})
const error = ref('')
const saved = ref('')
watch(() => props.studentId, (id) => { form.studentId = id })
watch(() => form.studentId, () => { shares.value = {} })
const openCharges = computed(() => fin.charges.filter((c) => c.studentId === form.studentId && balanceOf(c, fin.payments) > 0).sort((a, b) => a.due.localeCompare(b.due)))

function spread() {
  const cents = parseMoneyToCents(form.amount) ?? 0
  shares.value = Object.fromEntries(distribute(cents, openCharges.value, fin.payments).map((a) => [a.chargeId, centsToInput(a.cents)]))
}
function save() {
  saved.value = ''
  const entries = Object.entries(shares.value).filter(([, v]) => v.trim() !== '')
  if (entries.some(([, v]) => parseMoneyToCents(v) === null)) { error.value = 'Há um valor inválido na distribuição.'; return }
  const result = fin.addPayment({
    studentId: form.studentId, amountCents: parseMoneyToCents(form.amount) ?? 0, date: form.date, method: form.method, note: form.note,
    allocations: entries.map(([chargeId, v]) => ({ chargeId, cents: parseMoneyToCents(v)! })),
  })
  if (!result.ok) { error.value = result.error; return }
  error.value = ''
  saved.value = 'Pagamento registrado.'
  Object.assign(form, { amount: '', note: '' })
  shares.value = {}
}

const list = computed(() => fin.payments
  .filter((p) => p.date.startsWith(props.month) && (!props.studentId || p.studentId === props.studentId))
  .sort((a, b) => b.date.localeCompare(a.date)))
const confirming = ref<string | null>(null)
function reverse(id: string) {
  fin.reversePayment(id)
  confirming.value = null
}
const nameOf = (id: string) => data.studentsById[id]?.name ?? 'Aluno'
const chargeName = (id: string) => fin.charges.find((c) => c.id === id)?.description ?? 'Cobrança'
</script>

<template>
  <div class="stack">
    <BaseCard as="section">
      <h2>Registrar pagamento</h2>
      <form class="fin-form" novalidate @submit.prevent="save">
        <BaseSelect v-model="form.studentId" label="Aluno" placeholder="Escolha" :options="studentOptions(data.students)" />
        <BaseField v-model="form.amount" label="Valor recebido (R$)" />
        <BaseField v-model="form.date" type="date" label="Data do pagamento" />
        <BaseSelect v-model="form.method" label="Forma de pagamento" :options="PAYMENT_METHODS.map((m) => ({ value: m, label: methodLabel[m] }))" />
        <BaseField v-model="form.note" class="wide" label="Observação (opcional)" />
        <template v-if="form.studentId">
          <p v-if="!openCharges.length" class="muted wide">Este aluno não tem cobranças em aberto.</p>
          <template v-else>
            <div class="fin-actions wide"><BaseButton variant="secondary" @click="spread">Distribuir pelas mais antigas</BaseButton></div>
            <BaseField v-for="c in openCharges" :key="c.id" v-model="shares[c.id]" :label="`${c.description} (R$)`" :hint="`Saldo ${formatCents(balanceOf(c, fin.payments))}, vence ${formatKeyBr(c.due)}`" />
          </template>
        </template>
        <p v-if="error" class="fin-error wide" role="alert">{{ error }}</p>
        <p v-if="saved" class="wide" role="status">{{ saved }}</p>
        <div class="fin-actions wide"><BaseButton type="submit">Registrar pagamento</BaseButton></div>
      </form>
    </BaseCard>

    <BaseCard as="section">
      <h2>Recebimentos do mês</h2>
      <p v-if="!list.length" class="muted">Nenhum pagamento neste período.</p>
      <ul class="fin-list">
        <li v-for="p in list" :key="p.id">
          <div class="fin-head"><span>{{ nameOf(p.studentId) }} · {{ formatKeyBr(p.date) }}</span><span class="tabular">{{ formatCents(p.amountCents) }}</span></div>
          <span class="small">{{ methodLabel[p.method] }}<template v-if="p.note"> · {{ p.note }}</template><strong v-if="p.reversedAt" class="fin-error"> · Estornado</strong></span>
          <span v-for="a in p.allocations" :key="a.chargeId" class="small muted">{{ chargeName(a.chargeId) }}: {{ formatCents(a.cents) }}</span>
          <div v-if="!p.reversedAt" class="fin-actions">
            <template v-if="confirming === p.id">
              <BaseButton variant="secondary" @click="reverse(p.id)">Confirmar estorno</BaseButton>
              <BaseButton variant="ghost" @click="confirming = null">Manter</BaseButton>
            </template>
            <BaseButton v-else variant="ghost" :aria-label="`Estornar pagamento de ${nameOf(p.studentId)}`" @click="confirming = p.id">Estornar</BaseButton>
          </div>
        </li>
      </ul>
    </BaseCard>
  </div>
</template>

<style scoped src="./finance.css"></style>
