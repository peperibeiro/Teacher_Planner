<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { navItems } from '@/app/navigation'
import BaseCard from '@/components/BaseCard.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import LoadingState from '@/components/LoadingState.vue'
import { getNotifications } from '@/services/demoService'
import { useUiStore } from '@/stores/ui'
import type { DemoNotification } from '@/mocks/demo'
import BottomNav from './BottomNav.vue'
import SideNav from './SideNav.vue'
import TopBar from './TopBar.vue'

const ui = useUiStore()
const notifications = ref<DemoNotification[] | null>(null)
const more = navItems.filter((n) => !n.primary)
onMounted(async () => { notifications.value = await getNotifications() })
</script>

<template>
  <div class="shell">
    <SideNav class="side-wrap" />
    <div class="main">
      <TopBar />
      <main id="conteudo" tabindex="-1"><RouterView /></main>
    </div>
    <BottomNav />
    <BaseDrawer :open="ui.notificationsOpen" title="Notificações" @close="ui.notificationsOpen = false">
      <LoadingState v-if="!notifications" />
      <div v-else class="list">
        <BaseCard v-for="n in notifications" :key="n.id" tone="sky" as="article">
          <h3>{{ n.title }}</h3><p class="muted small">{{ n.text }}</p>
        </BaseCard>
      </div>
    </BaseDrawer>
    <BaseDrawer :open="ui.moreOpen" title="Mais" @close="ui.moreOpen = false">
      <ul class="more">
        <li v-for="item in more" :key="item.name">
          <RouterLink :to="item.path" @click="ui.moreOpen = false">
            <component :is="item.icon" :size="22" aria-hidden="true" />{{ item.label }}
          </RouterLink>
        </li>
      </ul>
    </BaseDrawer>
  </div>
</template>

<style scoped>
.shell { min-height: 100dvh; display: grid; grid-template-columns: var(--sidebar-w) minmax(0, 1fr); }
.main { min-width: 0; padding: var(--space-5) var(--space-6) var(--space-7); max-width: 1280px; width: 100%; }
main:focus { outline: none; }
.list, .more { display: grid; gap: var(--space-3); }
.more { list-style: none; margin: 0; padding: 0; }
.more a { display: flex; align-items: center; gap: var(--space-3); min-height: 52px; padding: 0 var(--space-4); border-radius: var(--radius); background: var(--surface); border: 1px solid var(--border); color: var(--text); text-decoration: none; font-weight: 600; }
@media (max-width: 767px) {
  .shell { grid-template-columns: minmax(0, 1fr); }
  .side-wrap { display: none; }
  .main { padding: var(--space-4) var(--space-4) calc(96px + env(safe-area-inset-bottom)); }
}
</style>
