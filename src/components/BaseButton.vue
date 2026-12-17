<script setup lang="ts">
// Com `href`, renderiza um link que abre em nova aba (usado para Meet e Drive do aluno).
withDefaults(defineProps<{ variant?: 'primary' | 'secondary' | 'ghost'; type?: 'button' | 'submit'; href?: string }>(), {
  variant: 'primary', type: 'button', href: undefined,
})
</script>

<template>
  <a v-if="href" :href="href" target="_blank" rel="noopener noreferrer" class="btn" :class="`btn--${variant}`"><slot /></a>
  <button v-else :type="type" class="btn" :class="`btn--${variant}`"><slot /></button>
</template>

<style scoped>
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2);
  min-height: 44px; padding: 0 var(--space-5); border-radius: 999px; border: 1px solid transparent;
  font: 600 15px var(--font-ui); cursor: pointer; text-decoration: none; transition: background 0.15s;
}
.btn--primary { background: var(--primary); color: var(--on-primary); }
.btn--primary:hover { background: var(--primary-strong); }
.btn--secondary { background: var(--lavender); color: var(--primary-strong); }
.btn--secondary:hover { background: var(--sky); }
.btn--ghost { background: transparent; color: var(--primary-strong); }
.btn--ghost:hover { background: var(--lavender); }
</style>
