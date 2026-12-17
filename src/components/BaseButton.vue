<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'ghost'; type?: 'button' | 'submit' }>(), {
  variant: 'primary', type: 'button',
})
</script>

<template>
  <button :type="type" class="btn" :class="`btn--${variant}`"><slot /></button>
</template>

<style scoped>
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: 44px; padding: 0 var(--space-5); border-radius: 999px; border: 1px solid transparent;
  font: 600 15px var(--font-ui); cursor: pointer; transition: background 0.15s;
}
.btn--primary { background: var(--green); color: #fff; }
.btn--primary:hover { background: var(--green-dark); }
.btn--secondary { background: var(--surface); color: var(--text); border-color: var(--green-accent); }
.btn--secondary:hover { background: var(--mint); }
.btn--ghost { background: transparent; color: var(--green); }
.btn--ghost:hover { background: var(--mint); }
</style>
