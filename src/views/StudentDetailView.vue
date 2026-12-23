<script setup lang="ts">
// Temporária: o perfil completo substitui o conteúdo desta tela.
import { User } from '@lucide/vue'
import StudentRoute from '@/features/students/StudentRoute.vue'
import PlaceholderPage from './PlaceholderPage.vue'

defineProps<{ id: string }>()
</script>

<template>
  <StudentRoute :id="id" v-slot="{ student }">
    <PlaceholderPage :title="student.name" intro="Perfil do aluno." tone="lavender" :icon="User" empty-title="Tela temporária" empty-text="O perfil será implementado em uma próxima tarefa." stage="Etapa 3">
      <RouterLink class="page-link" :to="{ name: 'student-edit', params: { id: student.id } }">Editar aluno</RouterLink>
      <RouterLink class="page-link" :to="{ name: 'students' }">Voltar para Alunos</RouterLink>
    </PlaceholderPage>
  </StudentRoute>
</template>
