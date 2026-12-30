<script setup lang="ts">
import { Check } from '@lucide/vue'
import { computed } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import { formatKeyBr } from '@/domain/dateKey'
import { categoryOf, taskTiming } from '@/domain/taskFilters'
import { canCompleteManually, taskTag } from '@/domain/tasks'
import type { Student, Task } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { shortDateTime } from '@/utils/format'
import { tagInfo, timingInfo } from './labels'

const props = defineProps<{ task: Task; student?: Student; now: Date }>()
const emit = defineEmits<{ open: [id: string]; complete: [id: string] }>()
const tag = computed(() => taskTag(props.task, props.now))
/** "Atrasada" prevalece; "Urgente" (24 h) continua valendo antes de "Próxima". */
const badge = computed(() => {
  const timing = taskTiming(props.task, props.now)
  return timing === 'overdue' || (timing === 'soon' && tag.value === 'normal') ? timingInfo[timing] : tagInfo[tag.value]
})
const who = computed(() => props.student?.name ?? categoryOf(props.task))
const when = computed(() => {
  const t = props.task
  if (t.type !== 'manual') return `Prazo: ${shortDateTime(t.dueAt)}`
  return t.deadline ? `Prazo: ${formatKeyBr(t.deadline)}` : `Data: ${formatKeyBr(t.date!)}`
})
const color = computed(() => colorOf(props.student?.colorKey ?? ''))
</script>

<template>
  <li class="item" :class="{ urgent: tag === 'urgent', muted: tag === 'cancelled' }">
    <BaseAvatar :name="who" :strong="color.strong" :soft="color.soft" />
    <button type="button" class="open" :aria-label="`Abrir detalhes: ${task.title}, ${who}`" @click="emit('open', task.id)">
      <span class="title">{{ task.title }}</span>
      <span class="muted small">{{ who }}</span>
      <span class="muted small tabular">{{ when }}</span>
    </button>
    <BaseBadge :tone="badge.tone">{{ badge.label }}</BaseBadge>
    <button v-if="task.status === 'pending' && canCompleteManually(task)" type="button" class="done" :aria-label="`Marcar como concluída: ${task.title}, ${who}`" @click="emit('complete', task.id)">
      <Check :size="20" aria-hidden="true" />
    </button>
  </li>
</template>

<style scoped>
.item { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: var(--space-3); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface); box-shadow: var(--shadow-sm); }
.item.urgent { box-shadow: inset 4px 0 0 var(--student-rose-strong), var(--shadow-sm); }
.item.muted .title { text-decoration: line-through; }
.open { display: grid; gap: 1px; min-width: 0; padding: 0; border: 0; background: transparent; color: var(--text); font: inherit; text-align: left; cursor: pointer; min-height: 44px; align-content: center; }
.title { font-weight: 600; overflow-wrap: anywhere; }
.done { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--lavender); color: var(--primary-strong); cursor: pointer; }
.done:hover { background: var(--primary); color: var(--on-primary); }
@media (max-width: 767px) {
  .item { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'av open done' 'av tag tag'; row-gap: var(--space-1); }
  .item > :nth-child(1) { grid-area: av; align-self: start; }
  .open { grid-area: open; }
  .item > :nth-child(3) { grid-area: tag; justify-self: start; }
  .done { grid-area: done; }
}
</style>
