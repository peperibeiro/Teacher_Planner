<script setup lang="ts">
import StudentForm from '@/features/students/StudentForm.vue'
import StudentRoute from '@/features/students/StudentRoute.vue'

defineProps<{ id: string }>()
</script>

<template>
  <StudentRoute :id="id" v-slot="{ student }">
    <p v-if="student.archive">
      {{ student.name }} está arquivado. Restaure o aluno para editar.
      <RouterLink class="page-link" :to="{ name: 'student-detail', params: { id: student.id } }">Voltar para o perfil</RouterLink>
    </p>
    <div v-else class="page">
      <header>
        <RouterLink class="page-link" :to="{ name: 'student-detail', params: { id: student.id } }">Voltar para o perfil</RouterLink>
        <h1>Editar {{ student.name }}</h1>
        <p class="muted">As aulas passadas e as que têm histórico não são alteradas.</p>
      </header>
      <StudentForm :key="student.id" :student="student" />
    </div>
  </StudentRoute>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); max-width: 880px; }
</style>
