<script setup lang="ts">
// Aviso do temporizador, visível em qualquer tela até ser fechado.
import { BellRing, X } from '@lucide/vue'
import { useTimerStore } from '@/stores/timer'

const timer = useTimerStore()
</script>

<template>
  <div class="region" role="alert" aria-live="assertive">
    <div v-if="timer.alert" class="banner">
      <BellRing :size="22" aria-hidden="true" />
      <div class="text"><strong>{{ timer.alert.title }}</strong><p>{{ timer.alert.body }}</p></div>
      <button type="button" aria-label="Fechar aviso do temporizador" @click="timer.dismiss()"><X :size="18" aria-hidden="true" /></button>
    </div>
  </div>
</template>

<style scoped>
.region { position: fixed; z-index: 60; inset: calc(var(--space-3) + env(safe-area-inset-top, 0px)) var(--space-3) auto; display: flex; justify-content: center; pointer-events: none; }
.banner { display: flex; align-items: center; gap: var(--space-3); width: min(440px, 100%); padding: var(--space-3) var(--space-4); border: 2px solid var(--primary); border-radius: var(--radius); background: var(--surface); color: var(--text); box-shadow: var(--shadow); pointer-events: auto; }
.text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.text p { margin: 0; }
button { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--text); cursor: pointer; }
</style>
