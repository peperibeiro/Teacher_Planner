<script setup lang="ts">
// Níveis de desenvolvimento: registro manual, separado das avaliações por aula.
import { computed, ref } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import BaseTextarea from '@/components/BaseTextarea.vue'
import { dayKey } from '@/domain/calendar'
import { formatKeyBr } from '@/domain/dateKey'
import { currentLevels, levelHistory, LEVELS, SKILLS, type LevelInput } from '@/domain/levels'
import type { LevelRecord, Student } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { levelErrors, levelLabel, skillLabel } from './labels'

const props = defineProps<{ student: Student }>()
const data = useDataStore()
const current = computed(() => currentLevels(data.developmentLevels, props.student.id))
const history = computed(() => levelHistory(data.developmentLevels, props.student.id))
const skills = SKILLS.map((s) => ({ value: s, label: skillLabel[s] }))
const levels = LEVELS.map((l) => ({ value: l, label: levelLabel[l] }))

const form = ref<LevelInput | null>(null)
const editingId = ref<string | undefined>()
const message = ref('')
const error = ref('')

function start(record?: LevelRecord) {
  editingId.value = record?.id
  form.value = record
    ? { skill: record.skill, level: record.level, date: record.date, note: record.note ?? '' }
    : { skill: '', level: '', date: dayKey(data.now), note: '' }
  message.value = error.value = ''
}
function save() {
  if (!form.value) return
  const result = data.saveLevel(props.student.id, form.value, editingId.value)
  if (!result.ok) { error.value = levelErrors[result.error]; return }
  form.value = null
  message.value = 'Nível salvo.'
}
</script>

<template>
  <BaseCard as="section" aria-labelledby="levels-title">
    <div class="head">
      <h2 id="levels-title">Níveis de desenvolvimento</h2>
      <BaseButton v-if="!student.archive && !form" variant="secondary" @click="start()">Registrar nível</BaseButton>
    </div>
    <dl class="current">
      <div v-for="s in SKILLS" :key="s">
        <dt>{{ skillLabel[s] }}</dt>
        <dd v-if="current[s]"><strong>{{ levelLabel[current[s]!.level] }}</strong><span class="muted small">desde {{ formatKeyBr(current[s]!.date) }}</span></dd>
        <dd v-else class="muted">Não registrado</dd>
      </div>
    </dl>

    <form v-if="form" novalidate @submit.prevent="save">
      <h3>{{ editingId ? 'Editar registro' : 'Novo registro' }}</h3>
      <p v-if="editingId" class="muted small">{{ skillLabel[form.skill as keyof typeof skillLabel] }} · os valores anteriores ficam guardados.</p>
      <BaseSelect v-else v-model="form.skill" label="Habilidade" placeholder="Escolha" :options="skills" />
      <BaseSelect v-model="form.level" label="Nível" placeholder="Escolha" :options="levels" />
      <BaseField v-model="form.date" label="Data" type="date" />
      <BaseTextarea v-model="form.note" label="Observação (opcional)" :rows="2" />
      <p v-if="error" class="small error" role="alert">{{ error }}</p>
      <div class="buttons">
        <BaseButton type="submit">Salvar nível</BaseButton>
        <BaseButton variant="ghost" @click="form = null">Cancelar</BaseButton>
      </div>
    </form>
    <p v-if="message" class="small" role="status">{{ message }}</p>

    <details v-if="history.length">
      <summary>Histórico de níveis ({{ history.length }})</summary>
      <ol>
        <li v-for="r in history" :key="r.id">
          <div class="line">
            <span class="tabular">{{ formatKeyBr(r.date) }} · {{ skillLabel[r.skill] }}: <strong>{{ levelLabel[r.level] }}</strong></span>
            <BaseButton v-if="!student.archive" variant="ghost" :aria-label="`Editar ${skillLabel[r.skill]} de ${formatKeyBr(r.date)}`" @click="start(r)">Editar</BaseButton>
          </div>
          <p v-if="r.note" class="small multiline">{{ r.note }}</p>
          <ul v-if="r.revisions.length" class="muted small">
            <li v-for="(v, i) in r.revisions" :key="i">
              Antes: {{ levelLabel[v.level] }} em {{ formatKeyBr(v.date) }}<template v-if="v.note"> · {{ v.note }}</template> (alterado em {{ formatKeyBr(dayKey(v.replacedAt)) }})
            </li>
          </ul>
        </li>
      </ol>
    </details>
  </BaseCard>
</template>

<style scoped>
.head, .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); }
.head { margin-bottom: var(--space-3); }
h2 { font-size: 20px; }
h3 { font-size: 16px; }
.current { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: var(--space-2); margin: 0; }
.current div { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); }
dt { font-size: 13px; color: var(--text-muted); }
dd { display: grid; margin: 0; }
form { display: grid; gap: var(--space-3); margin-top: var(--space-4); }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
.error { color: var(--danger); font-weight: 600; }
summary { min-height: 44px; padding: var(--space-3) 0 var(--space-2); font-weight: 600; cursor: pointer; }
ol { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
ol > li { padding-bottom: var(--space-2); border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
ul { margin: 0; padding-left: var(--space-4); }
.multiline { white-space: pre-line; }
</style>
