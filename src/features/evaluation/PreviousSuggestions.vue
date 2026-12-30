<script setup lang="ts">
// Lê a avaliação da aula anterior na hora; nada é copiado para esta aula.
import { computed } from 'vue'
import { previousSuggestions } from '@/domain/evaluation'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'

const props = defineProps<{ lesson: Lesson }>()
const data = useDataStore()
const found = computed(() => previousSuggestions(data.lessons, data.evaluations, props.lesson, data.now))
</script>

<template>
  <section v-if="found" class="suggestions" aria-label="Sugestões da aula anterior">
    <h3>Sugestões da aula anterior</h3>
    <p class="muted small tabular">Aula de {{ shortDateTime(found.lesson.start) }}</p>
    <p class="text">{{ found.text }}</p>
  </section>
</template>

<style scoped>
.suggestions { display: grid; gap: var(--space-1); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
h3 { margin: 0; font-size: 15px; }
p { margin: 0; }
.text { white-space: pre-line; overflow-wrap: anywhere; }
</style>
