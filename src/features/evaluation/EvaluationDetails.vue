<script setup lang="ts">
// Consulta de uma avaliação. Textos opcionais vazios não aparecem.
import { CRITERIA } from '@/domain/evaluation'
import type { LessonEvaluation } from '@/domain/types'
import { contentLabel, evolvedLabel, fieldLabel, ratingLabel, textFields } from './labels'

defineProps<{ evaluation: LessonEvaluation }>()
</script>

<template>
  <dl class="evaluation">
    <div v-for="c in CRITERIA" :key="c"><dt>{{ fieldLabel[c] }}</dt><dd>{{ ratingLabel[evaluation[c]] }}</dd></div>
    <div><dt>{{ fieldLabel.content }}</dt><dd>{{ contentLabel[evaluation.content] }}</dd></div>
    <div><dt>{{ fieldLabel.evolved }}</dt><dd>{{ evolvedLabel(evaluation.evolved) }}</dd></div>
    <template v-for="[key, label] in textFields" :key="key">
      <div v-if="evaluation[key]" class="wide"><dt>{{ label }}</dt><dd class="text">{{ evaluation[key] }}</dd></div>
    </template>
  </dl>
</template>

<style scoped>
.evaluation { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); margin: 0; justify-self: stretch; }
dt { font-size: 13px; font-weight: 400; color: var(--text-muted); }
dd { margin: 0; font-weight: 600; }
.wide { grid-column: 1 / -1; }
.text { font-weight: 400; white-space: pre-line; overflow-wrap: anywhere; }
</style>
