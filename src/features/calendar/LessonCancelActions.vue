<script setup lang="ts">
import { useFinanceStore } from '@/stores/finance'
import { computed, nextTick, ref } from 'vue'
import { CircleX } from '@lucide/vue'
import ActionRow from '@/components/ActionRow.vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import { activeMakeup, originIds, originalLessonId } from '@/domain/cancellation'
import type { Lesson } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { shortDateTime } from '@/utils/format'
import { cancellationAuthorLabel, resolutionLabel, statusInfo } from './labels'
import { useLessonCancel } from './useLessonCancel'

const props = defineProps<{ lesson: Lesson }>()
const c = useLessonCancel(() => props.lesson)
// Vínculo entre a aula cancelada e a reposição, visto dos dois lados.
const data = useDataStore()
const fin = useFinanceStore()
const billed = (id: string) => fin.charges.some((c) => c.occurrenceKey === id && !c.cancelledAt)
const originals = computed(() => originIds(props.lesson).flatMap((id) => {
  const parent = data.lessons.find((l) => l.id === id)
  const root = parent && data.lessons.find((l) => l.id === originalLessonId(data.lessons, parent))
  return root ? [root] : []
}))
const makeup = computed(() => (props.lesson.status === 'cancelled' && !props.lesson.makeupForId ? activeMakeup(data.lessons, props.lesson.id) : undefined))

const authors = Object.entries(cancellationAuthorLabel).map(([value, label]) => ({ value, label }))

// O botão acionado some da tela: o foco vai para a seção, para não se perder.
const box = ref<HTMLElement | null>(null)
async function run(action: () => void) {
  action()
  await nextTick()
  if (!c.error.value) box.value?.focus()
}
</script>

<template>
  <section ref="box" class="cancellation" tabindex="-1" aria-label="Cancelamento">
    <dl v-if="lesson.status === 'cancelled'" class="record">
      <template v-if="lesson.cancellation">
        <div><dt>Motivo do cancelamento</dt><dd>{{ lesson.cancellation.reason }}</dd></div>
        <div><dt>Cancelada por</dt><dd>{{ cancellationAuthorLabel[lesson.cancellation.by] }}</dd></div>
        <div><dt>Registrado em</dt><dd class="tabular">{{ shortDateTime(lesson.cancellation.cancelledAt) }}</dd></div>
        <div><dt>Situação anterior</dt><dd>{{ statusInfo[lesson.cancellation.previousStatus].label }}</dd></div>
      </template>
      <div v-else><dt>Motivo do cancelamento</dt><dd>Não registrado.</dd></div>
      <div v-if="lesson.resolution"><dt>Resolução</dt><dd>{{ resolutionLabel[lesson.resolution] }}</dd></div>
    </dl>
    <p v-if="makeup" class="small">Reposição: <span class="tabular">{{ shortDateTime(makeup.start) }}</span> · {{ statusInfo[makeup.status].label }}.</p>
    <p v-else-if="lesson.resolution === 'pending'" class="muted small">Para remarcar ou marcar como perdida, abra a tarefa "Resolver cancelamento".</p>
    <p v-for="original in originals" :key="original.id" class="small">
      Reposição da aula de <span class="tabular">{{ shortDateTime(original.start) }}</span>{{ billed(original.id) ? ', sem nova cobrança integral' : ', com cobrança conforme a política de reposição' }}.
      <template v-if="original.resolution">Resolução da original: {{ resolutionLabel[original.resolution] }}.</template>
    </p>

    <ActionRow v-if="c.available.value && !c.open.value" :icon="CircleX" danger @click="run(c.start)">Cancelar aula</ActionRow>

    <form v-else-if="c.available.value" class="form" novalidate @submit.prevent="run(c.submit)">
      <p v-if="c.correction.value">
        Esta aula está como <strong>{{ statusInfo[lesson.status].label }}</strong>. Cancelar é uma correção: a situação anterior fica no histórico.
      </p>
      <BaseTextarea v-model="c.form.reason" label="Motivo do cancelamento" :rows="3" :error="c.error.value === 'reason_required' ? c.message.value : undefined" />
      <BaseSelect v-model="c.form.by" label="Quem cancelou" placeholder="Escolha" :options="authors" :error="c.error.value === 'responsible_required' ? c.message.value : undefined" />
      <label v-if="c.correction.value" class="check">
        <input v-model="c.form.confirmCorrection" type="checkbox" />
        Confirmo a correção para aula cancelada
      </label>
      <p v-if="c.error.value && !['reason_required', 'responsible_required'].includes(c.error.value)" role="alert"><strong>{{ c.message.value }}</strong></p>
      <ul class="consequences small">
        <li v-for="text in c.consequences.value" :key="text">{{ text }}</li>
      </ul>
      <div class="buttons">
        <BaseButton variant="secondary" @click="run(c.close)">Voltar</BaseButton>
        <BaseButton type="submit">Confirmar cancelamento</BaseButton>
      </div>
    </form>

    <p class="feedback" role="status">{{ c.feedback.value }}</p>
  </section>
</template>

<style scoped>
.cancellation { display: grid; gap: var(--space-3); justify-items: start; }
.cancellation:focus { outline: none; }
.record { display: grid; gap: var(--space-3); margin: 0; }
.record dt { font-size: 13px; color: var(--text-muted); }
.record dd { margin: 0; font-weight: 600; white-space: pre-line; overflow-wrap: anywhere; }
.form { display: grid; gap: var(--space-3); justify-self: stretch; padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); }
.consequences { display: grid; gap: var(--space-1); margin: 0; padding-left: var(--space-4); }
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; cursor: pointer; }
.check input { width: 20px; height: 20px; margin: 0; accent-color: var(--primary); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
p { margin: 0; }
.feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); font-weight: 600; justify-self: stretch; }
</style>
