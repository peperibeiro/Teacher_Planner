<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { CircleCheck, Pencil, UserX, X } from '@lucide/vue'
import ActionRow from '@/components/ActionRow.vue'
import BaseButton from '@/components/BaseButton.vue'
import { lessonEnd } from '@/domain/calendar'
import type { LessonOutcome } from '@/domain/lessonOutcome'
import type { Lesson } from '@/domain/types'
import { shortDateTime } from '@/utils/format'
import { statusInfo } from './labels'
import { useLessonOutcome } from './useLessonOutcome'

const props = defineProps<{ lesson: Lesson }>()
const o = useLessonOutcome(() => props.lesson)

const actionLabel: Record<LessonOutcome, string> = {
  completed: 'Marcar como concluída',
  student_absence: 'Registrar falta do aluno',
  teacher_absence: 'Registrar falta da professora',
}

const actionIcon = { completed: CircleCheck, student_absence: UserX, teacher_absence: UserX }

// O botão acionado some da tela: o foco vai para a seção, para não se perder.
const box = ref<HTMLElement | null>(null)
async function run(action: () => void) {
  action()
  await nextTick()
  box.value?.focus()
}
</script>

<template>
  <section ref="box" class="outcome" tabindex="-1" aria-label="Resultado da aula">
    <p v-if="o.waiting.value" class="muted small">
      Conclusão e faltas podem ser registradas após o término, em {{ shortDateTime(lessonEnd(lesson)) }}.
    </p>

    <div v-else-if="o.pending.value" class="confirm">
      <p>Trocar <strong>{{ statusInfo[lesson.status].label }}</strong> por <strong>{{ statusInfo[o.pending.value].label }}</strong>?</p>
      <div class="buttons">
        <BaseButton variant="secondary" @click="run(o.cancel)">Manter como está</BaseButton>
        <BaseButton @click="run(o.confirm)">Confirmar troca</BaseButton>
      </div>
    </div>

    <template v-else-if="o.options.value.length">
      <ActionRow v-if="o.correction.value && !o.correcting.value" :icon="Pencil" @click="run(o.startCorrection)">Corrigir resultado</ActionRow>
      <div v-else class="rows">
        <ActionRow v-for="s in o.options.value" :key="s" :icon="actionIcon[s]" @click="run(() => o.choose(s))">{{ actionLabel[s] }}</ActionRow>
        <ActionRow v-if="o.correcting.value" :icon="X" @click="run(o.cancel)">Cancelar correção</ActionRow>
      </div>
    </template>

    <p class="feedback" role="status">{{ o.feedback.value }}</p>
  </section>
</template>

<style scoped>
.outcome { display: grid; gap: var(--space-3); justify-items: start; }
.outcome:focus { outline: none; }
.confirm { display: grid; gap: var(--space-3); padding: var(--space-3); border-radius: var(--radius-sm); background: var(--lavender); justify-self: stretch; }
.rows { display: grid; gap: var(--space-2); justify-self: stretch; }
.buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
p { margin: 0; }
.feedback:not(:empty) { padding: var(--space-3); border-radius: var(--radius-sm); background: var(--surface-muted); font-weight: 600; justify-self: stretch; }
</style>
