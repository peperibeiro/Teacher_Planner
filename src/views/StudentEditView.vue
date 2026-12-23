<script setup lang="ts">
// Temporária: o formulário de edição substitui o conteúdo desta tela.
import { UserPen } from '@lucide/vue'
import StudentRoute from '@/features/students/StudentRoute.vue'
import PlaceholderPage from './PlaceholderPage.vue'

defineProps<{ id: string }>()
</script>

<template>
  <StudentRoute :id="id" v-slot="{ student }">
    <PlaceholderPage :title="`Editar ${student.name}`" intro="Edição do cadastro." tone="lavender" :icon="UserPen" empty-title="Tela temporária" empty-text="O formulário de edição será implementado em uma próxima tarefa." stage="Etapa 3">
      <RouterLink class="page-link" :to="{ name: 'student-detail', params: { id: student.id } }">Voltar para o perfil</RouterLink>
    </PlaceholderPage>
  </StudentRoute>
</template>
