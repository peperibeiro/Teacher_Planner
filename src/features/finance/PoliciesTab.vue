<script setup lang="ts">
import { reactive, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { actionLabel, situationLabel, SITUATIONS } from '@/domain/finance'
import { useFinanceStore } from '@/stores/finance'

const fin = useFinanceStore()
const actions = reactive({ ...fin.policy.actions })
const notice = ref(String(fin.policy.noticeHours))
const dueDays = ref(String(fin.policy.dueDays))
const message = ref('')
const options = Object.entries(actionLabel).map(([value, label]) => ({ value, label }))
function save() {
  const num = (v: string) => (v.trim() === '' ? NaN : Number(v))
  message.value = fin.savePolicy({ actions: { ...actions }, noticeHours: num(notice.value), dueDays: num(dueDays.value) })
    ? 'Políticas salvas.'
    : 'Use números inteiros de 0 a 720.'
}
</script>

<template>
  <BaseCard as="section" class="stack">
    <h2>Políticas de cobrança</h2>
    <p class="muted small">Valem para as próximas ocorrências. O que já foi lançado ou decidido não muda. A preferência de falta cadastrada no aluno prevalece sobre a regra geral.</p>
    <form class="fin-form" novalidate @submit.prevent="save">
      <BaseSelect v-for="s in SITUATIONS" :key="s" v-model="actions[s]" :label="situationLabel[s]" :options="options" />
      <BaseField v-model="notice" type="number" label="Antecedência mínima para cancelar (horas)" />
      <BaseField v-model="dueDays" type="number" label="Vencimento da cobrança automática (dias após a aula)" />
      <p v-if="message" class="wide" role="status">{{ message }}</p>
      <div class="fin-actions wide"><BaseButton type="submit">Salvar políticas</BaseButton></div>
    </form>
  </BaseCard>
</template>

<style scoped src="./finance.css"></style>
