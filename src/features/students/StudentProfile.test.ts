import { useFinanceStore } from '@/stores/finance'
// Perfil do aluno (Tarefa 9A). Sem DOM: a tela é testada por SSR e a reatividade pelo composable.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, effectScope, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { formatCents } from '@/domain/money'
import { lessonStats, studentPrice } from '@/domain/studentStats'
import type { Student } from '@/domain/types'
import { useDataStore } from '@/stores/data'
import { NOW } from '@/test/helpers'
import StudentDetailView from '@/views/StudentDetailView.vue'
import { useStudentProfile } from './useStudentProfile'

const MEET = 'https://meet.google.com/abc-defg-hij'
const DRIVE = 'https://drive.google.com/drive/folders/maria'
let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

async function setup(over: Partial<Student> = {}) {
  const data = useDataStore()
  await data.load()
  data.students = data.students.map((s) => (s.id === 'maria' ? { ...s, ...over } : s))
  return data
}
const plain = (s: string) => s.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ')
async function render(id = 'maria') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(`/alunos/${id}`)
  return plain(await renderToString(createSSRApp({ render: () => h(StudentDetailView, { id }) }).use(pinia).use(router)))
}
const link = (html: string, label: string) => [...html.matchAll(/<a\b[^>]*>.*?<\/a>/g)].map((m) => m[0]).find((a) => a.includes(label))

describe('dados e navegação', () => {
  it('mostra cabeçalho e informações cadastradas', async () => {
    await setup({ age: 31, objective: 'Falar em reuniões', notes: 'Prefere conversação' })
    const html = await render()
    for (const text of ['Maria Clara', '>MC<', 'Ativo', '31 anos', 'Falar em reuniões', 'Prefere conversação', 'Seg, Qui · 09:00 · 60 min', 'Data inicial', 'Cobrança por falta', 'Não definido']) expect(html).toContain(text)
    expect(html).toContain('var(--student-')
  })

  it('não mostra campos vazios', async () => {
    await setup({ age: undefined, objective: '', notes: '  ' })
    const html = await render()
    for (const label of ['Idade', 'Objetivo', 'Observações', 'Data final']) expect(html).not.toContain(`>${label}<`)
  })

  it('tem links para editar e voltar à lista', async () => {
    await setup()
    const html = await render()
    expect(link(html, 'Editar')).toContain('href="/alunos/maria/editar?origem=perfil"')
    expect(link(html, 'Voltar para Alunos')).toContain('href="/alunos"')
  })

  it('id inexistente', async () => {
    await setup()
    expect(await render('ninguem')).toContain('Aluno não encontrado')
  })
})

describe('links individuais', () => {
  it('abre os links do próprio aluno em nova aba', async () => {
    await setup({ meetUrl: MEET, driveUrl: DRIVE })
    const html = await render()
    for (const [label, url] of [['Acessar aula', MEET], ['Abrir materiais', DRIVE]] as const) {
      const a = link(html, label)!
      expect(a).toContain(`href="${url}"`)
      expect(a).toContain('target="_blank"')
      expect(a).toContain('rel="noopener noreferrer"')
    }
  })

  it('sem link (ou link inseguro) informa e oferece o cadastro', async () => {
    await setup({ meetUrl: undefined, driveUrl: 'http://drive.google.com/x' })
    const html = await render()
    expect(link(html, 'Acessar aula')).toBeUndefined()
    expect(link(html, 'Abrir materiais')).toBeUndefined()
    expect(html).toContain('Link do Google Meet não cadastrado')
    expect(html).toContain('Link do Google Drive não cadastrado')
    expect(link(html, 'Cadastrar link')).toContain('href="/alunos/maria/editar?origem=perfil"')
  })
})

describe('análise e estimativas', () => {
  it('usa lessonStats e os cálculos do Financeiro só com o que é do aluno', async () => {
    const data = await setup()
    const maria = data.studentsById.maria!
    const own = data.lessons.filter((l) => l.studentId === 'maria')
    const p = effectScope().run(() => useStudentProfile(() => maria))!
    expect(p.stats.value).toEqual(lessonStats(own))
    expect(p.price.value).toEqual(studentPrice(maria, data.now))
    expect(p.finance.value).toEqual(useFinanceStore().overview(undefined, 'maria'))
    const html = await render()
    expect(html).toContain(plain(formatCents(p.finance.value.horizon.cents)))
    expect(html).toContain(plain(formatCents(p.finance.value.forecast.cents)))
    expect(html).toContain('Recebido neste mês')
    expect(html).toContain('Previsão não é cobrança')
  })
})

describe('situação', () => {
  const button = (html: string, label: string) => new RegExp(`<button[^>]*>(?:(?!</button>).)*${label}`).test(html)

  it('ativo oferece Pausar; pausado oferece Reativar', async () => {
    const data = await setup()
    let html = await render()
    expect([button(html, 'Pausar'), button(html, 'Reativar')]).toEqual([true, false])
    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    html = await render()
    expect([button(html, 'Pausar'), button(html, 'Reativar')]).toEqual([false, true])
    expect(html).toContain('Pausado')
    expect(html).toContain('suspensa durante a pausa')
  })

  it('mostra pausa e retorno programados em ordem', async () => {
    const data = await setup()
    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    data.resumeStudent('maria', '2027-01-10')
    data.pauseStudent('maria', '2027-01-15', { withdrawRegular: true })
    const html = await render()
    const back = html.indexOf('Retorno programado para 10/01/2027')
    expect(back).toBeGreaterThan(-1)
    expect(html.indexOf('Pausa programada para 15/01/2027')).toBeGreaterThan(back)
    expect(html.match(/Retorno programado para/g)).toHaveLength(1)
  })
})

describe('atualização pela store', () => {
  it('reflete edição, pausa e reativação sem recriar o perfil', async () => {
    const data = await setup()
    const p = effectScope().run(() => useStudentProfile(() => data.studentsById.maria!))!
    const before = p.finance.value.horizon.lessons
    expect(p.paused.value).toBe(false)

    data.pauseStudent('maria', '2026-12-21', { withdrawRegular: true })
    expect(p.paused.value).toBe(true)
    expect(p.suspended.value).toBe(true)
    expect(p.finance.value.horizon.lessons).toBe(0)

    data.resumeStudent('maria', '2026-12-21')
    expect(p.finance.value.horizon.lessons).toBe(before)

    const m = data.studentsById.maria!
    const plan = data.saveStudent({
      name: m.name, level: m.level, objective: m.objective, notes: m.notes, colorKey: m.colorKey, priceCents: 10_000, meetUrl: MEET,
      absencePolicy: m.absencePolicy, startDate: m.schedule.startDate,
      slots: m.schedule.slots.map(({ weekday, startTime, durationMinutes }) => ({ weekday, startTime, durationMinutes })),
    }, { id: 'maria' })
    expect(plan.ok).toBe(true)
    expect(p.finance.value.horizon.cents).toBe(before * 10_000)
    expect(p.meet.value).toBe(MEET)
  })
})
