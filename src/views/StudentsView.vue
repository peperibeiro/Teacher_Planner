<script setup lang="ts">
import { UserPlus, Users } from '@lucide/vue'
import { computed, onMounted, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import DataState from '@/components/DataState.vue'
import { dayKey } from '@/domain/calendar'
import { listStudents, type NameOrder, type StatusFilter } from '@/domain/studentList'
import StudentArchiveDrawer from '@/features/students/StudentArchiveDrawer.vue'
import StudentResults from '@/features/students/StudentResults.vue'
import StudentStatusDrawer from '@/features/students/StudentStatusDrawer.vue'
import type { StatusAction } from '@/domain/studentStatus'
import { useDataStore } from '@/stores/data'

const data = useDataStore()
onMounted(() => { if (data.status === 'idle') data.load() })

const query = ref('')
const status = ref<StatusFilter>('all')
const order = ref<NameOrder>('asc')
const statusOptions = [{ value: 'all', label: 'Todos' }, { value: 'active', label: 'Ativos' }, { value: 'paused', label: 'Pausados' }, { value: 'archived', label: 'Arquivados' }]
const orderOptions = [{ value: 'asc', label: 'Nome A–Z' }, { value: 'desc', label: 'Nome Z–A' }]

const shown = computed(() => listStudents(data.students, { query: query.value, status: status.value, order: order.value }))
const archivedView = computed(() => status.value === 'archived')
const total = computed(() => data.students.filter((s) => !!s.archive === archivedView.value).length)
const restoring = ref<string | null>(null)
const today = computed(() => dayKey(data.now))
// Pausa e reativação: o diálogo abre para um aluno por vez; a confirmação volta como mensagem na lista.
const dialog = ref<{ mode: StatusAction; id: string } | null>(null)
const notice = ref('')
function onDone(message: string) {
  notice.value = message
  dialog.value = null
  restoring.value = null
}
function clear() {
  query.value = ''
  status.value = 'all'
}
</script>

<template>
  <div class="page">
    <header class="head">
      <span class="chip"><Users :size="24" aria-hidden="true" /></span>
      <div class="title"><h1>Alunos</h1><p class="muted">Encontre um aluno e consulte horários e valor da aula.</p></div>
      <BaseButton class="new" :to="{ name: 'student-create' }"><UserPlus :size="18" aria-hidden="true" />Cadastrar aluno</BaseButton>
    </header>
    <p v-if="notice" class="notice" role="status">
      <span>{{ notice }}</span>
      <button type="button" class="dismiss" @click="notice = ''">Fechar aviso</button>
    </p>
    <DataState :status="data.status" :error="data.error" @retry="data.load()">
      <div v-if="data.students.length > 0" class="tools" role="search">
        <BaseField v-model="query" label="Buscar por nome" type="search" placeholder="Digite o nome" />
        <BaseSelect v-model="status" label="Situação" :options="statusOptions" />
        <BaseSelect v-model="order" label="Ordenação" :options="orderOptions" />
      </div>
      <StudentResults :students="shown" :total="total" :archived="archivedView" :has-archived="data.students.some((s) => !!s.archive)" :today="today" @clear="clear" @pause="dialog = { mode: 'pause', id: $event }" @resume="dialog = { mode: 'resume', id: $event }" @restore="restoring = $event" />
    </DataState>
    <StudentStatusDrawer :mode="dialog?.mode ?? 'pause'" :student-id="dialog?.id ?? null" @close="dialog = null" @done="onDone" />
    <StudentArchiveDrawer mode="restore" :student-id="restoring" @close="restoring = null" @done="onDone" />
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); grid-template-columns: minmax(0, 1fr); }
.head { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-4); }
.chip { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: var(--radius); background: var(--lavender); color: var(--primary-strong); }
.title { flex: 1 1 220px; min-width: 0; }
.notice { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3); margin: 0; padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm); background: var(--mint); }
.notice span { flex: 1 1 240px; overflow-wrap: anywhere; }
.dismiss { min-height: 44px; padding: 0 var(--space-3); border: 0; border-radius: 999px; background: transparent; color: var(--primary-strong); font: 600 14px var(--font-ui); cursor: pointer; }
.tools { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-3); align-items: end; }
@media (max-width: 767px) {
  .tools { grid-template-columns: minmax(0, 1fr); }
  .new { width: 100%; }
}
</style>
