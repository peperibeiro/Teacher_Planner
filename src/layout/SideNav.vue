<script setup lang="ts">
import { navItems } from '@/app/navigation'
</script>

<template>
  <nav class="side" aria-label="Principal">
    <div class="logo"><span class="logo-mark">Caderno</span><span class="logo-sub">de aulas</span></div>
    <ul>
      <li v-for="item in navItems" :key="item.name">
        <RouterLink :to="item.path" :title="item.label">
          <component :is="item.icon" :size="22" aria-hidden="true" />
          <span class="label">{{ item.label }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.side { background: var(--green-dark); color: #fff; padding: var(--space-5) var(--space-3); position: sticky; top: 0; height: 100dvh; }
.logo { display: grid; padding: var(--space-3) var(--space-3) var(--space-5); line-height: 1.1; }
.logo-mark { font: 28px var(--font-display); }
.logo-sub { font-size: 13px; opacity: 0.85; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); }
a { display: flex; align-items: center; gap: var(--space-3); min-height: 48px; padding: 0 var(--space-3); border-radius: var(--radius-sm); color: #fff; text-decoration: none; font-weight: 500; }
a:hover { background: rgb(255 255 255 / 12%); }
a.router-link-exact-active { background: var(--surface); color: var(--green-dark); font-weight: 600; }
a:focus-visible { box-shadow: 0 0 0 3px var(--green-dark), 0 0 0 5px #fff; }
@media (max-width: 1199px) {
  .logo-sub, .label { display: none; }
  .logo { justify-items: center; padding-inline: 0; }
  .logo-mark { font-size: 15px; }
  a { justify-content: center; padding: 0; }
}
</style>
