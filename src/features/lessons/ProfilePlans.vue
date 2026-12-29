<script setup lang="ts">
// Preparo das próximas aulas no perfil do aluno; o histórico completo fica no menu Aulas.
import { computed } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import { isPlanComplete, planOf, upcomingLessons } from '@/domain/lessonPlan'
import { useDataStore } from '@/stores/data'
import { useUiStore } from '@/stores/ui'
import { shortDateTime } from '@/utils/format'

const props = defineProps<{ studentId: string }>()
const data = useDataStore()
const ui = useUiStore()
const rows = computed(() => upcomingLessons(data.lessons, data.now)
  .filter((l) => l.studentId === props.studentId).slice(0, 4)
  .map((lesson) => ({ lesson, plan: planOf(data.lessonPlans, lesson.id) })))
</script>

<template>
  <BaseCard as="section">
    <h2>Planejamento das aulas</h2>
    <p v-if="!rows.length" class="muted small">Nenhuma aula futura agendada.</p>
    <ul>
      <li v-for="{ lesson, plan } in rows" :key="lesson.id">
        <div>
          <strong class="tabular">{{ shortDateTime(lesson.start) }}</strong>
          <p class="muted small">{{ isPlanComplete(plan) ? 'Plano pronto' : plan ? 'Rascunho' : 'Sem plano' }}</p>
        </div>
        <BaseButton variant="secondary" :aria-label="`${plan ? 'Ver planejamento' : 'Preparar aula'} de ${shortDateTime(lesson.start)}`" @click="ui.openPlan(lesson.id)">{{ plan ? 'Ver planejamento' : 'Preparar aula' }}</BaseButton>
      </li>
    </ul>
    <RouterLink class="page-link" :to="{ name: 'lessons', query: { aluno: studentId } }">Ver quadro deste aluno</RouterLink>
  </BaseCard>
</template>

<style scoped>
h2 { font-size: 20px; margin-bottom: var(--space-3); }
ul { list-style: none; margin: 0 0 var(--space-3); padding: 0; display: grid; gap: var(--space-2); }
li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); }
p { margin: 0; }
</style>
