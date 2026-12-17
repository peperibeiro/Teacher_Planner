<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CalendarCheck, ListChecks, Wallet } from 'lucide-vue-next'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import LoadingState from '@/components/LoadingState.vue'
import { colorOf, getHomeDemo } from '@/services/demoService'
import { brl } from '@/utils/format'

type Demo = Awaited<ReturnType<typeof getHomeDemo>>
const data = ref<Demo | null>(null)
onMounted(async () => { data.value = await getHomeDemo() })
</script>

<template>
  <div class="page">
    <BaseCard tone="mint" class="banner">
      <h1>Um passo de cada vez</h1>
      <p>Esta é a base visual. Agenda, alunos e tarefas chegam nas próximas etapas.</p>
      <svg class="orn" viewBox="0 0 200 80" aria-hidden="true" fill="none" stroke="var(--green-accent)" stroke-width="2" stroke-linecap="round">
        <path d="M4 60c30-30 50 10 80-12s50-20 110-30" /><circle cx="150" cy="22" r="9" /><path d="M20 72h60" />
      </svg>
    </BaseCard>

    <LoadingState v-if="!data" :lines="4" />
    <template v-else>
      <div class="stats">
        <BaseCard tone="lavender"><CalendarCheck :size="22" aria-hidden="true" /><p class="num tabular">{{ data.summary.lessonsToday }}</p><p class="small">aulas hoje</p></BaseCard>
        <BaseCard tone="rose"><ListChecks :size="22" aria-hidden="true" /><p class="num tabular">{{ data.summary.pendingTasks }}</p><p class="small">tarefas pendentes</p></BaseCard>
        <BaseCard tone="sky"><Wallet :size="22" aria-hidden="true" /><p class="num tabular">{{ brl(data.summary.forecast) }}</p><p class="small">previsto no mês (exemplo)</p></BaseCard>
      </div>

      <BaseCard>
        <div class="row-head"><h2>Hoje</h2><BaseBadge tone="neutral">Dados de exemplo</BaseBadge></div>
        <ul class="lessons">
          <li v-for="l in data.lessons" :key="l.id">
            <span class="time tabular">{{ l.time }}</span>
            <BaseAvatar :name="l.student" :strong="colorOf(l.colorKey).strong" :soft="colorOf(l.colorKey).soft" />
            <span class="who"><strong>{{ l.student }}</strong><span class="muted small">{{ l.duration }}</span></span>
            <BaseBadge :tone="l.kind === 'Reposição' ? 'lavender' : 'mint'">{{ l.kind }}</BaseBadge>
          </li>
        </ul>
        <BaseButton variant="ghost">Ver agenda completa</BaseButton>
      </BaseCard>
    </template>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-5); }
.banner { position: relative; overflow: hidden; display: grid; gap: var(--space-2); padding-block: var(--space-6); }
.banner p { max-width: 46ch; }
.orn { position: absolute; right: var(--space-4); bottom: var(--space-3); width: 200px; opacity: 0.6; }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-4); }
.num { font: 32px var(--font-display); line-height: 1.1; margin-top: var(--space-2); overflow-wrap: anywhere; }
.row-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
.lessons { list-style: none; margin: var(--space-4) 0; padding: 0; display: grid; gap: var(--space-3); }
.lessons li { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); }
.time { width: 48px; flex: none; font-weight: 600; }
.who { display: grid; min-width: 0; flex: 1; }
@media (max-width: 767px) {
  .stats { grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
  .orn { display: none; }
  .banner { padding-block: var(--space-5); }
}
@media (min-width: 768px) and (max-width: 1023px) { .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
