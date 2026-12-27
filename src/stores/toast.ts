// Avisos temporários globais, com uma ação opcional (ex.: "Desfazer"). Aviso COM ação nunca é substituído: fica até
// ser usado, fechado ou vencer. Aviso sem ação substitui só outro sem ação. A ação é uma função, então funciona
// mesmo depois de o painel de origem fechar.
import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'

/** Tempo de exibição. Pausa enquanto o ponteiro ou o foco estão sobre os avisos. */
export const TOAST_MS = 6000

export interface ToastAction { label: string; run: () => void }
export interface Toast { id: number; message: string; tone: 'info' | 'error'; action?: ToastAction }
interface Timer { handle?: ReturnType<typeof setTimeout>; endsAt: number; remaining: number }

export const useToastStore = defineStore('toast', () => {
  const items = shallowRef<Toast[]>([])
  /** O aviso mais recente. */
  const current = computed(() => items.value.at(-1) ?? null)
  const timers = new Map<number, Timer>()
  let seq = 0

  const stop = (t: Timer) => { if (t.handle !== undefined) clearTimeout(t.handle); t.handle = undefined }
  function arm(id: number, ms: number) {
    timers.set(id, { remaining: ms, endsAt: Date.now() + ms, handle: setTimeout(() => dismiss(id), ms) })
  }
  function drop(id: number) {
    const timer = timers.get(id)
    if (timer) stop(timer)
    timers.delete(id)
  }

  function show(input: { message: string; tone?: 'info' | 'error'; action?: ToastAction }): number {
    const id = ++seq
    const next: Toast = { id, message: input.message, tone: input.tone ?? 'info', action: input.action }
    if (!next.action) items.value.filter((t) => !t.action).forEach((t) => drop(t.id))
    items.value = [...items.value.filter((t) => next.action || t.action), next]
    arm(id, TOAST_MS)
    return id
  }
  /** Sem `id`, fecha o mais recente. */
  function dismiss(id = current.value?.id) {
    if (id === undefined) return
    drop(id)
    items.value = items.value.filter((t) => t.id !== id)
  }
  /** Executa a ação UMA vez: o aviso fecha antes de ela rodar, então um segundo clique não faz nada. */
  function runAction(id = current.value?.id) {
    const toast = items.value.find((t) => t.id === id)
    if (!toast?.action) return
    dismiss(toast.id)
    toast.action.run()
  }
  function pause() {
    for (const t of timers.values()) {
      if (t.handle === undefined) continue
      t.remaining = Math.max(0, t.endsAt - Date.now())
      stop(t)
    }
  }
  function resume() {
    for (const [id, t] of timers) if (t.handle === undefined) arm(id, Math.max(1500, t.remaining))
  }

  return { items, current, show, dismiss, runAction, pause, resume }
})
