import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { planSaveStudent } from '@/domain/studentPlan'
import StudentPreview from '@/features/students/StudentPreview.vue'
import { useDataStore } from '@/stores/data'
import { ctxOf, draft, lessonAt } from '@/test/helpers'
import { spDate } from '@/domain/time'
import StudentCreateView from './StudentCreateView.vue'
import StudentEditView from './StudentEditView.vue'

let pinia: Pinia
beforeEach(() => {
  pinia = createPinia()
  setActivePinia(pinia)
})

async function render(component: Component, props: Record<string, unknown> = {}) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/alunos')
  const html = await renderToString(createSSRApp({ render: () => h(component, props) }).use(pinia).use(router))
  return html.replace(/<!--.*?-->/g, '').replace(/\u00a0/g, ' ')
}

describe('tela de cadastro', () => {
  it('mostra os campos, sem horários nem prévia', async () => {
    await useDataStore().load()
    const html = await render(StudentCreateView)
    for (const text of ['Novo aluno', 'Nome completo', 'Nível de inglês', 'Idade (opcional)', 'Objetivo', 'Observações', 'Cor de identificação',
      'Modelo de preço', 'Valor por hora (R$)', 'Participa do controle financeiro', 'Link do Google Meet', 'Link do Google Drive', 'Cobrança por falta do aluno', 'Data inicial', 'Data final (opcional)', 'Adicionar horário', 'Ver prévia']) {
      expect(html).toContain(text)
    }
    expect(html).not.toContain('Horário 1')
    expect(html).not.toContain('Prévia antes de salvar')
    expect(html).not.toContain('Quando a mudança passa a valer?')
  })
})

describe('tela de edição', () => {
  it('vem preenchida, com um bloco por horário e só durações de 15 a 120', async () => {
    await useDataStore().load()
    const html = await render(StudentEditView, { id: 'maria' })
    for (const text of ['value="Maria Clara"', 'value="Intermediate"', 'value="80,00"', 'Horário 1', 'Horário 2', 'value="09:00"', '15 min', '45 min', '120 min']) expect(html).toContain(text)
    expect(html).not.toContain('150 min')
    expect(html).not.toContain('Quando a mudança passa a valer?')
  })

  it('avisa sobre mudança pendente e permite antecipá-la', async () => {
    const data = useDataStore()
    await data.load()
    data.students = data.students.map((s) => (s.id !== 'maria' ? s : {
      ...s, schedule: { ...s.schedule, slots: [{ id: 'slot-9', weekday: 3, startTime: '11:00', durationMinutes: 30, validFrom: '2099-01-07' }] },
    }))
    const html = await render(StudentEditView, { id: 'maria' })
    expect(html).toContain('programada para 07/01/2099')
    expect(html).toContain('Quando a mudança passa a valer?')
    expect(html).toContain('Manter a data já programada')
  })
})

describe('StudentPreview', () => {
  const today = '2026-12-21'

  it('mostra dados, programação, data efetiva e aulas afetadas', async () => {
    const plan = planSaveStudent(ctxOf([], []), draft({ name: 'Carla Dias' }))
    const html = await render(StudentPreview, { plan, studentsById: {}, today })
    for (const text of ['Carla Dias', 'R$ 80,00', 'Seg · 14:00 · 30 min', '21/12/2026 (início das aulas)', '13 aulas', '13 aulas serão criadas, até 15/03/2027', 'Nenhum conflito identificado']) {
      expect(html).toContain(text)
    }
  })

  it('lista os conflitos com nomes, resumindo os excedentes', async () => {
    const other = planSaveStudent(ctxOf([], []), draft({ name: 'Bia' })).student
    const lessons = Array.from({ length: 8 }, (_, i) => lessonAt(`l${i}`, other.id, spDate(2026, 11, 21 + i * 7, 14, 0)))
    const plan = planSaveStudent(ctxOf([other], lessons), draft({ name: 'Carla Dias' }))
    const html = await render(StudentPreview, { plan, studentsById: { [other.id]: other }, today })
    expect(html).toContain('8 conflitos de horário')
    expect(html).toContain('Bia')
    expect(html).toContain('E mais 3.')
    expect(html).not.toContain('Nenhum conflito')
  })
})
