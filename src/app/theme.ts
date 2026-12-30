// Tema claro/escuro. A escolha fica no navegador; sem escolha, vale o claro (identidade aprovada).
// index.html repete a leitura antes da primeira pintura, para a tela não piscar.
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'teacher-planner:theme'
export const THEME_COLOR: Record<Theme, string> = { light: '#28665E', dark: '#16151d' }

export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // armazenamento bloqueado: o tema vale até recarregar
  }
}

export function applyTheme(theme: Theme, doc: Document | undefined = globalThis.document): void {
  if (!doc) return
  doc.documentElement.dataset.theme = theme
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
}
