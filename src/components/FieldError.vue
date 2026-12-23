<script setup lang="ts">
import { CircleAlert } from '@lucide/vue'

defineProps<{ id: string; text: string }>()
</script>

<template>
  <p :id="id" class="field-error small"><CircleAlert :size="16" aria-hidden="true" /><span>{{ text }}</span></p>
</template>

<style scoped>
.field-error {
  display: flex; align-items: flex-start; gap: var(--space-2); padding: var(--space-1) var(--space-2);
  background: var(--rose); color: var(--text); border-radius: var(--radius-sm); font-weight: 600;
}
.field-error svg { flex: none; margin-top: 3px; }
</style>
