// Os painéis ficam fora do `RouterView`: sem isto, continuariam abertos sobre a tela seguinte.
import type { Router } from 'vue-router'

/** Fecha os painéis a cada mudança de página (inclusive Voltar do navegador e gesto de voltar). */
export function closePanelsOnNavigation(router: Router, close: () => void): () => void {
  return router.afterEach((to, from, failure) => {
    if (!failure && to.path !== from.path) close()
  })
}
