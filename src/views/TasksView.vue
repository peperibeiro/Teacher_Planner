<script setup lang="ts">
import { ListChecks } from 'lucide-vue-next'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Tarefas" intro="Planos para preparar, aulas para avaliar e cancelamentos para resolver." tone="rose" :icon="ListChecks" empty-title="Nenhuma tarefa por enquanto" empty-text="As tarefas surgem a partir das aulas e ficam separadas em atrasadas, pendentes e concluídas." stage="Etapa 4" />
</template>
