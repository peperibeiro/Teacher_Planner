<script setup lang="ts">
import { useId } from 'vue'
import type { Student } from '@/domain/types'

defineProps<{ students: Student[] }>()
const model = defineModel<string | null>({ default: null })
const id = useId()
</script>

<template>
  <div class="filter">
    <label :for="id">Aluno</label>
    <select :id="id" :value="model ?? ''" @change="model = ($event.target as HTMLSelectElement).value || null">
      <option value="">Todos os alunos</option>
      <option v-for="s in students" :key="s.id" :value="s.id">{{ s.archive ? `${s.name} (arquivado)` : s.name }}</option>
    </select>
  </div>
</template>

<style scoped>
.filter { display: inline-flex; align-items: center; gap: var(--space-2); }
label { font-size: 14px; font-weight: 600; }
select { min-height: 44px; max-width: 100%; padding: 0 var(--space-3); border: 1px solid var(--field-border); border-radius: var(--radius-sm); background: var(--surface); color: var(--text); font: 15px var(--font-ui); }
</style>
