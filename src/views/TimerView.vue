<script setup lang="ts">
import { Pause, Play, RotateCcw, Square } from '@lucide/vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import BaseCard from '@/components/BaseCard.vue'
import BaseField from '@/components/BaseField.vue'
import BaseSelect from '@/components/BaseSelect.vue'
import DataState from '@/components/DataState.vue'
import { toSP } from '@/domain/time'
import { MAX_MINUTES } from '@/domain/timer'
import { useDataStore } from '@/stores/data'
import { useTimerStore } from '@/stores/timer'
import { shortDateTime } from '@/utils/format'

const data = useDataStore()
const timer = useTimerStore()
onMounted(timer.tick)

const two = (n: number) => String(n).padStart(2, '0')
function clock(ms: number, up = false) {
  const total = (up ? Math.ceil : Math.floor)(ms / 1000)
  const h = Math.floor(total / 3600)
  return `${h ? `${h}:` : ''}${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`
}
const when = (ms: number) => shortDateTime(toSP(new Date(ms)))
const hour = (ms: number) => { const d = toSP(new Date(ms)); return `${two(d.getHours())}:${two(d.getMinutes())}` }

/** Com sessão, vale a cópia guardada nela; sem, a aula escolhida. */
const shown = computed(() => {
  const s = timer.session
  if (s) return { name: s.studentName, start: s.lessonStart, minutes: s.scheduledMinutes }
  const l = timer.lesson
  return l ? { name: data.studentsById[l.studentId]!.name, start: l.start.getTime(), minutes: l.durationMinutes } : null
})
const options = computed(() => timer.available.slice(0, 30).map((l) => ({ value: l.id, label: `${when(l.start.getTime())} · ${data.studentsById[l.studentId]!.name}` })))
const selected = computed({ get: () => timer.session?.lessonId ?? timer.lesson?.id ?? '', set: (id: string) => timer.select(id) })
const stateLabel = computed(() => ({ running: 'Em andamento', paused: 'Pausado', finished: 'Tempo encerrado' })[timer.session?.state ?? 'running'])

const minutes = ref('')
watch(() => [timer.chosenMinutes, timer.lesson?.id], () => { minutes.value = String(timer.chosenMinutes || '') }, { immediate: true })
const durationError = ref('')
function applyDuration() {
  durationError.value = timer.setDuration(Number(minutes.value)) ? '' : `Use um número inteiro de 1 a ${MAX_MINUTES}.`
}

const form = reactive({ enabled: timer.settings.enabled, interval: String(timer.settings.intervalMinutes), message: timer.settings.message })
const settingsMessage = ref('')
function saveSettings() {
  const ok = timer.setSettings({ enabled: form.enabled, intervalMinutes: Number(form.interval), message: form.message })
  settingsMessage.value = ok ? 'Alertas salvos.' : `O intervalo precisa ser um número inteiro de 1 a ${MAX_MINUTES}.`
}
</script>

<template>
  <div class="page">
    <h1>Temporizador</h1>

    <DataState :status="data.status" :error="data.error" @retry="data.load">
      <BaseCard v-if="!shown" as="section">
        <p class="name">Nenhuma aula disponível</p>
        <p class="muted">Não há aula em andamento nem futura para cronometrar.</p>
      </BaseCard>
      <BaseCard v-else as="section" class="main" aria-label="Sessão">
        <BaseSelect v-model="selected" label="Aula" :options="options" :disabled="timer.locked" :hint="timer.locked ? 'Encerre a sessão para trocar de aula.' : undefined" />
        <div>
          <p class="name">{{ shown.name }}</p>
          <p class="muted small">{{ when(shown.start) }} · duração cadastrada: {{ shown.minutes }} min</p>
        </div>

        <p v-if="timer.session" class="state" role="status">{{ stateLabel }}</p>
        <p class="big tabular" role="timer" aria-label="Tempo restante">{{ clock(timer.remaining, true) }}</p>
        <dl>
          <div><dt>Decorrido</dt><dd class="tabular">{{ clock(timer.elapsed) }}</dd></div>
          <div><dt>Restante</dt><dd class="tabular">{{ clock(timer.remaining, true) }}</dd></div>
          <div><dt>Término previsto</dt><dd class="tabular">{{ timer.expectedEnd ? hour(timer.expectedEnd) : '—' }}</dd></div>
        </dl>

        <div class="buttons">
          <BaseButton v-if="!timer.session" @click="timer.start()"><Play :size="18" aria-hidden="true" />Iniciar</BaseButton>
          <template v-else>
            <BaseButton v-if="timer.session.state === 'running'" @click="timer.pause()"><Pause :size="18" aria-hidden="true" />Pausar</BaseButton>
            <BaseButton v-if="timer.session.state === 'paused'" @click="timer.resume()"><Play :size="18" aria-hidden="true" />Continuar</BaseButton>
            <BaseButton variant="secondary" @click="timer.restart()"><RotateCcw :size="18" aria-hidden="true" />Reiniciar</BaseButton>
            <BaseButton variant="ghost" @click="timer.stop()"><Square :size="18" aria-hidden="true" />Encerrar</BaseButton>
          </template>
        </div>

        <form v-if="timer.session?.state !== 'finished'" class="duration" novalidate @submit.prevent="applyDuration">
          <BaseField v-model="minutes" type="number" label="Duração desta sessão (min)" hint="Não altera a agenda." :error="durationError || undefined" />
          <BaseButton type="submit" variant="secondary">Aplicar</BaseButton>
        </form>
        <p class="muted small">O temporizador não conclui a aula nem muda a situação dela.</p>
      </BaseCard>
    </DataState>

    <BaseCard as="section" class="settings" aria-labelledby="timer-alerts">
      <h2 id="timer-alerts">Alertas</h2>
      <p class="small">Sempre ativos: faltando 10 minutos (em sessões com mais de 10) e no término.</p>
      <form novalidate @submit.prevent="saveSettings">
        <label class="check"><input v-model="form.enabled" type="checkbox" />Aviso personalizado por tempo decorrido</label>
        <BaseField v-model="form.interval" type="number" label="Intervalo (min)" />
        <BaseField v-model="form.message" label="Mensagem" />
        <BaseButton type="submit" variant="secondary">Salvar alertas</BaseButton>
        <p class="small" role="status">{{ settingsMessage }}</p>
      </form>

      <h2>Notificações do navegador</h2>
      <p v-if="timer.permission === 'granted'" class="small">Ativadas. Os avisos também aparecem fora desta aba, com o app aberto.</p>
      <p v-else-if="timer.permission === 'denied'" class="small">Bloqueadas no navegador. Os avisos continuam aparecendo aqui na tela; para receber fora dela, libere nas configurações do site.</p>
      <p v-else-if="timer.permission === 'unsupported'" class="small">Este navegador não oferece notificações. Os avisos aparecem na tela.</p>
      <BaseButton v-else variant="secondary" @click="timer.requestPermission()">Permitir notificações</BaseButton>
    </BaseCard>
  </div>
</template>

<style scoped>
.page { display: grid; gap: var(--space-4); grid-template-columns: minmax(0, 1fr); max-width: 640px; }
.main, .settings, .settings form { display: grid; gap: var(--space-3); }
p, dd { margin: 0; }
h2 { font-size: 20px; }
.name { font-weight: 700; font-size: 20px; overflow-wrap: anywhere; }
.state { font-weight: 600; text-align: center; }
.big { font-size: clamp(48px, 14vw, 80px); font-weight: 700; text-align: center; line-height: 1.1; }
dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-2); margin: 0; text-align: center; }
dt { font-size: 13px; color: var(--text-muted); }
dd { font-weight: 600; }
.buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); }
.duration { display: flex; flex-wrap: wrap; align-items: flex-end; gap: var(--space-2); }
.check { display: flex; align-items: center; gap: var(--space-3); min-height: 44px; }
.check input { width: 20px; height: 20px; accent-color: var(--primary); }
</style>
