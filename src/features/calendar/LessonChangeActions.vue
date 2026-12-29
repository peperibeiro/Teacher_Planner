<script setup lang="ts">
import { formatCents } from '@/domain/money'
import { nextTick, ref } from 'vue'
import { CalendarClock } from '@lucide/vue'
import ActionRow from '@/components/ActionRow.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { isOneOff } from '@/domain/oneOff'
import type { Lesson } from '@/domain/types'
import { shortDateTime } from '@/utils/format'
import { durationLabel, statusInfo } from './labels'
import { durationChoices, useLessonChange } from './useLessonChange'

const props = defineProps<{ lesson: Lesson; studentName: string }>()
const c = useLessonChange(() => props.lesson)
const summary = (l: Pick<Lesson, 'start' | 'durationMinutes'>) => `${shortDateTime(l.start)} · ${durationLabel(l.durationMinutes)}`

// O botão acionado some da tela: o foco vai para a seção, para não se perder.
const box = ref<HTMLElement | null>(null)
async function run(action: () => void) {
  action()
  await nextTick()
  if (!c.open.value || !c.error.value) box.value?.focus()
}
</script>

<template>
  <section ref="box" class="change" tabindex="-1" aria-label="Data e horário">
    <p v-if="lesson.origin" class="muted small">
      Alterada individualmente. Origem: {{ summary(lesson.origin) }}.
    </p>

    <p v-for="(p, i) in lesson.priceChanges" :key="i" class="muted small tabular">
      Preço alterado em {{ shortDateTime(p.at) }}: {{ formatCents(p.from.priceCents) }} → {{ formatCents(p.to.priceCents) }}.
    </p>

    <ActionRow v-if="c.available.value && !c.open.value" :icon="CalendarClock" @click="run(c.start)">
      {{ c.correction.value ? 'Corrigir data e horário' : 'Alterar data e horário' }}
    </ActionRow>

    <form v-else-if="c.available.value" class="form" novalidate @submit.prevent="run(c.submit)">
      <p v-if="c.correction.value">
        Esta aula está como <strong>{{ statusInfo[lesson.status].label }}</strong>. A situação e o histórico serão mantidos.
      </p>
      <BaseField v-model="c.form.date" type="date" label="Data" :error="c.error.value === 'invalid_date' ? c.message.value : undefined" />
      <BaseField v-model="c.form.time" type="time" label="Horário inicial" :error="c.error.value === 'invalid_time' ? c.message.value : undefined" />
      <BaseSelect v-model="c.form.duration" label="Duração" :options="durationChoices(lesson.durationMinutes)" :error="c.error.value === 'invalid_duration' ? c.message.value : undefined" />

      <BaseField
        v-if="lesson.kind !== 'makeup'" v-model="c.form.price"
        :label="lesson.hourlyCents === undefined ? 'Novo valor desta aula (R$, opcional)' : 'Novo valor por hora desta aula (R$, opcional)'"
        :hint="`Em branco, mantém ${formatCents(lesson.hourlyCents ?? lesson.priceCents)}. Cobranças já lançadas não mudam.`"
        :error="c.error.value === 'invalid_price' ? c.message.value : undefined"
      />

      <dl class="compare">
        <div><dt>Aluno</dt><dd>{{ studentName }}</dd></div>
        <div v-if="c.candidate.value && c.candidate.value.priceCents !== lesson.priceCents"><dt>Valor da aula</dt><dd class="tabular">{{ formatCents(lesson.priceCents) }} → {{ formatCents(c.candidate.value.priceCents) }}</dd></div>
        <div><dt>Data, horário e duração {{ lesson.origin || isOneOff(lesson) ? 'atuais' : 'originais' }}</dt><dd class="tabular">{{ summary(lesson) }}</dd></div>
        <div><dt>Nova data, horário e duração</dt><dd class="tabular">{{ c.candidate.value ? summary(c.candidate.value) : 'Sem mudança' }}</dd></div>
      </dl>
      <p class="small">Somente esta aula será modificada. A programação semanal do aluno continua como está.</p>

      <label v-if="c.correction.value" class="check">
        <input v-model="c.form.confirmCorrection" type="checkbox" />
        Confirmo a correção desta aula
      </label>
      <div v-if="c.error.value && !c.error.value.startsWith('invalid_')" role="alert">
        <strong>{{ c.message.value }}</strong>
        <ul v-if="c.conflicts.value.length" class="small">
          <li v-for="k in c.conflicts.value.slice(0, 3)" :key="k.id">{{ k.text }}</li>
        </ul>
      </div>
      <div class="buttons">
        <BaseButton variant="secondary" @click="run(c.close)">Cancelar sem salvar</BaseButton>
        <BaseButton type="submit">Confirmar alteração</BaseButton>
      </div>
    </form>

    <p class="feedback" role="status">{{ c.feedback.value }}</p>
  </section>
</template>

<style scoped>
.change { display: grid; gap: var(--space-3); justify-items: start; }
.change:focus { outline: none; }
.form { display: grid; gap: var(--space-3); justify-self: stretch; padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
.compare { display: grid; gap: var(--space-2); margin: 0; }
.compare dt { font-size: 13px; color: var(--text-muted); }
.compare dd { margin: 0; font-weight: 600; }
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; cursor: pointer; }
.check input { width: 20px; height: 20px; margin: 0; accent-color: var(--primary); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
ul { margin: var(--space-1) 0 0; padding-left: var(--space-4); }
p { margin: 0; }
.feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); font-weight: 600; justify-self: stretch; }
</style>
