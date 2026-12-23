<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { X } from '@lucide/vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()
const panel = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

// O teclado é tratado no documento: Esc continua fechando mesmo se o foco se perder
// (por exemplo, quando o botão focado some da lista depois de uma ação).
watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    opener = document.activeElement as HTMLElement | null
    document.addEventListener('keydown', onKey)
    await nextTick()
    panel.value?.focus()
  } else {
    document.removeEventListener('keydown', onKey)
    opener?.focus()
  }
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') return emit('close')
  if (e.key !== 'Tab' || !panel.value) return
  const items = panel.value.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,[tabindex]:not([tabindex="-1"])')
  if (items.length === 0) return
  const first = items[0]!, last = items[items.length - 1]!
  if (!panel.value.contains(document.activeElement)) { e.preventDefault(); first.focus(); return }
  // O painel recebe o foco ao abrir: Shift+Tab a partir dele também volta para o último item.
  if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.value)) { e.preventDefault(); last.focus() }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="scrim" @click.self="emit('close')">
      <aside ref="panel" class="drawer" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1">
        <header>
          <h2>{{ title }}</h2>
          <button type="button" class="close" aria-label="Fechar" @click="emit('close')"><X :size="22" /></button>
        </header>
        <div class="body"><slot /></div>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim { position: fixed; inset: 0; z-index: 50; background: rgb(39 38 51 / 40%); display: flex; justify-content: flex-end; }
.drawer { width: min(400px, 100%); height: 100%; background: var(--surface); padding: var(--space-5); overflow-y: auto; box-shadow: var(--shadow); }
header { display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-4); }
.close { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--text); cursor: pointer; }
.close:hover { background: var(--lavender); }
@media (max-width: 767px) {
  .scrim { align-items: flex-end; }
  .drawer { height: auto; max-height: 85dvh; border-radius: var(--radius-lg) var(--radius-lg) 0 0; padding-bottom: calc(var(--space-5) + env(safe-area-inset-bottom)); }
}
</style>
