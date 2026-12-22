<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import EmptyState from '@/components/EmptyState.vue'
import { sortPending } from '@/domain/tasks'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import TaskList from './TaskList.vue'

const data = useDataStore()
const ui = useUiStore()
const MAX = 5
const pending = computed(() => sortPending(data.tasks, data.now))
</script>

<template>
  <div class="panel">
    <header class="head">
      <h2 id="tasks-title">Tarefas</h2>
      <BaseBadge v-if="data.summary.urgentTasks > 0" tone="rose">{{ data.summary.urgentTasks }} urgentes</BaseBadge>
    </header>
    <EmptyState v-if="pending.length === 0" title="Tudo em dia" text="Não há tarefas pendentes agora." />
    <template v-else>
      <TaskList :tasks="pending.slice(0, MAX)" :students-by-id="data.studentsById" :now="data.now" @open="ui.openTaskId = $event" @complete="data.complete" />
      <RouterLink class="all" to="/tarefas">Ver todas ({{ pending.length }} pendentes)</RouterLink>
    </template>
  </div>
</template>

<style scoped>
.panel { display: grid; gap: var(--space-3); align-content: start; }
.head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
.all { justify-self: start; display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; color: var(--primary-strong); }
</style>
