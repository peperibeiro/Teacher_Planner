<script setup lang="ts">
import { Settings } from '@lucide/vue'
import { ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import { PREP_LEAD_MAX } from '@/domain/prepTasks'
import { useDataStore } from '@/stores/data'
import { useToastStore } from '@/stores/toast'
import PlaceholderPage from './PlaceholderPage.vue'

// Campos demonstrativos: ainda não salvam (persistência na Etapa 6).
// Links de Meet e Drive são individuais por aluno e ficam no cadastro do aluno (Etapa 3), não aqui.
const name = ref('')

const data = useDataStore()
const lead = ref(String(data.prepLeadDays))
const error = ref('')
function saveLead() {
  const ok = String(lead.value).trim() !== '' && data.setPrepLeadDays(Number(lead.value))
  error.value = ok ? '' : `Informe um número inteiro de 0 a ${PREP_LEAD_MAX}.`
  if (ok) useToastStore().show({ message: 'Antecedência salva.' })
}
</script>

<template>
  <PlaceholderPage
    title="Configurações" intro="Seus dados e as preferências gerais da plataforma." tone="mint" :icon="Settings"
    empty-title="Configurações em preparação" empty-text="Veja abaixo como ficarão os campos." stage="Etapa 6">
    <BaseCard>
      <h2>Preparação de aulas</h2>
      <form class="form" novalidate @submit.prevent="saveLead">
        <BaseField v-model="lead" type="number" min="0" label="Dias de antecedência" hint="A tarefa aparece esse número de dias antes da aula. Com 0, só no dia." :error="error" />
        <BaseButton type="submit">Salvar antecedência</BaseButton>
      </form>
    </BaseCard>
    <BaseCard>
      <h2>Prévia do formulário</h2>
      <form class="form" @submit.prevent>
        <BaseField v-model="name" label="Nome da professora" placeholder="Seu nome" />
        <BaseButton variant="secondary" type="submit">Salvar alterações</BaseButton>
      </form>
    </BaseCard>
  </PlaceholderPage>
</template>

<style scoped>
.form { display: grid; gap: var(--space-4); margin-top: var(--space-4); max-width: 480px; }
.form :deep(.btn) { justify-self: start; }
</style>
