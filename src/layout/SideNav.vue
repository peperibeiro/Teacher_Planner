<script setup lang="ts">
import { useRoute } from 'vue-router'
import { navCurrent, navItems } from '@/app/navigation'

const route = useRoute()
</script>

<template>
  <nav class="side" aria-label="Principal">
    <div class="logo"><span class="logo-mark">Caderno</span><span class="logo-sub">de aulas</span></div>
    <ul>
      <li v-for="item in navItems" :key="item.name">
        <RouterLink
          :to="item.path" :title="item.label"
          :class="{ active: navCurrent(route, item.name) }" :aria-current="navCurrent(route, item.name)">
          <component :is="item.icon" :size="22" aria-hidden="true" />
          <span class="label">{{ item.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.side { background: var(--surface); color: var(--text); box-shadow: var(--shadow); padding: var(--space-5) var(--space-3); position: sticky; top: 0; height: 100dvh; }
.logo { display: grid; padding: var(--space-3) var(--space-3) var(--space-5); line-height: 1.1; }
.logo-mark { font: 28px var(--font-display); color: var(--primary-strong); }
.logo-sub { font-size: 13px; color: var(--text-muted); }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); }
a { display: flex; align-items: center; gap: var(--space-3); min-height: 48px; padding: 0 var(--space-3); border-radius: var(--radius-sm); color: var(--text-muted); text-decoration: none; font-weight: 500; }
a:hover { background: var(--surface-muted); }
a.active { background: var(--lavender); color: var(--primary-strong); font-weight: 600; }
@media (max-width: 1199px) {
  .logo-sub, .label { display: none; }
  .logo { justify-items: center; padding-inline: 0; }
  .logo-mark { font-size: 15px; }
  a { justify-content: center; padding: 0; }
}
</style>
