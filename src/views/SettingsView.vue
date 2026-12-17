<script setup lang="ts">
import { Settings } from 'lucide-vue-next'
import { ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import PlaceholderPage from './PlaceholderPage.vue'

// Campos demonstrativos: ainda não salvam (persistência na Etapa 6).
const name = ref('')
const meet = ref('')
</script>

<template>
  <PlaceholderPage
    title="Configurações" intro="Seus dados, o link do Meet e os limites de alerta." tone="mint" :icon="Settings"
    empty-title="Configurações em preparação" empty-text="Veja abaixo como ficarão os campos." stage="Etapa 6">
    <BaseCard>
      <h2>Prévia do formulário</h2>
      <form class="form" @submit.prevent>
        <BaseField v-model="name" label="Nome da professora" placeholder="Seu nome" />
        <BaseField v-model="meet" label="Link padrão do Google Meet" type="url" hint="Será aberto em nova aba em cada aula." />
        <BaseButton variant="secondary" type="submit">Salvar alterações</BaseButton>
      </form>
    </BaseCard>
  </PlaceholderPage>
</template>

<style scoped>
.form { display: grid; gap: var(--space-4); margin-top: var(--space-4); max-width: 480px; }
.form :deep(.btn) { justify-self: start; }
</style>
