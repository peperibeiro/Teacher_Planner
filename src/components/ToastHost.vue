<script setup lang="ts">
// Exibe o aviso temporário (stores/toast.ts). Região ao vivo; a ação recebe o foco para quem usa teclado.
import { X } from '@lucide/vue'
import { nextTick, ref, watch } from 'vue'
import BaseButton from '@/components/BaseButton.vue'
import { useToastStore } from '@/stores/toast'

const toast = useToastStore()
const box = ref<HTMLElement | null>(null)
let previous: HTMLElement | null = null
// O foco que o próprio aviso se dá ao aparecer NÃO pausa o tempo; só o foco que a pessoa move depois (ou o mouse).
let programmaticFocus = false
const onFocusIn = () => { if (!programmaticFocus) toast.pause() }

watch(() => toast.current?.id, async (id, old) => {
  if (id !== undefined && old === undefined) previous = document.activeElement as HTMLElement | null
  // Só um aviso NOVO recebe o foco; voltar a um anterior (porque o último fechou) não.
  if (id !== undefined && (old === undefined || id > old) && toast.current?.action) {
    await nextTick()
    programmaticFocus = true
    box.value?.querySelector<HTMLElement>(`[data-toast="${id}"] [data-toast-action]`)?.focus()
    programmaticFocus = false
  }
  if (id === undefined && old !== undefined) {
    // Só devolve o foco se ele ficou perdido; se a pessoa foi para outro lugar, não o tira de lá.
    if (document.activeElement === document.body || !document.activeElement) {
      if (previous && document.contains(previous)) previous.focus()
    }
    previous = null
  }
})
</script>

<template>
  <div ref="box" class="toast-region" @mouseenter="toast.pause()" @mouseleave="toast.resume()" @focusin="onFocusIn" @focusout="toast.resume()">
    <div v-for="t in toast.items" :key="t.id" :data-toast="t.id" class="toast" :class="`toast--${t.tone}`" :role="t.tone === 'error' ? 'alert' : 'status'">
      <span class="msg">{{ t.message }}</span>
      <BaseButton v-if="t.action" data-toast-action variant="secondary" @click="toast.runAction(t.id)">{{ t.action.label }}</BaseButton>
      <button type="button" class="close" aria-label="Fechar aviso" @click="toast.dismiss(t.id)"><X :size="18" aria-hidden="true" /></button>
    </div>
  </div>
</template>

<style scoped>
.toast-region { position: fixed; z-index: 60; left: var(--space-4); right: var(--space-4); bottom: calc(var(--space-5) + env(safe-area-inset-bottom)); display: flex; flex-direction: column; align-items: center; gap: var(--space-2); max-height: 60dvh; overflow-y: auto; pointer-events: none; }
.toast { pointer-events: auto; display: flex; align-items: center; gap: var(--space-3); max-width: 520px; padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4); border-radius: 999px; background: var(--nav-dark); color: #fff; box-shadow: var(--shadow); }
.toast--error { border-radius: var(--radius); align-items: flex-start; padding-block: var(--space-3); }
.msg { flex: 1; min-width: 0; overflow-wrap: anywhere; font-weight: 600; }
.close { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: #fff; cursor: pointer; }
.close:hover { background: rgb(255 255 255 / 14%); }
.close:focus-visible { box-shadow: 0 0 0 3px var(--nav-dark), 0 0 0 5px var(--primary-soft); }
@media (max-width: 767px) { .toast-region { bottom: calc(96px + env(safe-area-inset-bottom)); } }
</style>
