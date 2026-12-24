<script setup lang="ts">
import { computed, useId } from 'vue'
import FieldError from './FieldError.vue'

const props = defineProps<{ label: string; hint?: string; error?: string; placeholder?: string; rows?: number }>()
const model = defineModel<string>({ default: '' })
const id = useId()
const describedBy = computed(() => [props.hint && `${id}-h`, props.error && `${id}-e`].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <textarea
      :id="id" v-model="model" :rows="rows ?? 4" :placeholder="placeholder"
      :aria-invalid="error ? 'true' : undefined" :aria-describedby="describedBy" />
    <p v-if="hint" :id="`${id}-h`" class="muted small">{{ hint }}</p>
    <FieldError v-if="error" :id="`${id}-e`" :text="error" />
  </div>
</template>

<style scoped>
.field { display: grid; gap: var(--space-1); }
label { font-weight: 600; font-size: 14px; }
textarea {
  width: 100%; min-height: 96px; resize: vertical; padding: var(--space-3); font: 16px/1.5 var(--font-ui);
  color: var(--text); background: var(--surface); border: 1px solid var(--field-border); border-radius: var(--radius-sm);
}
textarea[aria-invalid='true'] { border: 2px solid var(--text); }
textarea:focus-visible { box-shadow: var(--focus); }
</style>
