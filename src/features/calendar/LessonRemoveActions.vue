<script setup lang="ts">
import { Trash2 } from '@lucide/vue'
import ActionRow from '@/components/ActionRow.vue'
import type { Lesson } from '@/domain/types'
import { useLessonRemoval } from './useLessonRemoval'

const props = defineProps<{ lesson: Lesson }>()
const r = useLessonRemoval(() => props.lesson)
</script>

<template>
  <section v-if="r.available.value || r.blockedByCancellation.value" class="remove" aria-label="Remover da agenda">
    <template v-if="r.available.value">
      <p class="muted small">Use quando a aula foi agendada por engano ou não vai acontecer. Ela sai da agenda sem virar cancelamento nem falta, e você pode desfazer logo em seguida.</p>
      <ActionRow :icon="Trash2" danger @click="r.remove">Remover da agenda</ActionRow>
    </template>
    <p v-else class="muted small">{{ r.blockedMessage.value }}</p>
  </section>
</template>

<style scoped>
.remove { display: grid; gap: var(--space-2); justify-items: start; padding-top: var(--space-4); border-top: 1px solid var(--border); }
p { margin: 0; }
</style>
