import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { studentColors } from '@/mocks/demo'
import { contrastRatio, deltaE76 } from '@/utils/color'

// Os valores de produção são lidos do próprio tokens.css.
const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'tokens.css'), 'utf8')
const declarations = [...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim().toLowerCase()] as const)
const tokens = new Map(declarations)
const token = (name: string): string => {
  const value = tokens.get(name)
  if (!value) throw new Error(`Token ausente: --${name}`)
  return value
}

const ADJUSTED = ['blue', 'teal', 'rose', 'coral', 'amber', 'olive']
const STUDENT_KEYS = ['violet', ...ADJUSTED, 'slate']
const SOFT_BACKGROUNDS = STUDENT_KEYS.map((key) => `student-${key}-soft`)
const TEXT = '#272633'

const pairs = <T>(list: T[]): [T, T][] => list.flatMap((a, i) => list.slice(i + 1).map((b): [T, T] => [a, b]))

describe('cálculos de cor (valores de referência)', () => {
  it('contraste', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2)
  })
  it('ΔE76', () => {
    expect(deltaE76('#000000', '#ffffff')).toBeCloseTo(100, 2)
    expect(deltaE76('#6b5bd2', '#6b5bd2')).toBe(0)
  })
})

describe('contraste dos tons fortes ajustados sobre branco', () => {
  it.each(ADJUSTED)('%s atinge 3:1', (key) => {
    expect(contrastRatio(token(`student-${key}-strong`), '#ffffff')).toBeGreaterThanOrEqual(3)
  })
})

describe('contraste do texto sobre os fundos suaves', () => {
  it('o texto do app é o token avaliado', () => expect(token('text')).toBe(TEXT))

  it.each(SOFT_BACKGROUNDS)('--%s atinge 4,5:1', (name) => {
    expect(contrastRatio(TEXT, token(name))).toBeGreaterThanOrEqual(4.5)
  })

  // --primary-soft não é fundo de texto (só indicadores e anéis) e fica fora do critério de 4,5:1.
  // Um novo token -soft faz este teste falhar até ser classificado.
  it('todo token -soft está classificado', () => {
    const soft = [...tokens.keys()].filter((name) => name.endsWith('-soft'))
    expect(soft.sort()).toEqual([...SOFT_BACKGROUNDS, 'primary-soft'].sort())
  })
})

describe('distinção perceptual em visão normal (ΔE76 ≥ 15)', () => {
  it.each(pairs(ADJUSTED))('%s × %s (ajustados)', (a, b) => {
    expect(deltaE76(token(`student-${a}-strong`), token(`student-${b}-strong`))).toBeGreaterThanOrEqual(15)
  })
  it('vale também entre as oito cores', () => {
    for (const [a, b] of pairs(STUDENT_KEYS)) {
      expect(deltaE76(token(`student-${a}-strong`), token(`student-${b}-strong`)), `${a} × ${b}`).toBeGreaterThanOrEqual(15)
    }
  })
})

describe('integridade dos tokens', () => {
  // Alterar qualquer um destes valores exige autorização e a atualização deste teste.
  it.each([
    ['primary', '#6b5bd2'], ['primary-soft', '#8b7be7'],
    ['student-violet-strong', '#8b7be7'], ['student-slate-strong', '#7d8ba8'],
    ['student-blue-strong', '#6494d5'], ['student-teal-strong', '#4aa18c'], ['student-rose-strong', '#de6d98'],
    ['student-coral-strong', '#e76e44'], ['student-amber-strong', '#b88a24'], ['student-olive-strong', '#859a46'],
    ['student-violet-soft', '#e3dcf7'], ['student-blue-soft', '#d6e3f5'], ['student-teal-soft', '#d3ede6'],
    ['student-rose-soft', '#f8dce7'], ['student-coral-soft', '#fbe0d6'], ['student-amber-soft', '#f8ebc8'],
    ['student-olive-soft', '#e4edcb'], ['student-slate-soft', '#e0e4ee'],
  ])('--%s continua %s', (name, value) => {
    expect(token(name)).toBe(value)
  })

  it('nenhum token de cor de aluno ou primária é redefinido', () => {
    const names = declarations.map(([name]) => name).filter((name) => /^(student-|primary)/.test(name))
    expect(names.length).toBe(new Set(names).size)
  })

  it('continuam as mesmas oito cores de aluno', () => {
    expect(studentColors.map((c) => c.key)).toEqual(STUDENT_KEYS)
    expect([...tokens.keys()].filter((n) => n.startsWith('student-'))).toHaveLength(STUDENT_KEYS.length * 2)
  })
})
