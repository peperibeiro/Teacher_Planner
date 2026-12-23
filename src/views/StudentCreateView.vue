<script setup lang="ts">
import { onMounted } from 'vue'
import DataState from '@/components/DataState.vue'
import StudentForm from '@/features/students/StudentForm.vue'
import { useDataStore } from '@/stores/data'

const data = useDataStore()
onMounted(() => { if (data.status === 'idle') data.load() })
</script>

<template>
  <div class="page">
    <header>
      <RouterLink class="page-link" :to="{ name: 'students' }">Voltar para Alunos</RouterLink>
      <h1>Novo aluno</h1>
      <p class="muted">Preencha o cadastro, confira a prévia e salve.</p>
    </header>
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <StudentForm />
    </DataState>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); max-width: 880px; }
</style>
