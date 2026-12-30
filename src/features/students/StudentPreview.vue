<script setup lang="ts">
// Prévia do que será salvo. Só lê o plano: nada aqui altera a store.
import { isBillingOn } from '@/domain/billing'
import { TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { dayKey } from '@/domain/calendar'
import { describeConflict } from '@/domain/conflicts'
import { addDaysKey, maxKey, type DateKey } from '@/domain/dateKey'
import { formatCents } from '@/domain/money'
import { HORIZON_DAYS } from '@/domain/reconcile'
import { openSlots, summarizeSlots } from '@/domain/schedule'
import { weeklyPlan } from '@/domain/studentList'
import type { StudentPlan } from '@/domain/studentPlan'
import { priceOn, isHourly, periodOn } from '@/domain/price'
import { MAKEUP_SKIP_TEXT, pausedPreviewText } from '@/domain/studentStatus'
import type { AbsencePolicy, Student } from '@/domain/types'
import { shortDateTime } from '@/utils/format'
import { colorOf } from '@/services/demoService'
import { absenceLabels } from './labels'

const MAX_CONFLICTS = 5

const props = defineProps<{ plan: StudentPlan; studentsById: Record<string, Student>; today: DateKey }>()

const brDate = (key: DateKey) => key.split('-').reverse().join('/')
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const student = computed(() => props.plan.student)
const paused = computed(() => student.value.status === 'paused')
const finalSchedule = computed(() => summarizeSlots(openSlots(student.value.schedule)).split(' | '))
const transition = computed(() => weeklyPlan(student.value, props.today))
const policy = (p: AbsencePolicy) => absenceLabels[p]

const effective = computed(() => {
  const { plan } = props
  if (plan.isNew) return `${brDate(maxKey(student.value.schedule.startDate, props.today))} (início das aulas)`
  if (plan.scheduleChanged) return `${brDate(plan.effectiveFrom)} (novos horários)`
  if (plan.toCreate.length || plan.toRemove.length) return `${brDate(props.today)} (alteração do período)`
  return 'Não há mudança na programação'
})

/** A data escolhida é futura: até a véspera continua o que já valia. */
const before = computed(() => {
  if (!props.plan.scheduleChanged || props.plan.effectiveFrom <= props.today) return null
  return { until: brDate(addDaysKey(props.plan.effectiveFrom, -1)), lines: transition.value.lines }
})

const lastNew = computed(() => (props.plan.toCreate.length ? brDate(dayKey(props.plan.toCreate.at(-1)!.start)) : ''))
const nameOf = (id: string) => (id === student.value.id ? student.value.name : props.studentsById[id]?.name ?? 'Aluno')
const conflicts = computed(() => props.plan.conflicts.slice(0, MAX_CONFLICTS).map((c) => describeConflict(c, nameOf)))
const unscheduled = computed(() => props.plan.unscheduled.map((c) => describeConflict(c, nameOf)))
</script>

<template>
  <div class="preview">
    <dl>
      <div><dt>Nome</dt><dd>{{ student.name }}</dd></div>
      <div><dt>Nível de inglês</dt><dd>{{ student.level }}</dd></div>
      <div><dt>Idade</dt><dd>{{ student.age ?? 'Não informada' }}</dd></div>
      <div><dt>Cor</dt><dd>{{ colorOf(student.colorKey).label }}</dd></div>
      <div>
        <dt>Participação no controle financeiro</dt>
        <dd>{{ isBillingOn(student.billingOff) ? 'Ativada' : 'Desativada' }}</dd>
      </div>
      <div>
        <dt>Modelo de preço atual</dt>
        <dd>{{ isHourly(periodOn(student, today).model) ? 'Por hora' : 'Valor fixo por aula' }}</dd>
      </div>
      <div>
        <dt>{{ isHourly(student.priceModel) ? 'Valor cadastrado (por hora)' : 'Valor cadastrado (por aula)' }}</dt>
        <dd class="tabular">{{ student.priceCents ? formatCents(student.priceCents) : 'Não informado' }}</dd>
        <dd v-if="plan.priceFrom" class="muted small">
          A partir de {{ brDate(plan.priceFrom) }}<template v-if="plan.priceFrom > today"> (até lá, {{ formatCents(priceOn(student, today)) }})</template>.
          {{ plan.toReprice.length ? count(plan.toReprice.length, 'aula já agendada muda de valor', 'aulas já agendadas mudam de valor') : 'Nenhuma aula já agendada muda de valor' }}.
        </dd>
      </div>
      <div><dt>Falta do aluno</dt><dd>{{ policy(student.absencePolicy) }}</dd></div>
      <div><dt>Google Meet</dt><dd>{{ student.meetUrl ?? 'Não cadastrado' }}</dd></div>
      <div><dt>Google Drive</dt><dd>{{ student.driveUrl ?? 'Não cadastrado' }}</dd></div>
      <div><dt>Objetivo</dt><dd>{{ student.objective || 'Não informado' }}</dd></div>
      <div><dt>Observações</dt><dd class="multiline">{{ student.notes || 'Nenhuma' }}</dd></div>
    </dl>

    <dl>
      <div>
        <dt>Programação resultante</dt>
        <dd v-for="line in finalSchedule" :key="line" class="tabular">{{ line }}</dd>
        <dd class="muted small">
          De {{ brDate(student.schedule.startDate) }}{{ student.schedule.endDate ? ` até ${brDate(student.schedule.endDate)}` : ', sem data final' }}
        </dd>
        <dd v-if="before" class="muted small">
          Até {{ before.until }}: {{ before.lines.length ? before.lines.join(' | ') : 'sem horários' }}
        </dd>
        <dd v-for="note in transition.notes" :key="note" class="muted small">{{ note }}</dd>
      </div>
      <div><dt>Data efetiva da alteração</dt><dd class="tabular">{{ effective }}</dd></div>
      <div>
        <dt>Aulas futuras afetadas</dt>
        <dd class="tabular">{{ count(plan.toCreate.length + plan.toRemove.length, 'aula', 'aulas') }}</dd>
        <dd v-if="plan.toCreate.length" class="small">
          {{ count(plan.toCreate.length, 'aula será criada', 'aulas serão criadas') }}, até {{ lastNew }}
        </dd>
        <dd v-if="plan.toRemove.length" class="small">{{ count(plan.toRemove.length, 'aula será removida', 'aulas serão removidas') }}</dd>
        <dd v-if="plan.preserved.length" class="small">
          {{ count(plan.preserved.length, 'aula com histórico será mantida', 'aulas com histórico serão mantidas') }}
        </dd>
        <dd v-if="paused" class="small">{{ pausedPreviewText(student, today) }}</dd>
        <dd class="muted small">Aulas e conflitos são calculados para os próximos {{ HORIZON_DAYS }} dias.</dd>
      </div>
    </dl>

    <div v-if="plan.skippedByMakeup.length" class="warning" role="status">
      <p><strong>{{ MAKEUP_SKIP_TEXT }}</strong></p>
      <ul class="tabular">
        <li v-for="l in plan.skippedByMakeup" :key="l.id">{{ shortDateTime(l.start) }}</li>
      </ul>
    </div>

    <div v-if="unscheduled.length" class="warning" role="status">
      <p><strong>{{ count(unscheduled.length, 'aula não será criada', 'aulas não serão criadas') }} por conflito que já existia.</strong> Você pode salvar mesmo assim.</p>
      <ul>
        <li v-for="(c, i) in unscheduled" :key="i">{{ c.date }}, {{ c.candidate.range }}: coincide com {{ c.other.name }}, {{ c.other.range }}</li>
      </ul>
    </div>

    <div v-if="conflicts.length" class="conflicts" role="alert">
      <h3><TriangleAlert :size="20" aria-hidden="true" />{{ count(plan.conflicts.length, 'conflito de horário', 'conflitos de horário') }}</h3>
      <ul>
        <li v-for="(c, i) in conflicts" :key="i">
          <strong>{{ c.date }}</strong>: {{ c.candidate.name }}, {{ c.candidate.range }} ({{ c.candidate.minutes }} min), coincide com
          <template v-if="c.exception">a aula {{ c.exception.kind }} de {{ c.other.name }} em {{ c.exception.date }}</template><template v-else>{{ c.other.name }}</template>, {{ c.other.range }} ({{ c.other.minutes }} min)
        </li>
      </ul>
      <p v-if="plan.conflicts.length > conflicts.length" class="small">E mais {{ plan.conflicts.length - conflicts.length }}.</p>
      <p class="small">Ajuste os horários ou o período para poder salvar.</p>
    </div>
    <p v-else class="small">Nenhum conflito identificado.</p>
  </div>
</template>

<style scoped>
.preview { display: grid; gap: var(--space-4); }
dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: var(--space-3); margin: 0; }
dt { font-size: 14px; font-weight: 600; color: var(--text-muted); }
dd { margin: 0; overflow-wrap: anywhere; }
.multiline { white-space: pre-line; }
.warning { display: grid; gap: var(--space-2); padding: var(--space-4); background: var(--sky); border-radius: var(--radius-sm); }
.warning ul { margin: 0; padding-left: var(--space-5); }
.conflicts { display: grid; gap: var(--space-2); padding: var(--space-4); background: var(--rose); border-radius: var(--radius-sm); }
.conflicts h3 { display: flex; align-items: center; gap: var(--space-2); }
.conflicts ul { margin: 0; padding-left: var(--space-5); }
</style>
