<script setup lang="ts">
import { CalendarDays } from 'lucide-vue-next'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Calendário" intro="Mês, semana e dia, com filtro por aluno." tone="sky" :icon="CalendarDays" empty-title="Sua agenda aparece aqui" empty-text="Quando as aulas forem cadastradas, você verá o calendário mensal e o planner de 30 em 30 minutos." stage="Etapa 2" />
</template>
