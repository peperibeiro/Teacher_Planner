import { describe, expect, it } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import type { Student } from '@/domain/types'
import BaseField from './BaseField.vue'
import BaseSelect from './BaseSelect.vue'
import BaseTextarea from './BaseTextarea.vue'
import ColorPicker from './ColorPicker.vue'
import { colorUsage } from './colorUsage'

const render = (component: Component, props: Record<string, unknown>) => renderToString(createSSRApp({ render: () => h(component, props) }))
const attr = (html: string, tag: string, name: string) => html.match(new RegExp(`<${tag}\\b[^>]*?\\s${name}="([^"]*)"`))?.[1]

const fields: [string, Component, string, Record<string, unknown>][] = [
  ['BaseField', BaseField, 'input', {}],
  ['BaseSelect', BaseSelect, 'select', { options: [{ value: 'a', label: 'Opção A' }] }],
  ['BaseTextarea', BaseTextarea, 'textarea', {}],
]

describe.each(fields)('%s', (_, component, tag, extra) => {
  it('associa o label ao controle', async () => {
    const html = await render(component, { label: 'Nome', ...extra })
    expect(attr(html, 'label', 'for')).toBeTruthy()
    expect(attr(html, tag, 'id')).toBe(attr(html, 'label', 'for'))
    expect(html).toContain('Nome')
  })

  it('sem dica nem erro, não declara aria-invalid nem aria-describedby', async () => {
    const html = await render(component, { label: 'Nome', ...extra })
    expect(html).not.toContain('aria-invalid')
    expect(html).not.toContain('aria-describedby')
  })

  it('com dica e erro, marca inválido e referencia os dois', async () => {
    const html = await render(component, { label: 'Nome', hint: 'Uma dica', error: 'Um erro', ...extra })
    const id = attr(html, tag, 'id')
    expect(attr(html, tag, 'aria-invalid')).toBe('true')
    expect(attr(html, tag, 'aria-describedby')).toBe(`${id}-h ${id}-e`)
    expect(html).toContain(`id="${id}-h"`)
    expect(html).toContain(`id="${id}-e"`)
    expect(html).toContain('Um erro')
  })
})

describe('BaseField (uso existente)', () => {
  it('mantém tipo de texto, placeholder e valor', async () => {
    const html = await render(BaseField, { label: 'Nome', placeholder: 'Seu nome', modelValue: 'Ana' })
    expect(attr(html, 'input', 'type')).toBe('text')
    expect(attr(html, 'input', 'placeholder')).toBe('Seu nome')
    expect(attr(html, 'input', 'value')).toBe('Ana')
  })
})

describe('ColorPicker', () => {
  const colors = [{ key: 'violet', label: 'Lilás' }, { key: 'blue', label: 'Azul' }]

  it('é um grupo de radios com o nome de cada cor', async () => {
    const html = await render(ColorPicker, { colors, modelValue: 'violet' })
    expect(html).toContain('role="radiogroup"')
    expect(html.match(/type="radio"/g)).toHaveLength(2)
    expect(html).toContain('Lilás')
    expect(html).toContain('Azul')
  })

  it('avisa que a cor está em uso sem desabilitar a opção', async () => {
    const html = await render(ColorPicker, { colors, modelValue: 'blue', usedBy: { blue: ['Lucas Andrade'] } })
    expect(html).toContain('A cor Azul já é usada por Lucas Andrade')
    expect(html).not.toContain('disabled')
  })
})

describe('colorUsage', () => {
  const students = [{ id: 'a', name: 'Ana', colorKey: 'blue' }, { id: 'b', name: 'Bia', colorKey: 'blue' }] as Student[]
  it('agrupa por cor', () => expect(colorUsage(students)).toEqual({ blue: ['Ana', 'Bia'] }))
  it('ignora o aluno em edição', () => expect(colorUsage(students, 'a')).toEqual({ blue: ['Bia'] }))
})
