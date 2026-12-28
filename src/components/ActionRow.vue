<script setup lang="ts">
// Ação em linha compacta: ícone à esquerda, texto e seta. Com `href` abre em nova aba; com `to`, navega no app.
import { ChevronRight } from '@lucide/vue'
import type { Component } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

withDefaults(defineProps<{ icon: Component; danger?: boolean; href?: string; to?: RouteLocationRaw }>(), {
  danger: false, href: undefined, to: undefined,
})
</script>

<template>
  <component
    :is="to ? RouterLink : href ? 'a' : 'button'" class="row" :class="{ 'row--danger': danger }"
    v-bind="to ? { to } : href ? { href, target: '_blank', rel: 'noopener noreferrer' } : { type: 'button' }">
    <span class="icon"><component :is="icon" :size="18" aria-hidden="true" /></span>
    <span class="label"><slot /></span>
    <ChevronRight class="chevron" :size="18" aria-hidden="true" />
  </component>
</template>

<style scoped>
.row {
  display: flex; align-items: center; gap: var(--space-3); justify-self: stretch; width: 100%; min-height: 48px;
  padding: var(--space-1) var(--space-3) var(--space-1) var(--space-2); border: 1px solid var(--border); border-radius: 999px;
  background: var(--surface); box-shadow: var(--shadow-sm); color: var(--text); font: 600 14px var(--font-ui);
  text-align: left; text-decoration: none; cursor: pointer; transition: background 0.15s;
}
.row:hover { background: var(--surface-muted); }
.row:focus-visible { border-radius: 999px; }
.icon { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--lavender); color: var(--primary-strong); }
.label { flex: 1; min-width: 0; }
.chevron { flex: none; color: var(--text-muted); }
.row--danger { color: var(--danger); }
.row--danger .icon { background: var(--rose); color: var(--danger); }
</style>
