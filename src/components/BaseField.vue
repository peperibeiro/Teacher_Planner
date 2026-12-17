<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ label: string; hint?: string; type?: string; placeholder?: string }>()
const model = defineModel<string>({ default: '' })
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <input :id="id" v-model="model" :type="type ?? 'text'" :placeholder="placeholder" :aria-describedby="hint ? `${id}-h` : undefined" />
    <p v-if="hint" :id="`${id}-h`" class="muted small">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field { display: grid; gap: var(--space-1); }
label { font-weight: 600; font-size: 14px; }
input {
  width: 100%; min-height: 44px; padding: 0 var(--space-3); font: 16px var(--font-ui);
  color: var(--text); background: var(--surface); border: 1px solid var(--green-accent); border-radius: var(--radius-sm);
}
input:focus-visible { box-shadow: var(--focus); }
</style>
