<script setup lang="ts">
import { Archive, ArchiveRestore, CircleCheck, CirclePause, Pause, Pencil, Play, User } from '@lucide/vue'
import { computed, useId } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseBadge from '@/components/BaseBadge.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import { dayKey } from '@/domain/calendar'
import { formatKeyBr, type DateKey } from '@/domain/dateKey'
import { pendingPrice, priceOn, isHourly, periodOn } from '@/domain/price'
import { formatCents } from '@/domain/money'
import { weeklyPlan } from '@/domain/studentList'
import type { Student } from '@/domain/types'
import { colorOf } from '@/services/demoService'

const props = defineProps<{ student: Student; today: DateKey }>()
defineEmits<{ pause: [id: string]; resume: [id: string]; restore: [id: string] }>()
const nameId = useId()
const color = computed(() => colorOf(props.student.colorKey))
const plan = computed(() => weeklyPlan(props.student, props.today))
const next = computed(() => pendingPrice(props.student, props.today))
const paused = computed(() => props.student.status === 'paused')
</script>

<template>
  <BaseCard as="article" class="student" :style="{ borderTop: `4px solid ${color.strong}` }" :aria-labelledby="nameId">
    <div class="top">
      <BaseAvatar :name="student.name" :strong="color.strong" :soft="color.soft" aria-hidden="true" />
      <div class="who">
        <h2 :id="nameId">{{ student.name }}</h2>
        <p class="muted small">{{ student.level }}</p>
      </div>
    </div>

    <BaseBadge v-if="student.archive" class="status" tone="neutral">
      <Archive :size="14" aria-hidden="true" />Arquivado em {{ formatKeyBr(dayKey(student.archive.archivedAt)) }}
    </BaseBadge>
    <BaseBadge v-else class="status" :tone="paused ? 'neutral' : 'mint'">
      <component :is="paused ? CirclePause : CircleCheck" :size="14" aria-hidden="true" />
      {{ paused ? 'Pausado' : 'Ativo' }}
    </BaseBadge>

    <dl>
      <div>
        <dt>Programação semanal</dt>
        <dd v-if="plan.total"><strong>{{ plan.total }}</strong></dd>
        <dd v-for="line in plan.lines" :key="line" class="tabular">{{ line }}</dd>
        <dd v-if="plan.lines.length === 0">Sem horários no momento</dd>
        <dd v-for="note in plan.notes" :key="note" class="muted small">{{ note }}</dd>
      </div>
      <div>
        <dt>{{ isHourly(periodOn(student, today).model) ? 'Valor por hora' : 'Valor por aula' }}</dt>
        <dd class="tabular">{{ formatCents(priceOn(student, today)) }}</dd>
        <dd v-if="next" class="muted small">{{ formatCents(next.priceCents) }}{{ isHourly(next.model) ? '/h' : ' por aula' }} a partir de {{ formatKeyBr(next.from) }}</dd>
      </div>
    </dl>

    <div class="actions">
      <BaseButton variant="secondary" :to="{ name: 'student-detail', params: { id: student.id } }" :aria-label="`Abrir perfil de ${student.name}`">
        <User :size="18" aria-hidden="true" />Abrir perfil
      </BaseButton>
      <BaseButton v-if="student.archive" variant="ghost" :aria-label="`Restaurar ${student.name}`" @click="$emit('restore', student.id)">
        <ArchiveRestore :size="18" aria-hidden="true" />Restaurar
      </BaseButton>
      <BaseButton v-if="!student.archive" variant="ghost" :to="{ name: 'student-edit', params: { id: student.id } }" :aria-label="`Editar ${student.name}`">
        <Pencil :size="18" aria-hidden="true" />Editar
      </BaseButton>
      <BaseButton v-if="!student.archive && !paused" variant="ghost" :aria-label="`Pausar ${student.name}`" @click="$emit('pause', student.id)">
        <Pause :size="18" aria-hidden="true" />Pausar
      </BaseButton>
      <BaseButton v-else-if="!student.archive" variant="ghost" :aria-label="`Reativar ${student.name}`" @click="$emit('resume', student.id)">
        <Play :size="18" aria-hidden="true" />Reativar
      </BaseButton>
    </div>
  </BaseCard>
</template>

<style scoped>
.student { display: flex; flex-direction: column; gap: var(--space-4); height: 100%; }
.top { display: flex; align-items: center; gap: var(--space-3); }
.who { min-width: 0; }
h2 { font-size: 20px; overflow-wrap: anywhere; }
.who p { overflow-wrap: anywhere; }
.status { align-self: flex-start; }
dl { display: grid; gap: var(--space-3); margin: 0; }
dt { font-size: 14px; font-weight: 600; color: var(--text-muted); }
dd { margin: 0; }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: auto; }
</style>
