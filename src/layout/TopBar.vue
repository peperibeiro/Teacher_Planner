<script setup lang="ts">
import { Bell } from '@lucide/vue'
import { computed } from 'vue'
import { toSP } from '@/domain/time'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { greeting, longDate } from '@/utils/format'

const ui = useUiStore()
const data = useDataStore()
const hello = computed(() => `${greeting(toSP(data.now).getHours())}${data.teacherName ? `, ${data.teacherName}` : ''}`)
const label = computed(() => (data.unread > 0 ? `Notificações, ${data.unread} novas` : 'Notificações'))
</script>

<template>
  <header class="top">
    <div>
      <p class="hello">{{ hello }}</p>
      <p class="muted small date">{{ longDate(data.now) }}</p>
    </div>
    <button type="button" class="bell" data-testid="bell" :aria-label="label" @click="ui.notificationsOpen = true">
      <Bell :size="22" aria-hidden="true" /><span v-if="data.unread > 0" class="dot" aria-hidden="true" />
    </button>
  </header>
</template>

<style scoped>
.top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); margin-bottom: var(--space-5); }
.hello { font: 24px var(--font-display); }
.date::first-letter { text-transform: uppercase; }
.bell { position: relative; flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; border: 0; background: var(--surface); box-shadow: var(--shadow-sm); color: var(--text); cursor: pointer; }
.bell:hover { background: var(--lavender); }
.dot { position: absolute; top: 11px; right: 12px; width: 9px; height: 9px; border-radius: 50%; background: var(--primary-soft); border: 2px solid var(--surface); }
@media (max-width: 767px) { .hello { font-size: 20px; } .top { margin-bottom: var(--space-4); } }
</style>
