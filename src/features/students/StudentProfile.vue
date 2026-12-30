<script setup lang="ts">
// Perfil individual em duas abas: visão geral (cadastro) e análise (calendário, frequência, níveis e avaliações).
import { isBillingOn } from '@/domain/billing'
import { Archive, ArchiveRestore, ArrowLeft, CircleCheck, CirclePause, FolderOpen, Pause, Pencil, Play, Video } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import { dayKey } from '@/domain/calendar'
import { formatKeyBr } from '@/domain/dateKey'
import { formatCents } from '@/domain/money'
import type { StatusAction } from '@/domain/studentStatus'
import type { Student } from '@/domain/types'
import ProfilePlans from '@/features/lessons/ProfilePlans.vue'
import StudentAnalysis from './analysis/StudentAnalysis.vue'
import { colorOf } from '@/services/demoService'
import { absenceLabels } from './labels'
import StudentArchiveDrawer from './StudentArchiveDrawer.vue'
import StudentStatusDrawer from './StudentStatusDrawer.vue'
import type { ArchiveMode } from './useArchiveDialog'
import { useStudentProfile } from './useStudentProfile'

const props = defineProps<{ student: Student }>()
const p = useStudentProfile(() => props.student)
const color = computed(() => colorOf(props.student.colorKey))
const edit = computed(() => ({ name: 'student-edit', params: { id: props.student.id }, query: { origem: 'perfil' } }))
const counts = computed(() => {
  const s = p.stats.value
  return [
    ['Realizadas', s.completed], ['Agendadas', s.scheduled], ['Canceladas', s.cancelled],
    ['Faltas do aluno', s.studentAbsences], ['Faltas da professora', s.teacherAbsences], ['Reposições', s.makeups],
  ] as const
})

const route = useRoute()
const tab = computed(() => (route.query.aba === 'analise' ? 'analysis' : 'overview'))
const tabTo = (aba?: 'analise') => ({ name: 'student-detail', params: { id: props.student.id }, query: aba ? { aba } : {} })
const dialog = ref<StatusAction | null>(null)
const archiveDialog = ref<ArchiveMode | null>(null)
const notice = ref('')
function onDone(message: string) {
  notice.value = message
  dialog.value = null
  archiveDialog.value = null
}
</script>

<template>
  <div class="profile">
    <RouterLink class="back" :to="{ name: 'students' }"><ArrowLeft :size="18" aria-hidden="true" />Voltar para Alunos</RouterLink>

    <BaseCard as="header" class="head" :style="{ borderTop: `4px solid ${color.strong}` }">
      <BaseAvatar :name="student.name" :strong="color.strong" :soft="color.soft" aria-hidden="true" />
      <div class="who">
        <h1>{{ student.name }}</h1>
        <p class="muted">{{ student.level }}</p>
        <BaseBadge v-if="student.archive" tone="neutral"><Archive :size="14" aria-hidden="true" />Arquivado</BaseBadge>
        <BaseBadge v-else :tone="p.paused.value ? 'neutral' : 'mint'">
          <component :is="p.paused.value ? CirclePause : CircleCheck" :size="14" aria-hidden="true" />
          {{ p.paused.value ? 'Pausado' : 'Ativo' }}
        </BaseBadge>
      </div>
      <div v-if="student.archive" class="actions">
        <BaseButton variant="secondary" @click="archiveDialog = 'restore'"><ArchiveRestore :size="18" aria-hidden="true" />Restaurar</BaseButton>
      </div>
      <div v-else class="actions">
        <BaseButton :to="edit" variant="secondary"><Pencil :size="18" aria-hidden="true" />Editar</BaseButton>
        <BaseButton v-if="!p.paused.value" variant="ghost" @click="dialog = 'pause'"><Pause :size="18" aria-hidden="true" />Pausar</BaseButton>
        <BaseButton v-else variant="ghost" @click="dialog = 'resume'"><Play :size="18" aria-hidden="true" />Reativar</BaseButton>
        <BaseButton variant="ghost" @click="archiveDialog = 'archive'"><Archive :size="18" aria-hidden="true" />Arquivar</BaseButton>
      </div>
      <p v-if="student.archive" class="notes">
        Arquivado em {{ formatKeyBr(dayKey(student.archive.archivedAt)) }}. Antes estava {{ student.archive.previousStatus === 'paused' ? 'pausado' : 'ativo' }}. O histórico continua disponível.
      </p>
      <ul v-if="p.notices.value.length" class="notes">
        <li v-for="n in p.notices.value" :key="n">{{ n }}</li>
      </ul>
    </BaseCard>

    <p v-if="notice" class="done" role="status">{{ notice }}</p>

    <nav class="tabs" aria-label="Seções do perfil">
      <RouterLink :to="tabTo()" replace :class="{ on: tab === 'overview' }" :aria-current="tab === 'overview' ? 'page' : undefined">Visão geral</RouterLink>
      <RouterLink :to="tabTo('analise')" replace :class="{ on: tab === 'analysis' }" :aria-current="tab === 'analysis' ? 'page' : undefined">Análise</RouterLink>
    </nav>

    <StudentAnalysis v-if="tab === 'analysis'" :key="student.id" :student="student" :lessons="p.lessons.value" />

    <div v-else class="grid">
      <BaseCard as="section">
        <h2>Informações</h2>
        <dl>
          <div><dt>Nome</dt><dd>{{ student.name }}</dd></div>
          <div v-if="student.age !== undefined"><dt>Idade</dt><dd>{{ student.age }} anos</dd></div>
          <div><dt>Nível de inglês</dt><dd>{{ student.level }}</dd></div>
          <div v-if="student.objective.trim()"><dt>Objetivo</dt><dd>{{ student.objective }}</dd></div>
          <div v-if="student.notes.trim()"><dt>Observações</dt><dd class="multiline">{{ student.notes }}</dd></div>
          <div><dt>Cobrança por falta do aluno</dt><dd>{{ absenceLabels[student.absencePolicy] }}</dd></div>
        </dl>
      </BaseCard>

      <BaseCard as="section">
        <h2>Programação</h2>
        <dl>
          <div>
            <dt>Horários semanais<template v-if="p.suspended.value"> (suspensa durante a pausa)</template></dt>
            <dd v-if="p.schedule.value.total"><strong>{{ p.schedule.value.total }}</strong></dd>
            <dd v-for="line in p.schedule.value.lines" :key="line" class="tabular">{{ line }}</dd>
            <dd v-if="p.schedule.value.lines.length === 0">Sem horários no momento</dd>
            <dd v-for="n in p.schedule.value.notes" :key="n" class="muted small">{{ n }}</dd>
          </div>
          <div><dt>Data inicial</dt><dd>{{ formatKeyBr(student.schedule.startDate) }}</dd></div>
          <div v-if="student.schedule.endDate"><dt>Data final</dt><dd>{{ formatKeyBr(student.schedule.endDate) }}</dd></div>
        </dl>
      </BaseCard>

      <ProfilePlans :student-id="student.id" />

      <BaseCard as="section">
        <h2>Links</h2>
        <div class="links">
          <BaseButton v-if="p.meet.value" :href="p.meet.value"><Video :size="18" aria-hidden="true" />Acessar aula</BaseButton>
          <p v-else>Link do Google Meet não cadastrado. <RouterLink v-if="!student.archive" class="page-link" :to="edit">Cadastrar link</RouterLink></p>
          <BaseButton v-if="p.drive.value" :href="p.drive.value" variant="secondary"><FolderOpen :size="18" aria-hidden="true" />Abrir materiais</BaseButton>
          <p v-else>Link do Google Drive não cadastrado. <RouterLink v-if="!student.archive" class="page-link" :to="edit">Cadastrar link</RouterLink></p>
        </div>
      </BaseCard>

      <BaseCard as="section">
        <h2>Resumo das aulas</h2>
        <p class="muted small intro">Contagens das aulas registradas. "Agendadas" são as que ainda não têm desfecho.</p>
        <dl class="counts">
          <div v-for="[label, value] in counts" :key="label"><dt>{{ label }}</dt><dd class="tabular">{{ value }}</dd></div>
        </dl>
      </BaseCard>

      <BaseCard as="section">
        <h2>Financeiro</h2>
        <p class="muted small intro">Previsão não é cobrança, e cobrança não é recebimento.</p>
        <dl>
          <div>
            <dt>{{ p.price.value.hourly ? 'Valor por hora' : 'Valor por aula' }}</dt>
            <dd class="tabular">{{ formatCents(p.price.value.priceCents) }}</dd>
            <dd v-if="p.price.value.nextPrice" class="muted small">{{ formatCents(p.price.value.nextPrice.priceCents) }}{{ p.price.value.nextPrice.model === 'hourly' ? '/h' : ' por aula' }} a partir de {{ formatKeyBr(p.price.value.nextPrice.from) }}</dd>
          </div>
          <div>
            <dt>Participa do controle financeiro</dt>
            <dd>{{ isBillingOn(student.billingOff) ? 'Sim' : 'Não' }}</dd>
          </div>
          <div>
            <dt>Previsto neste mês</dt>
            <dd class="tabular">{{ formatCents(p.finance.value.forecast.cents) }} · {{ p.finance.value.forecast.lessons }} aulas</dd>
          </div>
          <div>
            <dt>Previsto nos próximos 90 dias</dt>
            <dd class="tabular">{{ formatCents(p.finance.value.horizon.cents) }} · {{ p.finance.value.horizon.lessons }} aulas</dd>
          </div>
          <div>
            <dt>Cobrado neste mês</dt>
            <dd class="tabular">{{ formatCents(p.finance.value.chargedCents) }}</dd>
          </div>
          <div>
            <dt>Recebido neste mês</dt>
            <dd class="tabular">{{ formatCents(p.finance.value.receivedCents) }}</dd>
          </div>
        </dl>
      </BaseCard>
    </div>

    <StudentStatusDrawer :mode="dialog ?? 'pause'" :student-id="dialog ? student.id : null" @close="dialog = null" @done="onDone" />
    <StudentArchiveDrawer :mode="archiveDialog ?? 'archive'" :student-id="archiveDialog ? student.id : null" @close="archiveDialog = null" @done="onDone" />
  </div>
</template>

<style scoped>
.profile { display: grid; gap: var(--space-4); grid-template-columns: minmax(0, 1fr); }
.back { display: inline-flex; align-items: center; gap: var(--space-2); justify-self: start; min-height: 44px; color: var(--primary-strong); font-weight: 600; text-decoration: none; }
.tabs { display: inline-flex; justify-self: start; gap: var(--space-1); padding: var(--space-1); border-radius: 999px; background: var(--surface-muted); }
.tabs a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 var(--space-5); border-radius: 999px; color: var(--text); font-weight: 600; text-decoration: none; }
.tabs a.on { background: var(--primary); color: var(--on-primary); }
.head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); }
.who { flex: 1 1 200px; min-width: 0; display: grid; justify-items: start; gap: var(--space-1); }
h1, h2, p, dd, li { overflow-wrap: anywhere; }
h2 { font-size: 20px; margin-bottom: var(--space-3); }
.actions, .links { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.links { flex-direction: column; align-items: flex-start; }
.notes { flex-basis: 100%; margin: 0; padding: var(--space-3); list-style: none; border-radius: var(--radius-sm); background: var(--lavender); }
.done { padding: var(--space-3) var(--space-4); border-radius: var(--radius-sm); background: var(--mint); }
.grid { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); align-items: start; }
dl { display: grid; gap: var(--space-3); margin: 0; }
dt { font-size: 14px; font-weight: 600; color: var(--text-muted); }
dd { margin: 0; }
.multiline { white-space: pre-line; }
.intro { margin-bottom: var(--space-3); }
.counts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.counts dd { font-size: 24px; }
</style>
