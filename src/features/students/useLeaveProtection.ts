// Liga a proteção ao componente do formulário: navegação interna e saída da página.
import { onBeforeUnmount, onMounted } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { createLeaveGuard } from './leaveGuard'

export function useLeaveProtection(isDirty: () => boolean) {
  const guard = createLeaveGuard(isDirty)

  onBeforeRouteLeave(() => guard.confirmLeave())
  // Trocar de aluno na mesma rota também descarta o formulário.
  onBeforeRouteUpdate((to, from) => (to.params.id === from.params.id ? true : guard.confirmLeave()))

  onMounted(() => window.addEventListener('beforeunload', guard.beforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', guard.beforeUnload))

  return guard
}
