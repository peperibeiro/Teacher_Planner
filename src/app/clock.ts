// Mantém o relógio reativo em dia: periodicamente e quando a aba volta a ficar visível ou ganha foco.
export const CLOCK_INTERVAL_MS = 30_000

interface Targets {
  win: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
  doc: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> & { visibilityState?: string }
}

let stopCurrent: (() => void) | undefined

/** Há sempre no máximo um relógio: iniciar de novo encerra o anterior. Devolve a função de encerramento. */
export function startClock(tick: () => void, { win, doc }: Targets = { win: window, doc: document }): () => void {
  stopCurrent?.()
  const onVisible = () => { if (doc.visibilityState !== 'hidden') tick() }
  const timer = setInterval(tick, CLOCK_INTERVAL_MS)
  win.addEventListener('focus', tick)
  doc.addEventListener('visibilitychange', onVisible)
  const stop = () => {
    clearInterval(timer)
    win.removeEventListener('focus', tick)
    doc.removeEventListener('visibilitychange', onVisible)
    if (stopCurrent === stop) stopCurrent = undefined
  }
  stopCurrent = stop
  tick()
  return stop
}
