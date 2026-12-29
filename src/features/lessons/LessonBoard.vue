<script setup lang="ts">
// Quadro de acompanhamento: somente leitura. Os cartões mudam de coluna quando a aula ou o planejamento mudam.
import { reactive } from 'vue'
import { BOARD_COLUMNS, type Board, type BoardColumn } from '@/domain/lessonPlan'
import LessonCard from './LessonCard.vue'

defineProps<{ board: Board }>()

const PAGE = 6
const limit = reactive<Record<BoardColumn, number>>({ pending: PAGE, planned: PAGE, completed: PAGE, cancelled: PAGE, rescheduled: PAGE })
const columns: Record<BoardColumn, { label: string; tone: string; empty: string }> = {
  pending: { label: 'Planejamento pendente', tone: 'var(--rose)', empty: 'Nenhuma aula esperando preparo.' },
  planned: { label: 'Planejamento concluído', tone: 'var(--mint)', empty: 'Anexe o link a um planejamento para vê-lo aqui.' },
  completed: { label: 'Aula concluída', tone: 'var(--sky)', empty: 'Nenhuma aula concluída.' },
  cancelled: { label: 'Aula cancelada', tone: 'var(--surface-muted)', empty: 'Nenhuma aula cancelada ou com falta.' },
  rescheduled: { label: 'Aula reagendada', tone: 'var(--lavender)', empty: 'Nenhuma aula reagendada.' },
}
</script>

<template>
  <div class="board" role="region" aria-label="Quadro de acompanhamento" tabindex="0">
    <section v-for="key in BOARD_COLUMNS" :key="key" class="column" :aria-label="columns[key].label" :data-column="key">
      <h3 :style="{ background: columns[key].tone }">{{ columns[key].label }} <span class="tabular">{{ board[key].length }}</span></h3>
      <p v-if="!board[key].length" class="muted small">{{ columns[key].empty }}</p>
      <LessonCard v-for="card in board[key].slice(0, limit[key])" :key="card.lesson.id" :card="card" />
      <button v-if="board[key].length > limit[key]" type="button" @click="limit[key] += PAGE * 2">Mostrar mais ({{ board[key].length - limit[key] }})</button>
    </section>
  </div>
</template>

<style scoped>
.board { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(200px, 1fr); gap: var(--space-3); overflow-x: auto; padding-bottom: var(--space-3); scroll-snap-type: x proximity; }
.column { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: var(--space-2); scroll-snap-align: start; }
h3 { display: flex; justify-content: space-between; align-items: center; gap: var(--space-2); margin: 0; min-height: 56px; padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); font-size: 14px; font-family: var(--font-ui); }
p { margin: 0; padding: var(--space-2); }
button { min-height: 44px; border: 1px dashed var(--field-border); border-radius: var(--radius-sm); background: transparent; color: var(--text); font: 600 13px var(--font-ui); cursor: pointer; }
@media (max-width: 767px) { .board { grid-auto-columns: 84%; } }
@media (min-width: 1360px) { .board { grid-auto-columns: minmax(0, 1fr); } }
</style>
