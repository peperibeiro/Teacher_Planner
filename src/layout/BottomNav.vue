<script setup lang="ts">
import { Ellipsis } from '@lucide/vue'
import { useRoute } from 'vue-router'
import { navCurrent, navItems } from '@/app/navigation'
import { useUiStore } from '@/stores/ui'

const route = useRoute()
const ui = useUiStore()
const primary = navItems.filter((n) => n.primary)
</script>

<template>
  <nav class="bottom" aria-label="Principal">
    <RouterLink
      v-for="item in primary" :key="item.name" :to="item.path"
      :class="{ active: navCurrent(route, item.name) }" :aria-current="navCurrent(route, item.name)">
      <component :is="item.icon" :size="22" aria-hidden="true" />
      <span>{{ item.label }}</span>
    </RouterLink>
    <button type="button" @click="ui.moreOpen = true">
      <Ellipsis :size="22" aria-hidden="true" /><span>Mais</span>
    </button>
  </nav>
</template>

<style scoped>
.bottom {
  position: fixed; z-index: 20; left: var(--space-3); right: var(--space-3);
  bottom: calc(var(--space-3) + env(safe-area-inset-bottom)); display: flex; justify-content: space-between;
  gap: var(--space-1); padding: var(--space-2); background: var(--nav-dark); border-radius: 999px; box-shadow: var(--shadow);
}
a, button {
  flex: 1 1 auto; min-width: 0; min-height: 52px; display: grid; place-items: center; align-content: center; gap: 2px;
  border: 0; border-radius: 999px; background: transparent; color: #fff; font: 500 11px var(--font-ui); text-decoration: none; cursor: pointer;
}
span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
a.active { background: var(--primary); color: var(--on-primary); font-weight: 700; }
a:focus-visible, button:focus-visible { box-shadow: 0 0 0 3px var(--nav-dark), 0 0 0 5px var(--lavender); }
@media (min-width: 768px) { .bottom { display: none; } }
</style>
