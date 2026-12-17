<script setup lang="ts">
import { Wallet } from 'lucide-vue-next'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Financeiro" intro="Previsto, faturável e recebido, sempre separados." tone="mint" :icon="Wallet" empty-title="Ainda não há valores para mostrar" empty-text="Com alunos e aulas cadastrados, você verá a previsão do mês e o total por aluno." stage="Etapa 5" />
</template>
