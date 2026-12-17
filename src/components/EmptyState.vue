<script setup lang="ts">
defineProps<{ title: string; text: string }>()
</script>

<template>
  <div class="empty">
    <div class="orn" aria-hidden="true">
      <svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="14" y="10" width="30" height="42" rx="4" />
        <path d="M22 22h14M22 30h14M22 38h8" />
        <path d="m40 50 14-22 4 3-14 22-6 1z" />
      </svg>
    </div>
    <h3>{{ title }}</h3>
    <p class="muted">{{ text }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty { display: grid; justify-items: center; gap: var(--space-2); padding: var(--space-6) var(--space-4); text-align: center; }
.empty p { max-width: 42ch; }
.orn { color: var(--primary-soft); margin-bottom: var(--space-2); }
.empty :slotted(.btn) { margin-top: var(--space-3); }
</style>
