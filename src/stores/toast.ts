// Aviso temporário global, com uma ação opcional (ex.: "Desfazer"). Um aviso por vez: o novo substitui o anterior.
// Independe de qualquer componente de origem: a ação é uma função, então funciona mesmo depois de o painel fechar.
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

/** Tempo de exibição. Pausa enquanto o ponteiro ou o foco estão sobre o aviso. */
export const TOAST_MS = 6000

export interface ToastAction { label: string; run: () => void }
export interface Toast { id: number; message: string; tone: 'info' | 'error'; action?: ToastAction }

export const useToastStore = defineStore('toast', () => {
  const current = shallowRef<Toast | null>(null)
  let seq = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let endsAt = 0
  let remaining = TOAST_MS

  const clear = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
  function arm(ms: number) {
    clear()
    remaining = ms
    endsAt = Date.now() + ms
    timer = setTimeout(() => dismiss(), ms)
  }

  function show(input: { message: string; tone?: 'info' | 'error'; action?: ToastAction }): number {
    const id = ++seq
    current.value = { id, message: input.message, tone: input.tone ?? 'info', action: input.action }
    arm(TOAST_MS)
    return id
  }
  /** Sem `id`, fecha o aviso atual; com `id`, só se ainda for aquele. */
  function dismiss(id?: number) {
    if (id !== undefined && current.value?.id !== id) return
    clear()
    current.value = null
  }
  /** Executa a ação UMA vez: o aviso fecha antes de ela rodar, então um segundo clique não faz nada. */
  function runAction() {
    const toast = current.value
    if (!toast?.action) return
    dismiss(toast.id)
    toast.action.run()
  }
  function pause() {
    if (timer === undefined) return
    remaining = Math.max(0, endsAt - Date.now())
    clear()
  }
  function resume() {
    if (current.value && timer === undefined) arm(Math.max(1500, remaining))
  }

  return { current, show, dismiss, runAction, pause, resume }
})
