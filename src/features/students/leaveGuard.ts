// Decide se é preciso confirmar antes de sair de um formulário. Sem dependência de componente.
import { ref } from 'vue'

export function createLeaveGuard(isDirty: () => boolean) {
  const open = ref(false)
  let answer: ((leave: boolean) => void) | null = null

  function settle(leave: boolean) {
    open.value = false
    answer?.(leave)
    answer = null
  }

  /** Para os guards do router: `true` libera a navegação. Nunca há mais de uma confirmação aberta. */
  function confirmLeave(): true | Promise<boolean> {
    if (!isDirty()) return true
    answer?.(false) // uma nova tentativa substitui a anterior no mesmo diálogo
    open.value = true
    return new Promise<boolean>((resolve) => { answer = resolve })
  }

  /** Atualizar ou fechar a página: o navegador mostra o aviso nativo. */
  function beforeUnload(event: BeforeUnloadEvent) {
    if (!isDirty()) return
    event.preventDefault()
    event.returnValue = '' // exigido por navegadores mais antigos
  }

  return { open, confirmLeave, keepEditing: () => settle(false), discard: () => settle(true), beforeUnload }
}
