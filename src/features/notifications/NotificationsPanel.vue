<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import EmptyState from '@/components/EmptyState.vue'
import { splitNotifications } from '@/domain/notifications'
import type { AppNotification } from '@/domain/types'
import { typeInfo } from '@/features/tasks/labels'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { shortDateTime } from '@/utils/format'

const data = useDataStore()
const ui = useUiStore()
const groups = computed(() => splitNotifications(data.notifications))
const task = (n: AppNotification) => data.tasksById[n.taskId]
function openTask(n: AppNotification) {
  data.markNotificationRead(n.id)
  ui.notificationsOpen = false
  ui.openTaskId = n.taskId
}
</script>

<template>
  <EmptyState v-if="data.notifications.length === 0" title="Sem notificações" text="Quando houver novidades sobre suas tarefas, elas aparecem aqui." />
  <div v-else class="panel">
    <BaseButton v-if="data.unread > 0" variant="secondary" @click="data.markAllNotificationsRead()">Marcar todas como visualizadas</BaseButton>
    <template v-for="g in [{ key: 'unread', title: 'Novas', items: groups.unread }, { key: 'read', title: 'Visualizadas', items: groups.read }]" :key="g.key">
      <section :aria-labelledby="`n-${g.key}`">
        <h3 :id="`n-${g.key}`">{{ g.title }} ({{ g.items.length }})</h3>
        <p v-if="g.items.length === 0" class="muted small">Nenhuma notificação {{ g.key === 'unread' ? 'nova' : 'visualizada' }}.</p>
        <ul v-else class="list">
          <li v-for="n in g.items" :key="n.id" class="item" :class="{ unread: !n.read }">
            <div class="meta">
              <BaseBadge tone="lavender">{{ task(n) ? typeInfo[task(n)!.type].label : 'Tarefa' }}</BaseBadge>
              <span class="muted small tabular">{{ shortDateTime(n.createdAt) }}</span>
            </div>
            <p class="who small"><strong>{{ data.studentsById[task(n)?.studentId ?? '']?.name }}</strong></p>
            <p class="small">{{ task(n)?.description }}</p>
            <div class="actions">
              <BaseButton variant="ghost" @click="openTask(n)">Ver tarefa</BaseButton>
              <BaseButton v-if="!n.read" variant="ghost" @click="data.markNotificationRead(n.id)">Marcar como visualizada</BaseButton>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.panel { display: grid; gap: var(--space-4); }
section { display: grid; gap: var(--space-2); }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
.item { display: grid; gap: var(--space-1); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); }
.item.unread { background: var(--surface); box-shadow: inset 4px 0 0 var(--primary-soft), var(--shadow-sm); }
.meta { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap; }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-1); margin-top: var(--space-1); }
.actions :deep(.btn) { padding: 0 var(--space-3); }
</style>
