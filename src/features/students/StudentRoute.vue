<script setup lang="ts">
// Base comum do perfil e da edição: espera os dados, procura o aluno da URL e trata o id inexistente.
import { computed, onMounted } from 'vue'
import BaseCard from '@/components/BaseCard.vue'
import DataState from '@/components/DataState.vue'
import EmptyState from '@/components/EmptyState.vue'
import type { Student } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { findStudent } from './findStudent'

const props = defineProps<{ id: string }>()
defineSlots<{ default(props: { student: Student }): unknown }>()

const data = useDataStore()
onMounted(() => { if (data.status === 'idle') data.load() })
const student = computed(() => findStudent(data.studentsById, props.id))
</script>

<template>
  <DataState :status="data.status" :error="data.error" @retry="data.load()">
    <slot v-if="student" :student="student" />
    <BaseCard v-else>
      <EmptyState title="Aluno não encontrado" text="O endereço não corresponde a nenhum aluno cadastrado.">
        <RouterLink class="page-link" :to="{ name: 'students' }">Voltar para Alunos</RouterLink>
      </EmptyState>
    </BaseCard>
  </DataState>
</template>
