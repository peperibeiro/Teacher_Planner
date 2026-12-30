<script setup lang="ts">
import { originCoverage } from '@/domain/finance'
import CoverageTotals from '@/features/finance/CoverageTotals.vue'
import { useFinanceStore } from '@/stores/finance'
import { useDataStore } from '@/stores/data'
import { nextTick, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import type { Lesson, Task } from '@/domain/types'
import { durationLabel, resolutionLabel, timeRange } from '@/features/calendar/labels'
import { durationChoices } from '@/features/calendar/useLessonChange'
import { durationLabel as spanLabel } from '@/domain/price'
import { shortDateTime } from '@/utils/format'
import { useCancellationResolution } from './useCancellationResolution'

const props = defineProps<{ task: Task; originalId: string }>()
const r = useCancellationResolution(() => props.originalId)
const fin = useFinanceStore()
const minutes = (value: number) => (value ? spanLabel(value) : '0 min')
const data = useDataStore()
function billed(l: Lesson): string {
  const paid = originCoverage(l.id, new Map(data.allLessons.map((x) => [x.id, x])), fin.charges)
  if (paid.unclear) return 'cobrança a revisar'
  if (!paid.minutes) return 'sem cobrança'
  return paid.minutes < l.durationMinutes ? `${spanLabel(paid.minutes)} cobrados` : 'com cobrança'
}
const summary = (l: Lesson) => `${shortDateTime(l.start).slice(0, -5)}${timeRange(l)} · ${durationLabel(l.durationMinutes)}`

// O botão acionado some da tela: o foco vai para a seção, para não se perder.
const box = ref<HTMLElement | null>(null)
async function run(action: () => void) {
  action()
  await nextTick()
  if (!r.error.value) box.value?.focus()
}
</script>

<template>
  <section ref="box" class="resolution" tabindex="-1" aria-label="Resolver cancelamento">
    <p v-if="task.status === 'done' && r.original.value?.resolution" class="note">
      Resolução: <strong>{{ resolutionLabel[r.original.value.resolution] }}</strong>
    </p>

    <template v-if="task.status === 'pending'">
      <p v-if="r.block.value" role="alert" class="note">Não é possível resolver este cancelamento agora.</p>

      <div v-else-if="r.step.value === 'choose'" class="buttons">
        <BaseButton @click="run(r.startMakeup)">Remarcar aula</BaseButton>
        <BaseButton variant="secondary" @click="run(r.startLost)">Marcar como perdida</BaseButton>
      </div>

      <form v-else-if="r.step.value === 'makeup'" class="form" novalidate @submit.prevent="run(r.confirmMakeup)">
        <BaseField v-model="r.form.date" type="date" label="Data da reposição" :min="r.today.value" :error="r.error.value === 'invalid_date' ? r.message.value : undefined" />
        <BaseField v-model="r.form.time" type="time" label="Horário inicial" :error="r.error.value === 'invalid_time' ? r.message.value : undefined" />
        <BaseSelect v-model="r.form.duration" label="Duração" placeholder="Escolha" :options="durationChoices()" :error="r.error.value === 'invalid_duration' ? r.message.value : undefined" @update:model-value="r.chooseDuration" />
        <fieldset v-if="r.candidates.value.length" class="origins">
          <legend class="small">Incluir outras aulas canceladas nesta reposição (opcional)</legend>
          <label v-for="l in r.candidates.value" :key="l.id" class="check small">
            <input v-model="r.form.others" type="checkbox" :value="l.id" />
            <span class="tabular">{{ summary(l) }} · {{ billed(l) }}</span>
          </label>
        </fieldset>
        <p v-if="r.candidate.value" class="small tabular"><strong>Reposição:</strong> {{ summary(r.candidate.value) }}</p>
        <div v-if="r.summary.value" class="totals small tabular" aria-live="polite">
          <CoverageTotals
            :total="r.summary.value.total" :duration="r.summary.value.duration" :origins="r.summary.value.billed"
            :complement="r.summary.value.complement" :covered="r.summary.value.covered" :excess="r.summary.value.excess"
          />
          <p v-if="r.summary.value.ambiguous" role="status"><strong>Cobertura ambígua: nada será lançado até revisar as cobranças anteriores.</strong></p>
          <p v-else-if="r.summary.value.excess && r.summary.value.billed">Excedente de {{ minutes(r.summary.value.excess) }}: poderá exigir revisão ou complemento.</p>
          <p v-else-if="r.summary.value.excess">Sem cobertura: poderá exigir revisão ou cobrança, conforme a política de reposição.</p>
          <template v-if="r.summary.value.unused">
            <p><strong>Tempo não aproveitado: {{ minutes(r.summary.value.unused) }}.</strong> Ele não vira crédito para outra reposição.</p>
            <label class="check"><input v-model="r.form.confirmUnused" type="checkbox" /><span>Confirmo a reposição menor que as aulas originais</span></label>
            <p v-if="r.needsConfirmation.value && !r.form.confirmUnused" role="alert"><strong>Confirme o tempo não aproveitado para continuar.</strong></p>
          </template>
        </div>
        <p class="small">O que já foi cobrado nas aulas originais não é cobrado de novo, e o excedente vai para revisão. Sem cobrança nelas, vale a política de reposição. A programação semanal do aluno continua como está.</p>
        <div v-if="r.error.value && !r.error.value.startsWith('invalid_')" role="alert">
          <strong>{{ r.message.value }}</strong>
          <ul v-if="r.conflicts.value.length" class="small">
            <li v-for="c in r.conflicts.value.slice(0, 3)" :key="c.id">{{ c.text }}</li>
          </ul>
        </div>
        <div class="buttons">
          <BaseButton variant="secondary" @click="run(r.back)">Voltar</BaseButton>
          <BaseButton type="submit">Confirmar reposição</BaseButton>
        </div>
      </form>

      <div v-else class="form" role="group" aria-label="Confirmar aula perdida">
        <p><strong>Marcar como perdida?</strong></p>
        <p class="small">A aula continua cancelada no histórico, nenhuma reposição é criada e a tarefa é concluída. Esta versão não permite desfazer.</p>
        <p v-if="r.error.value" role="alert"><strong>{{ r.message.value }}</strong></p>
        <div class="buttons">
          <BaseButton variant="secondary" @click="run(r.back)">Voltar</BaseButton>
          <BaseButton @click="run(r.confirmLost)">Confirmar aula perdida</BaseButton>
        </div>
      </div>
    </template>

    <p class="feedback" role="status">{{ r.feedback.value }}</p>
  </section>
</template>

<style scoped>
.resolution { display: grid; gap: var(--space-3); }
.resolution:focus { outline: none; }
.form { display: grid; gap: var(--space-3); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.origins { display: grid; gap: var(--space-1); margin: 0; padding: 0; border: 0; min-width: 0; }
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; }
.totals { display: grid; gap: var(--space-2); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface); }
.note, .feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); }
.feedback:not(:empty) { font-weight: 600; }
ul { margin: var(--space-1) 0 0; padding-left: var(--space-4); }
p { margin: 0; }
</style>
