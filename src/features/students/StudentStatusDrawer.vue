<script setup lang="ts">
// Pausar e reativar aluno. Mostra a prévia do impacto e só altera algo ao confirmar.
import { computed } from 'vue'
import BaseAvatar from '@/components/BaseAvatar.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import BaseField from '@/components/BaseField.vue'
import { formatKeyBr } from '@/domain/dateKey'
import { MAKEUP_SKIP_TEXT, afterCancelText, untilPauseText, type StatusAction } from '@/domain/studentStatus'
import type { Lesson } from '@/domain/types'
import { colorOf } from '@/services/demoService'
import { shortDateTime } from '@/utils/format'
import { preserveLabels } from './labels'
import { useStatusDialog } from './useStatusDialog'

const props = defineProps<{ mode: StatusAction; studentId: string | null }>()
const emit = defineEmits<{ close: []; done: [message: string] }>()
const d = useStatusDialog(() => props.mode, () => props.studentId)

const MAX_ROWS = 5
const pause = computed(() => props.mode === 'pause')
const title = computed(() => (pause.value ? 'Pausar aluno' : 'Reativar aluno'))
const color = computed(() => colorOf(d.student.value?.colorKey ?? ''))
const when = (l: Lesson) => `${shortDateTime(l.start)} · ${l.durationMinutes} min`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const effective = computed(() => formatKeyBr(d.effectiveDate.value))
const rest = (total: number) => Math.max(0, total - MAX_ROWS)
const firstLast = computed(() => {
  const c = d.impact.value?.created ?? []
  return c.length ? `de ${shortDateTime(c[0]!.start).replace(/, \d\d:\d\d$/, '')} até ${shortDateTime(c.at(-1)!.start).replace(/, \d\d:\d\d$/, '')}` : ''
})

function confirm() {
  const message = d.confirm()
  if (message) emit('done', message)
}
</script>

<template>
  <BaseDrawer :open="!!studentId" :title="title" @close="emit('close')">
    <form v-if="d.student.value" class="body" novalidate @submit.prevent="confirm">
      <div class="who">
        <BaseAvatar :name="d.student.value.name" :strong="color.strong" :soft="color.soft" aria-hidden="true" />
        <div><strong>{{ d.student.value.name }}</strong><p class="muted small">{{ d.student.value.level }}</p></div>
      </div>

      <p v-if="!d.available.value" class="notice" role="alert">
        Esta ação não está mais disponível: {{ d.student.value.name }} já está {{ pause ? 'pausado' : 'ativo' }}.
      </p>

      <template v-else>
        <p class="muted">
          <template v-if="pause">Escolha quando a pausa começa. Nenhuma aula será gerada a partir dessa data e o histórico é mantido.</template>
          <template v-else-if="d.dateLocked.value && d.impact.value?.returnsOn">A nova pausa ainda não começou. Reativar cancela apenas a nova pausa; a anterior não muda.</template>
          <template v-else-if="d.dateLocked.value">A pausa ainda não começou. Reativar cancela a pausa programada e as aulas continuam.</template>
          <template v-else>Escolha a data de retorno. As aulas voltam a ser geradas a partir dela, sem recriar as do período pausado.</template>
        </p>

        <p v-if="d.returnsOn.value" class="note">
          {{ d.student.value.name }} já tem retorno programado para {{ formatKeyBr(d.returnsOn.value) }}. A nova pausa pode começar a partir dessa data.
        </p>

        <BaseField v-if="!d.dateLocked.value" v-model="d.date.value" type="date" :min="d.returnsOn.value" :label="pause ? 'Data efetiva da pausa' : 'Data de retorno'" :error="d.error.value ?? undefined" />

        <section v-if="d.pauseLessons.value.length" class="conflicts" role="alert" aria-labelledby="pause-lessons-title">
          <h3 id="pause-lessons-title">Não é possível pausar: {{ plural(d.pauseLessons.value.length, 'aula agendada no período', 'aulas agendadas no período') }}</h3>
          <ul class="rows tabular">
            <li v-for="l in d.pauseLessons.value.slice(0, MAX_ROWS)" :key="l.id">{{ when(l) }}<template v-if="l.kind === 'makeup'"> · Reposição</template></li>
            <li v-if="rest(d.pauseLessons.value.length)" class="muted">e mais {{ rest(d.pauseLessons.value.length) }}</li>
          </ul>
          <p class="small">Cancele, reagende para antes da pausa ou remova da agenda essas aulas. Nada é alterado automaticamente.</p>
        </section>

        <label v-if="d.regular.value > 0" class="withdraw">
          <input v-model="d.withdraw.value" type="checkbox" />
          <span>Retirar {{ plural(d.regular.value, 'aula regular', 'aulas regulares') }} deste período. Elas não serão recuperadas dentro do período pausado: na reativação, a programação volta a gerar aulas somente a partir da data de retorno.</span>
        </label>

        <section v-if="d.conflictTotal.value > 0" class="conflicts" role="alert" aria-labelledby="conflicts-title">
          <h3 id="conflicts-title">Não é possível reativar: {{ plural(d.conflictTotal.value, 'conflito de horário', 'conflitos de horário') }}</h3>
          <ul class="rows">
            <li v-for="(c, i) in d.conflicts.value" :key="i">
              <strong>{{ c.date }}</strong>: {{ c.candidate.name }} ({{ c.candidate.range }}, {{ c.candidate.minutes }} min) conflita com
              <template v-if="c.exception">a aula {{ c.exception.kind }} de {{ c.other.name }} em {{ c.exception.date }}</template><template v-else>{{ c.other.name }}</template> ({{ c.other.range }}, {{ c.other.minutes }} min)
            </li>
            <li v-if="d.conflictTotal.value > d.conflicts.value.length" class="muted">e mais {{ d.conflictTotal.value - d.conflicts.value.length }}</li>
          </ul>
          <p class="small">Escolha outra data de retorno ou resolva esses horários antes de reativar.</p>
        </section>

        <section v-if="d.impact.value" class="impact" aria-live="polite" aria-labelledby="impact-title">
          <h3 id="impact-title">Impacto no calendário</h3>

          <p v-if="d.impact.value.future && pause" class="note">
            <strong>Pausa programada para {{ effective }}.</strong> O aluno aparece como pausado agora, mas {{ untilPauseText(d.impact.value) }}
          </p>
          <p v-if="d.impact.value.future && !pause && !d.impact.value.cancelsScheduledPause" class="note">
            <strong>Retorno programado para {{ effective }}.</strong> O aluno fica ativo agora, mas as aulas só começam nessa data.
          </p>
          <p v-if="d.impact.value.cancelsScheduledPause" class="note">
            <strong>A pausa programada será cancelada.</strong> Nenhuma aula é removida.
            <template v-if="d.impact.value.returnsOn">{{ afterCancelText(d.impact.value) }}</template>
          </p>

          <template v-if="pause">
            <p v-if="d.impact.value.future && d.impact.value.untilEffective > 0">
              {{ plural(d.impact.value.untilEffective, 'aula continua', 'aulas continuam') }} normalmente até a data.
            </p>
            <p v-if="d.impact.value.removed.length === 0">Nenhuma aula futura será removida.</p>
            <template v-else>
              <p><strong>{{ plural(d.impact.value.removed.length, 'aula futura será removida', 'aulas futuras serão removidas') }}.</strong></p>
              <ul class="rows tabular">
                <li v-for="l in d.impact.value.removed.slice(0, MAX_ROWS)" :key="l.id">{{ when(l) }}</li>
                <li v-if="rest(d.impact.value.removed.length)" class="muted">e mais {{ rest(d.impact.value.removed.length) }}</li>
              </ul>
            </template>
          </template>

          <template v-else-if="!d.impact.value.cancelsScheduledPause">
            <p v-if="d.impact.value.created.length === 0">
              {{ d.impact.value.beyondWindow ? 'Nenhuma aula será gerada agora: o retorno está além dos próximos 90 dias. As aulas surgem quando a data entrar nessa janela.' : 'Nenhuma aula nova será gerada.' }}
            </p>
            <template v-else>
              <p><strong>{{ plural(d.impact.value.created.length, 'aula será gerada', 'aulas serão geradas') }}</strong>, {{ firstLast }}.</p>
              <ul class="rows tabular">
                <li v-for="l in d.impact.value.created.slice(0, MAX_ROWS)" :key="l.id">{{ when(l) }}</li>
                <li v-if="rest(d.impact.value.created.length)" class="muted">e mais {{ rest(d.impact.value.created.length) }}</li>
              </ul>
            </template>
          </template>

          <div v-if="d.impact.value.skippedByMakeup.length" class="note" role="status">
            <p><strong>{{ MAKEUP_SKIP_TEXT }}</strong></p>
            <ul class="rows tabular"><li v-for="l in d.impact.value.skippedByMakeup" :key="l.id">{{ shortDateTime(l.start) }}</li></ul>
          </div>

          <template v-if="d.impact.value.preserved.length">
            <p><strong>{{ plural(d.impact.value.preserved.length, 'aula permanece', 'aulas permanecem') }} no calendário</strong> por ter proteção:</p>
            <ul class="rows tabular">
              <li v-for="p in d.impact.value.preserved.slice(0, MAX_ROWS)" :key="p.lesson.id">{{ when(p.lesson) }} <span class="muted">· {{ preserveLabels[p.reason] }}</span></li>
              <li v-if="rest(d.impact.value.preserved.length)" class="muted">e mais {{ rest(d.impact.value.preserved.length) }}</li>
            </ul>
          </template>
          <p v-else class="muted small">Nenhuma aula futura protegida.</p>
          <p class="muted small">Aulas passadas, relatórios e informações financeiras não são alterados.</p>
        </section>
      </template>

      <div class="actions">
        <BaseButton variant="secondary" @click="emit('close')">Cancelar</BaseButton>
        <BaseButton v-if="d.available.value" type="submit" :disabled="!d.canConfirm.value">{{ pause ? 'Confirmar pausa' : 'Confirmar reativação' }}</BaseButton>
      </div>
    </form>
  </BaseDrawer>
</template>

<style scoped>
.body { display: grid; gap: var(--space-4); }
.who { display: flex; align-items: center; gap: var(--space-3); }
.who p { margin: 0; }
.impact, .conflicts { display: grid; gap: var(--space-2); padding: var(--space-4); border-radius: var(--radius-sm); background: var(--surface-muted); }
.conflicts { background: var(--rose); }
h3 { font-size: 18px; }
p { margin: 0; overflow-wrap: anywhere; }
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); font-size: 14px; }
.note { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
.notice { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--rose); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: flex-end; }
@media (max-width: 767px) { .actions { flex-direction: column-reverse; } .actions :deep(.btn) { width: 100%; } }
.withdraw { display: flex; align-items: flex-start; gap: var(--space-3); min-height: 44px; }
.withdraw input { width: 20px; height: 20px; flex: none; accent-color: var(--primary); }
</style>
