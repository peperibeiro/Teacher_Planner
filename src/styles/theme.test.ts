import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, readTheme, THEME_KEY } from '@/app/theme'
import { useThemeStore } from '@/stores/theme'
import { contrastRatio } from '@/utils/color'

const read = (file: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), file), 'utf8')
const vars = (css: string) => new Map([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1]!, m[2]!]))
const light = vars(read('tokens.css'))
const dark = new Map([...light, ...vars(read('theme-dark.css'))])
const colors = ['violet', 'blue', 'teal', 'rose', 'coral', 'amber', 'olive', 'slate']

describe.each([['claro', light], ['escuro', dark]] as const)('contraste no tema %s', (_, t) => {
  const ratio = (a: string, b: string) => contrastRatio(t.get(a)!, t.get(b)!)

  it.each(['bg', 'surface', 'surface-muted', 'lavender', 'sky', 'mint', 'rose', ...colors.map((c) => `student-${c}-soft`)])(
    'texto sobre --%s atinge 4,5:1', (bg) => expect(ratio('text', bg)).toBeGreaterThanOrEqual(4.5))

  it.each([['text-muted', 'surface'], ['text-muted', 'bg'], ['primary-strong', 'surface'], ['primary-strong', 'lavender'],
    ['danger', 'surface'], ['danger', 'rose'], ['on-primary', 'primary'], ['on-primary', 'primary-hover']])(
    '--%s sobre --%s atinge 4,5:1', (a, b) => expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5))

  it('contorno de campo e cores de aluno atingem 3:1', () => {
    for (const fg of ['field-border', ...colors.map((c) => `student-${c}-strong`)]) expect(ratio(fg, 'surface'), fg).toBeGreaterThanOrEqual(3)
  })
})

describe('preferência de tema', () => {
  const stored = new Map<string, string>()
  const storage = { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) }
  const root = { dataset: {} as Record<string, string> }
  const meta = { setAttribute: vi.fn() }
  const doc = { documentElement: root, querySelector: () => meta } as unknown as Document
  afterEach(() => {
    stored.clear()
    vi.unstubAllGlobals()
  })

  it('alterna, aplica no documento, grava e é restaurada ao recarregar', () => {
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('document', doc)
    setActivePinia(createPinia())
    const first = useThemeStore()
    expect([first.theme, root.dataset.theme]).toEqual(['light', 'light'])
    first.toggle()
    expect([first.theme, root.dataset.theme, stored.get(THEME_KEY)]).toEqual(['dark', 'dark', 'dark'])
    setActivePinia(createPinia()) // novo carregamento da página
    expect(useThemeStore().theme).toBe('dark')
  })

  it('sem armazenamento, usa o claro e não quebra', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('bloqueado') } })
    expect(readTheme()).toBe('light')
    applyTheme('dark', undefined)
  })

  it('index.html lê a mesma chave antes da primeira pintura', () => {
    expect(read('../../index.html')).toContain(THEME_KEY)
  })
})
