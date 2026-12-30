<script setup lang="ts">
import ComplementForm from './ComplementForm.vue'
import { composition, durationLabel } from '@/domain/price'
import { computed, reactive, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import { allocationUnverified, balanceOf, chargeStatus, isOverdue, compositionOf, paidCents, situationLabel, statusLabel, type Charge, hourlyOf, makeupPrice, type LessonAmount, type ReviewItem } from '@/domain/finance'
import { formatKeyBr } from '@/domain/dateKey'
import { clock, dayKey } from '@/domain/calendar'
import { centsToInput, formatCents, parseMoneyToCents } from '@/domain/money'
import { useDataStore } from '@/stores/data'
import { useFinanceStore } from '@/stores/finance'
import { studentOptions } from './options'

const props = defineProps<{ month: string; studentId: string }>()
const data = useDataStore()
const fin = useFinanceStore()
const amountOf = (r: ReviewItem): LessonAmount => {
  if (r.lesson.kind === 'makeup') return makeupPrice(r.lesson, data.studentsById[r.lesson.studentId]) ?? { priceCents: 0 }
  const l = r.origin ?? r.lesson
  return { priceCents: l.priceCents, hourly: hourlyOf(l) }
}
const unverified = (c: Charge) => allocationUnverified(c, new Map(data.allLessons.map((l) => [l.id, l])))
const originCancelled = (c: Charge) => !c.cancelledAt && fin.charges.some((o) => c.complement?.originChargeIds.includes(o.id) && o.cancelledAt)
const originsOf = (c: Charge) => {
  const names = fin.charges.filter((o) => c.complement?.originChargeIds.includes(o.id)).map((o) => o.description)
  return names.length ? ` (origem: ${names.join('; ')})` : ''
}

const filter = ref('all')
const allMonths = ref(false)
const filters = [{ value: 'all', label: 'Todas' }, { value: 'pending', label: 'Pendente' }, { value: 'partial', label: 'Parcialmente paga' }, { value: 'paid', label: 'Paga' }, { value: 'overdue', label: 'Vencida' }, { value: 'cancelled', label: 'Cancelada' }]
const list = computed(() => fin.charges
  .filter((c) => (allMonths.value || c.date.startsWith(props.month)) && (!props.studentId || c.studentId === props.studentId))
  .filter((c) => filter.value === 'all' || (filter.value === 'overdue' ? isOverdue(c, fin.payments, fin.today) : chargeStatus(c, fin.payments) === filter.value))
  .sort((a, b) => b.date.localeCompare(a.date)))

const editing = ref<string | null>(null) // id, 'new' ou fechado
const form = reactive({ studentId: '', lessonId: '', description: '', amount: '', date: '', due: '' })
const error = ref('')
const lessonOptions = computed(() => [{ value: '', label: 'Sem aula vinculada' }, ...data.allLessons
  .filter((l) => l.studentId === form.studentId && !l.agendaRemoval)
  .sort((a, b) => b.start.getTime() - a.start.getTime())
  .map((l) => ({ value: l.id, label: `${formatKeyBr(dayKey(l.start))} ${clock(l.start)}` }))])

function open(charge?: Charge) {
  error.value = ''
  editing.value = charge?.id ?? 'new'
  Object.assign(form, charge
    ? { studentId: charge.studentId, lessonId: charge.lessonId ?? '', description: charge.description, amount: centsToInput(charge.amountCents), date: charge.date, due: charge.due }
    : { studentId: props.studentId, lessonId: '', description: '', amount: '', date: fin.today, due: fin.today })
}
function save() {
  const values = { studentId: form.studentId, description: form.description, amountCents: parseMoneyToCents(form.amount) ?? 0, date: form.date, due: form.due }
  const result = editing.value === 'new' ? fin.addCharge(values, form.lessonId || undefined) : fin.updateCharge(editing.value!, values)
  if (result.ok) editing.value = null
  else error.value = result.error
}
const confirming = ref<string | null>(null)
function cancel(id: string) {
  const result = fin.voidCharge(id)
  error.value = result.ok ? '' : result.error
  confirming.value = null
}
const nameOf = (id: string) => data.studentsById[id]?.name ?? 'Aluno'
const divergent = computed(() => fin.charges.flatMap((c) => {
  const reason = !props.studentId || c.studentId === props.studentId ? fin.attentionOf(c) : null
  return reason ? [{ charge: c, reason, lesson: data.allLessons.find((l) => l.id === c.lessonId) }] : []
}))
const decideError = ref('')
function decide(id: string, decision: 'keep' | 'cancel') {
  const result = fin.reviewCharge(id, decision)
  decideError.value = result.ok ? '' : result.error
}
const reviewError = ref('')
function resolve(event: string, charge: boolean) {
  reviewError.value = fin.resolveReview(event, charge) ? '' : 'Não há valor nesta aula. Se for o caso, crie uma cobrança manual.'
}
</script>

<template>
  <div class="stack">
    <BaseCard v-if="divergent.length" as="section">
      <h2>Cobranças a conferir ({{ divergent.length }})</h2>
      <p class="muted small">A aula mudou depois do lançamento. Valor e pagamentos continuam como estão.</p>
      <ul class="fin-list">
        <li v-for="d in divergent" :key="d.charge.id">
          <div class="fin-head"><span>{{ nameOf(d.charge.studentId) }} · {{ d.charge.description }}</span><span class="tabular">{{ formatCents(d.charge.amountCents) }}</span></div>
          <span v-if="d.lesson" class="small">Aula: {{ formatKeyBr(dayKey(d.lesson.start)) }} {{ clock(d.lesson.start) }}</span>
          <span class="small fin-error">{{ d.reason }}</span>
          <div class="fin-actions">
            <BaseButton variant="secondary" :aria-label="`Manter cobrança: ${nameOf(d.charge.studentId)}, ${d.charge.description}`" @click="decide(d.charge.id, 'keep')">Manter cobrança</BaseButton>
            <BaseButton variant="ghost" :aria-label="`Cancelar cobrança divergente: ${nameOf(d.charge.studentId)}, ${d.charge.description}`" @click="decide(d.charge.id, 'cancel')">Cancelar cobrança</BaseButton>
          </div>
        </li>
      </ul>
      <p v-if="decideError" class="fin-error" role="alert">{{ decideError }}</p>
    </BaseCard>

    <BaseCard v-if="fin.reviews.length" as="section">
      <h2>Para revisar ({{ fin.reviews.length }})</h2>
      <p class="muted small">Nada é cobrado sem a sua decisão.</p>
      <ul class="fin-list">
        <li v-for="r in fin.reviews.filter((x) => !props.studentId || x.lesson.studentId === props.studentId)" :key="r.event">
          <div class="fin-head"><span>{{ nameOf(r.lesson.studentId) }} · {{ formatKeyBr(dayKey(r.lesson.start)) }}</span><span v-if="!r.excess" class="tabular">{{ formatCents(amountOf(r).priceCents) }}</span></div>
          <span v-if="!r.excess && amountOf(r).hourly" class="small muted">{{ composition(amountOf(r).hourly!.rateCents, amountOf(r).hourly!.minutes) }}</span>
          <span v-if="r.ambiguous" class="small fin-error">Cobertura ambígua: nada pode ser lançado aqui até revisar as cobranças anteriores.</span>
          <span v-if="r.excess" class="small">Reposição de {{ durationLabel(r.lesson.durationMinutes) }}; já cobrado nas aulas originais: {{ r.excess.billedMinutes ? durationLabel(r.excess.billedMinutes) : 'nada' }}<template v-if="r.excess.complementMinutes">; em complemento: {{ durationLabel(r.excess.complementMinutes) }}</template>. Excedente de {{ durationLabel(r.excess.minutes) }}, sem cobrança automática.</span>
          <span v-else class="small">{{ r.situation === 'unknown' ? 'Situação ou origem não identificada' : situationLabel[r.situation] }}</span>
          <span v-if="r.paidByComplement" class="small">A hora desta aula já está paga por um complemento de reposição. Para cobrá-la, cancele o complemento antes.</span>
          <ComplementForm v-if="r.excess && !r.ambiguous" :item="r" />
          <div class="fin-actions">
            <BaseButton v-if="!r.excess && !r.paidByComplement && !r.ambiguous" variant="secondary" @click="resolve(r.event, true)">Cobrar</BaseButton>
            <BaseButton variant="ghost" @click="resolve(r.event, false)">{{ r.excess ? 'Sem cobrança adicional' : 'Não cobrar' }}</BaseButton>
          </div>
        </li>
      </ul>
      <p v-if="reviewError" class="fin-error" role="alert">{{ reviewError }}</p>
    </BaseCard>

    <BaseCard as="section">
      <h2>Cobranças</h2>
      <div class="fin-form">
        <BaseSelect v-model="filter" label="Situação" :options="filters" />
        <label class="check"><input v-model="allMonths" type="checkbox" /> Todos os períodos</label>
      </div>
      <p v-if="error && !editing" class="fin-error" role="alert">{{ error }}</p>
      <div v-if="!editing" class="fin-actions"><BaseButton @click="open()">Nova cobrança</BaseButton></div>
      <form v-else class="fin-form" novalidate @submit.prevent="save">
        <BaseSelect v-model="form.studentId" label="Aluno" placeholder="Escolha" :options="studentOptions(data.students)" :disabled="editing !== 'new'" />
        <BaseSelect v-if="editing === 'new'" v-model="form.lessonId" label="Aula relacionada" :options="lessonOptions" />
        <BaseField v-model="form.description" label="Descrição" />
        <BaseField v-model="form.amount" label="Valor (R$)" />
        <BaseField v-model="form.date" type="date" label="Data de referência" />
        <BaseField v-model="form.due" type="date" label="Vencimento" />
        <p v-if="error" class="fin-error wide" role="alert">{{ error }}</p>
        <div class="fin-actions wide">
          <BaseButton type="submit">Salvar cobrança</BaseButton>
          <BaseButton variant="ghost" @click="editing = null">Voltar</BaseButton>
        </div>
      </form>

      <p v-if="!list.length" class="muted">Nenhuma cobrança neste filtro.</p>
      <ul class="fin-list">
        <li v-for="c in list" :key="c.id">
          <div class="fin-head"><span>{{ nameOf(c.studentId) }} · {{ c.description }}</span><span class="tabular">{{ formatCents(c.amountCents) }}</span></div>
          <span class="small">
            {{ statusLabel[chargeStatus(c, fin.payments)] }}<strong v-if="isOverdue(c, fin.payments, fin.today)" class="fin-error"> · Vencida</strong>
            · {{ c.source === 'auto' ? 'automática' : 'manual' }} · referência {{ formatKeyBr(c.date) }} · vence {{ formatKeyBr(c.due) }}
          </span>
          <span v-if="compositionOf(c)" class="small muted tabular">{{ compositionOf(c) }}</span>
          <span v-if="unverified(c)" class="small fin-error">Distribuição entre as aulas originais não registrada: revisão manual.</span>
          <span v-if="c.complement" class="small muted">Complemento: {{ durationLabel(c.complement.excessMinutes) }} além de {{ c.complement.billedMinutes ? durationLabel(c.complement.billedMinutes) : '0 min' }} já cobrados{{ originsOf(c) }}.<template v-if="c.complement.replacesChargeId"> Substitui um complemento cancelado.</template></span>
          <span v-if="originCancelled(c)" class="small fin-error">Uma cobrança de origem foi cancelada. Se for o caso, cancele este complemento e lance outro.</span>
          <span class="small tabular">Pago {{ formatCents(paidCents(c.id, fin.payments)) }} · saldo {{ formatCents(balanceOf(c, fin.payments)) }}</span>
          <span v-if="fin.attentionOf(c)" class="small fin-error">A aula mudou depois do lançamento. Revise esta cobrança.</span>
          <span v-for="(r, i) in c.reviews" :key="i" class="small muted">Revisada em {{ formatKeyBr(dayKey(r.decidedAt)) }}: {{ r.decision === 'keep' ? 'mantida' : 'cancelada' }}. {{ r.reason }}</span>
          <div v-if="!c.cancelledAt" class="fin-actions">
            <BaseButton variant="ghost" :aria-label="`Editar: ${nameOf(c.studentId)}, ${c.description}`" @click="open(c)">Editar</BaseButton>
            <template v-if="confirming === c.id">
              <BaseButton variant="secondary" @click="cancel(c.id)">Confirmar cancelamento</BaseButton>
              <BaseButton variant="ghost" @click="confirming = null">Manter</BaseButton>
            </template>
            <BaseButton v-else variant="ghost" :aria-label="`Cancelar: ${nameOf(c.studentId)}, ${c.description}`" @click="confirming = c.id">Cancelar cobrança</BaseButton>
          </div>
        </li>
      </ul>
    </BaseCard>
  </div>
</template>

<style scoped src="./finance.css"></style>
<style scoped>
.check { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; align-self: end; }
.fin-actions { margin-block: var(--space-2); }
form { margin-block: var(--space-3); }
</style>
