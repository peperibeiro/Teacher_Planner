<script setup lang="ts">
import { computed, useId } from 'vue'
import FieldError from './FieldError.vue'

const props = defineProps<{ label: string; hint?: string; error?: string; type?: string; placeholder?: string; min?: string }>()
const model = defineModel<string>({ default: '' })
const id = useId()
const describedBy = computed(() => [props.hint && `${id}-h`, props.error && `${id}-e`].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <input
      :id="id" v-model="model" :type="type ?? 'text'" :placeholder="placeholder" :min="min"
      :aria-invalid="error ? 'true' : undefined" :aria-describedby="describedBy" />
    <p v-if="hint" :id="`${id}-h`" class="muted small">{{ hint }}</p>
    <FieldError v-if="error" :id="`${id}-e`" :text="error" />
  </div>
</template>

<style scoped>
.field { display: grid; gap: var(--space-1); }
label { font-weight: 600; font-size: 14px; }
input {
  width: 100%; min-height: 44px; padding: 0 var(--space-3); font: 16px var(--font-ui);
  color: var(--text); background: var(--surface); border: 1px solid var(--field-border); border-radius: var(--radius-sm);
}
input[aria-invalid='true'] { border: 2px solid var(--text); }
input:focus-visible { box-shadow: var(--focus); }
</style>
