<script setup lang="ts">
import { Users } from '@lucide/vue'
import PlaceholderPage from './PlaceholderPage.vue'
</script>

<template>
  <PlaceholderPage title="Alunos" intro="Cadastro, busca e perfil de cada aluno." tone="lavender" :icon="Users" empty-title="Cadastre seu primeiro aluno" empty-text="Nível, objetivo, cor, valor por aula e dias de estudo ficam reunidos no perfil." stage="Etapa 3">
    <RouterLink class="page-link" :to="{ name: 'student-create' }">Cadastrar aluno</RouterLink>
  </PlaceholderPage>
</template>
