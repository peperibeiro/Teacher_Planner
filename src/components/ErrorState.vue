<script setup lang="ts">
import { TriangleAlert } from '@lucide/vue'

withDefaults(defineProps<{ title?: string; text?: string }>(), {
  title: 'Não foi possível carregar',
  text: 'Algo deu errado ao buscar as informações. Tente novamente.',
})
</script>

<template>
  <div class="error" role="alert">
    <span class="ico" aria-hidden="true"><TriangleAlert :size="28" /></span>
    <h3>{{ title }}</h3>
    <p class="muted">{{ text }}</p>
    <slot />
  </div>
</template>

<style scoped>
.error { display: grid; justify-items: center; gap: var(--space-2); padding: var(--space-6) var(--space-4); text-align: center; }
.error p { max-width: 42ch; }
.ico { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: var(--rose); color: var(--text); margin-bottom: var(--space-2); }
.error :slotted(.btn) { margin-top: var(--space-3); }
</style>
