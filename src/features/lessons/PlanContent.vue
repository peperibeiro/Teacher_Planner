<script setup lang="ts">
// Leitura de um planejamento ou de uma versão dele.
import { computed } from 'vue'
import { safeLink } from '@/domain/links'
import type { PlanRevision } from '@/domain/types'

const props = defineProps<{ plan: Omit<PlanRevision, 'savedAt'> }>()
const fields = computed(() => ([
  ['Objetivo ou tópico', props.plan.objective], ['Conteúdo', props.plan.content], ['Atividades', props.plan.activities],
  ['Materiais', props.plan.materials], ['Observações', props.plan.notes],
] as const))
const link = computed(() => safeLink(props.plan.link))
</script>

<template>
  <dl>
    <div v-for="[label, value] in fields" :key="label"><dt>{{ label }}</dt><dd>{{ value || '—' }}</dd></div>
    <div>
      <dt>Link</dt>
      <dd><a v-if="link" :href="link" target="_blank" rel="noopener noreferrer">{{ link }}</a><template v-else>—</template></dd>
    </div>
  </dl>
</template>

<style scoped>
dl { display: grid; gap: var(--space-2); margin: 0; }
dt { font-size: 13px; font-weight: 600; color: var(--text-muted); }
dd { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
a { color: var(--primary-strong); }
</style>
