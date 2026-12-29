<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { startClock } from '@/app/clock'
import { navItems } from '@/app/navigation'
import BaseDrawer from '@/components/BaseDrawer.vue'
import ToastHost from '@/components/ToastHost.vue'
import DataState from '@/components/DataState.vue'
import HorizonWarning from '@/features/calendar/HorizonWarning.vue'
import LessonDetailDrawer from '@/features/calendar/LessonDetailDrawer.vue'
import LessonPlanDrawer from '@/features/lessons/LessonPlanDrawer.vue'
import NotificationsPanel from '@/features/notifications/NotificationsPanel.vue'
import ManualTaskDrawer from '@/features/tasks/ManualTaskDrawer.vue'
import TaskDetailDrawer from '@/features/tasks/TaskDetailDrawer.vue'
import TimerAlertBanner from '@/features/timer/TimerAlertBanner.vue'
import { useDataStore } from '@/stores/data'
import { useTimerStore } from '@/stores/timer'
import { useFinanceStore } from '@/stores/finance'
import { useUiStore } from '@/stores/ui'
import BottomNav from './BottomNav.vue'
import SideNav from './SideNav.vue'
import TopBar from './TopBar.vue'

const ui = useUiStore()
const data = useDataStore()
useFinanceStore() // acompanha as aulas desde o início, para lançar as cobranças na conclusão
const more = navItems.filter((n) => !n.primary)
const timer = useTimerStore()
let stopClock: (() => void) | undefined
let stopTimer: (() => void) | undefined
onMounted(() => {
  stopClock = startClock(data.refreshNow)
  stopTimer = timer.init()
  if (data.status === 'idle') data.load()
})
onBeforeUnmount(() => { stopClock?.(); stopTimer?.() })

const openTask = computed(() => (ui.openTaskId ? data.tasksById[ui.openTaskId] ?? null : null))
const openTaskLesson = computed(() => data.allLessons.find((l) => l.id === openTask.value?.lessonId))
const openLesson = computed(() => data.lessons.find((l) => l.id === ui.openLessonId) ?? null)
const openLessonStudent = computed(() => (openLesson.value ? data.studentsById[openLesson.value.studentId] : undefined))
</script>

<template>
  <div class="shell">
    <SideNav class="side-wrap" />
    <div class="main">
      <TopBar />
      <main id="conteudo" tabindex="-1">
        <HorizonWarning />
        <RouterView />
      </main>
    </div>
    <BottomNav />
    <BaseDrawer :open="ui.notificationsOpen" title="Notificações" @close="ui.notificationsOpen = false">
      <DataState :status="data.status" :error="data.error" @retry="data.load()"><NotificationsPanel /></DataState>
    </BaseDrawer>
    <TaskDetailDrawer :task="openTask" :student="openTask?.studentId ? data.studentsById[openTask.studentId] : undefined" :lesson="openTaskLesson" :now="data.now" @close="ui.openTaskId = null" @complete="data.complete" />
    <ManualTaskDrawer />
    <LessonDetailDrawer :lesson="openLesson" :student="openLessonStudent" @close="ui.openLessonId = null" />
    <LessonPlanDrawer :lesson-id="ui.openPlanLessonId" @close="ui.openPlanLessonId = null" />
    <BaseDrawer :open="ui.moreOpen" title="Mais" @close="ui.moreOpen = false">
      <ul class="more">
        <li v-for="item in more" :key="item.name">
          <RouterLink :to="item.path" @click="ui.moreOpen = false">
            <component :is="item.icon" :size="22" aria-hidden="true" />{{ item.label }}
          </RouterLink>
        </li>
      </ul>
    </BaseDrawer>
    <TimerAlertBanner />
    <ToastHost />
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
