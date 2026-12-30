<script setup lang="ts">
import { ListChecks, Plus } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import BaseCard from '@/components/BaseCard.vue'
import DataState from '@/components/DataState.vue'
import EmptyState from '@/components/EmptyState.vue'
import { categoryOf, filterTasks, type TaskOrder } from '@/domain/taskFilters'
import { sortPending } from '@/domain/tasks'
import type { Task, TaskStatus } from '@/domain/types'
import TaskList from '@/features/tasks/TaskList.vue'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'

const data = useDataStore()
const ui = useUiStore()
onMounted(() => {
  if (data.status === 'idle') data.load()
  else if (data.status === 'ready') { data.refreshNow(); data.syncPreparation() }
})

const category = ref('')
const studentId = ref('')
const order = ref<TaskOrder>('priority')
const categoryOptions = computed(() => [
  { value: '', label: 'Todas' },
  ...[...new Set(data.tasks.map(categoryOf))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((c) => ({ value: c, label: c })),
])
const studentOptions = computed(() => [{ value: '', label: 'Todos' }, ...data.students.map((s) => ({ value: s.id, label: s.name }))])
const orderOptions = [{ value: 'priority', label: 'Prioridade' }, { value: 'date', label: 'Data da tarefa' }, { value: 'deadline', label: 'Prazo' }]
const filtered = computed(() => filterTasks(data.tasks, { category: category.value, studentId: studentId.value, order: 'priority' }))

const tab = ref<TaskStatus>('pending')
const tabs: { key: TaskStatus; label: string; empty: string }[] = [
  { key: 'pending', label: 'Pendentes', empty: 'Nenhuma tarefa pendente. Bom trabalho!' },
  { key: 'done', label: 'Concluídas', empty: 'Nenhuma tarefa concluída ainda.' },
  { key: 'cancelled', label: 'Canceladas', empty: 'Nenhuma tarefa cancelada.' },
]
const count = (s: TaskStatus) => filtered.value.filter((t) => t.status === s).length
const shown = computed<Task[]>(() => {
  const byDate = (t: Task) => (t.completedAt ?? t.dueAt).getTime()
  const list = tab.value === 'pending' ? sortPending(filtered.value, data.now) : filtered.value.filter((t) => t.status === tab.value).sort((a, b) => byDate(b) - byDate(a))
  return order.value === 'priority' ? list : filterTasks(list, { category: '', studentId: '', order: order.value })
})
</script>

<template>
  <div class="page">
    <header class="head">
      <span class="chip"><ListChecks :size="24" aria-hidden="true" /></span>
      <div><h1>Tarefas</h1><p class="muted">Suas anotações, planos para preparar, aulas para avaliar e cancelamentos.</p></div>
      <BaseButton v-if="data.status === 'ready'" class="new" @click="ui.openTaskForm()"><Plus :size="18" aria-hidden="true" />Nova tarefa</BaseButton>
    </header>
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <BaseCard>
        <div class="tabs" role="group" aria-label="Filtrar tarefas por estado">
          <button v-for="t in tabs" :key="t.key" type="button" :aria-pressed="tab === t.key" :class="{ on: tab === t.key }" @click="tab = t.key">
            {{ t.label }} <span class="tabular">({{ count(t.key) }})</span>
          </button>
        </div>
        <div class="filters">
          <BaseSelect v-model="category" label="Categoria" :options="categoryOptions" />
          <BaseSelect v-model="studentId" label="Aluno" :options="studentOptions" />
          <BaseSelect v-model="order" label="Ordenar por" :options="orderOptions" />
        </div>
        <EmptyState v-if="shown.length === 0" :title="tabs.find((t) => t.key === tab)!.empty" text="Crie uma tarefa ou ajuste os filtros. As preparações surgem a partir das aulas." />
        <TaskList v-else :tasks="shown" :students-by-id="data.studentsById" :now="data.now" @open="ui.openTaskId = $event" @complete="data.complete" />
      </BaseCard>
    </DataState>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.head { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; }
.new { margin-left: auto; }
.filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr)); gap: var(--space-3); margin-bottom: var(--space-4); }
.chip { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: var(--radius); background: var(--rose); color: var(--text); }
.tabs { display: flex; gap: var(--space-2); flex-wrap: wrap; margin-bottom: var(--space-4); }
.tabs button { min-height: 44px; padding: 0 var(--space-4); border: 0; border-radius: 999px; background: var(--surface-muted); color: var(--text); font: 600 14px var(--font-ui); cursor: pointer; }
.tabs button.on { background: var(--primary); color: var(--on-primary); }
</style>
