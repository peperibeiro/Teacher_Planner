<script setup lang="ts">
import StudentProfile from '@/features/students/StudentProfile.vue'
import StudentRoute from '@/features/students/StudentRoute.vue'

defineProps<{ id: string }>()
</script>

<template>
  <StudentRoute :id="id" v-slot="{ student }">
    <!-- `key`: trocar de aluno começa sem aviso nem painel aberto do anterior. -->
    <StudentProfile :key="student.id" :student="student" />
  </StudentRoute>
</template>
