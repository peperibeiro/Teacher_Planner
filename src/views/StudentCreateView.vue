<script setup lang="ts">
// Temporária: o formulário de cadastro substitui esta tela.
import { UserPlus } from '@lucide/vue'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Novo aluno" intro="Cadastro de um novo aluno." tone="lavender" :icon="UserPlus" empty-title="Tela temporária" empty-text="O formulário de cadastro será implementado em uma próxima tarefa." stage="Etapa 3">
    <RouterLink class="page-link" :to="{ name: 'students' }">Voltar para Alunos</RouterLink>
  </PlaceholderPage>
</template>
