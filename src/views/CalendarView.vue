<script setup lang="ts">
import { CalendarDays } from '@lucide/vue'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Calendário" intro="Mês, semana e dia, com filtro por aluno." tone="sky" :icon="CalendarDays" empty-title="Sua agenda aparece aqui" empty-text="A visão mensal e o planner já aparecem no Início. Aqui virão mês, semana e dia com filtro por aluno." stage="Etapa 2" />
</template>
