<script setup lang="ts">
// Arquivar e restaurar aluno. Mostra o impacto e só altera algo ao confirmar.
import { computed } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseDrawer from '@/components/BaseDrawer.vue'
import BaseField from '@/components/BaseField.vue'
import type { Lesson } from '@/domain/types'
import { shortDateTime } from '@/utils/format'
import { archiveBlockLabels, useArchiveDialog, type ArchiveMode } from './useArchiveDialog'

const props = defineProps<{ mode: ArchiveMode; studentId: string | null }>()
const emit = defineEmits<{ close: []; done: [message: string] }>()
const d = useArchiveDialog(() => props.mode, () => props.studentId)

const MAX_ROWS = 5
const archiving = computed(() => props.mode === 'archive')
/** Aulas que voltam ou são geradas na restauração. */
const returning = computed(() => (d.restore.value ? (d.restore.value.restored?.length ?? 0) + d.restore.value.toCreate.length : 0))
const when = (l: Lesson) => `${shortDateTime(l.start)} · ${l.durationMinutes} min`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function confirm() {
  const message = d.confirm()
  if (message) emit('done', message)
}
</script>

<template>
  <BaseDrawer :open="!!studentId" :title="archiving ? 'Arquivar aluno' : 'Restaurar aluno'" @close="emit('close')">
    <form v-if="d.student.value" class="body" novalidate @submit.prevent="confirm">
      <p><strong>{{ d.student.value.name }}</strong></p>

      <p v-if="!d.available.value" class="notice" role="alert">Esta ação não está mais disponível.</p>

      <template v-else-if="archiving && d.archive.value">
        <p class="muted">O aluno sai da lista e não recebe novas aulas. Perfil, histórico, valores, links e tarefas são mantidos.</p>

        <section v-if="d.archive.value.blocking.length" class="notice" role="alert">
          <p><strong>Não é possível arquivar: {{ plural(d.archive.value.blocking.length, 'aula futura precisa', 'aulas futuras precisam') }} ser resolvida antes.</strong></p>
          <ul class="rows tabular">
            <li v-for="b in d.archive.value.blocking.slice(0, MAX_ROWS)" :key="b.lesson.id">{{ when(b.lesson) }} · {{ archiveBlockLabels[b.reason] }}</li>
            <li v-if="d.archive.value.blocking.length > MAX_ROWS">e mais {{ d.archive.value.blocking.length - MAX_ROWS }}</li>
          </ul>
          <p class="small">Cancele, remova da agenda ou conclua o que for preciso nos detalhes de cada aula.</p>
        </section>

        <template v-if="d.archive.value.regular.length">
          <label class="check">
            <input v-model="d.withdraw.value" type="checkbox">
            <span>Retirar da agenda {{ plural(d.archive.value.regular.length, 'aula regular futura', 'aulas regulares futuras') }}</span>
          </label>
          <ul class="rows tabular">
            <li v-for="l in d.archive.value.regular.slice(0, MAX_ROWS)" :key="l.id">{{ when(l) }}</li>
            <li v-if="d.archive.value.regular.length > MAX_ROWS" class="muted">e mais {{ d.archive.value.regular.length - MAX_ROWS }}</li>
          </ul>
          <p class="small">Ao restaurar um aluno ativo, voltam as aulas da data de retorno em diante.</p>
        </template>
        <p v-else-if="!d.archive.value.blocking.length">Nenhuma aula futura na agenda.</p>
      </template>

      <template v-else-if="!archiving">
        <p class="muted">
          <template v-if="d.wasPaused.value">O aluno estava pausado e continua pausado. Nenhuma aula é recuperada.</template>
          <template v-else>O aluno volta a ficar ativo. As aulas retiradas no arquivamento voltam a partir da data de retorno; as anteriores continuam fora da agenda.</template>
        </p>
        <BaseField v-if="!d.wasPaused.value" v-model="d.date.value" type="date" :min="d.today.value" label="Data de retorno" :error="d.error.value ?? undefined" />

        <section v-if="d.conflictTotal.value" class="notice" role="alert">
          <p><strong>Não é possível restaurar: {{ plural(d.conflictTotal.value, 'conflito de horário', 'conflitos de horário') }}</strong></p>
          <ul class="rows">
            <li v-for="(c, i) in d.conflicts.value" :key="i"><strong>{{ c.date }}</strong>: {{ c.candidate.range }} conflita com {{ c.other.name }} ({{ c.other.range }})</li>
            <li v-if="d.conflictTotal.value > d.conflicts.value.length">e mais {{ d.conflictTotal.value - d.conflicts.value.length }}</li>
          </ul>
        </section>
        <p v-else-if="d.restore.value" role="status">
          {{ returning ? plural(returning, 'aula entrará na agenda', 'aulas entrarão na agenda') : 'Nenhuma aula entrará na agenda agora' }}.
        </p>
      </template>

      <div class="actions">
        <BaseButton variant="secondary" @click="emit('close')">Cancelar</BaseButton>
        <BaseButton v-if="d.available.value" type="submit" :disabled="!d.canConfirm.value">{{ archiving ? 'Confirmar arquivamento' : 'Confirmar restauração' }}</BaseButton>
      </div>
    </form>
  </BaseDrawer>
</template>

<style scoped>
.body { display: grid; gap: var(--space-4); }
p { margin: 0; overflow-wrap: anywhere; }
.notice { display: grid; gap: var(--space-2); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--rose); }
.rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-1); font-size: 14px; }
.check { display: flex; align-items: center; gap: var(--space-3); min-height: 44px; font-weight: 600; cursor: pointer; }
.check input { width: 20px; height: 20px; flex: none; accent-color: var(--primary); }
.actions { display: flex; flex-wrap: wrap; gap: var(--space-2); justify-content: flex-end; }
@media (max-width: 767px) { .actions { flex-direction: column-reverse; } .actions :deep(.btn) { width: 100%; } }
</style>
