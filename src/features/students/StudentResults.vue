<script setup lang="ts">
// Lista preenchida, lista vazia (nenhum aluno) e busca ou filtro sem resultado.
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import type { DateKey } from '@/domain/dateKey'
import type { Student } from '@/domain/types'
import StudentCard from './StudentCard.vue'

/** `students` é o resultado filtrado; `total` é o número de alunos da visão (cadastrados, ou arquivados). */
defineProps<{ students: readonly Student[]; total: number; today: DateKey; archived?: boolean; hasArchived?: boolean }>()
defineEmits<{ clear: []; pause: [id: string]; resume: [id: string]; restore: [id: string] }>()
</script>

<template>
  <BaseCard v-if="total === 0 && archived">
    <EmptyState title="Nenhum aluno arquivado" text="Alunos arquivados aparecem aqui, com o histórico." />
  </BaseCard>
  <BaseCard v-else-if="total === 0 && hasArchived">
    <EmptyState title="Nenhum aluno ativo ou pausado" text="Os demais estão em Situação: Arquivados.">
      <BaseButton :to="{ name: 'student-create' }">Cadastrar aluno</BaseButton>
    </EmptyState>
  </BaseCard>
  <BaseCard v-else-if="total === 0">
    <EmptyState title="Cadastre seu primeiro aluno" text="Nível, cor, valor por aula e dias de estudo ficam reunidos no perfil.">
      <BaseButton :to="{ name: 'student-create' }">Cadastrar primeiro aluno</BaseButton>
    </EmptyState>
  </BaseCard>
  <template v-else>
    <p class="muted small" role="status">
      {{ students.length === total ? `${total} ${total === 1 ? 'aluno' : 'alunos'}` : `${students.length} de ${total} alunos` }}
    </p>
    <BaseCard v-if="students.length === 0">
      <EmptyState title="Nenhum aluno encontrado" text="Tente outro nome ou outra situação.">
        <BaseButton variant="secondary" @click="$emit('clear')">Limpar busca e filtro</BaseButton>
      </EmptyState>
    </BaseCard>
    <ul v-else class="grid">
      <li v-for="s in students" :key="s.id"><StudentCard :student="s" :today="today" @pause="$emit('pause', $event)" @resume="$emit('resume', $event)" @restore="$emit('restore', $event)" /></li>
    </ul>
  </template>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr)); gap: var(--space-4); margin: 0; padding: 0; list-style: none; }
.grid li { min-width: 0; }
</style>
