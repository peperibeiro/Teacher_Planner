import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import StudentResults from '@/features/students/StudentResults.vue'
import { useDataStore } from '@/stores/data'
import StudentsView from './StudentsView.vue'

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
const cards = (html: string) => [...html.matchAll(/<article[\s\S]*?<\/article>/g)].map((m) => m[0])

describe('StudentsView', () => {
  it('mostra título, cadastro, busca, filtro e ordenação', async () => {
    await useDataStore().load()
    const html = await render(StudentsView)
    expect(html).toMatch(/<h1[^>]*>Alunos<\/h1>/)
    expect(html).toMatch(/<a[^>]*href="\/alunos\/novo"[\s\S]*?Cadastrar aluno/)
    expect(html).toContain('type="search"')
    for (const text of ['Buscar por nome', 'Situação', 'Todos', 'Ativos', 'Pausados', 'Nome A–Z', 'Nome Z–A', '6 alunos']) expect(html).toContain(text)
  })

  it('renderiza um cartão por aluno da store, em ordem A–Z, com as informações e ações', async () => {
    const data = useDataStore()
    await data.load()
    const list = cards(await render(StudentsView))
    expect(list).toHaveLength(data.students.length)
    const names = list.map((c) => c.match(/<h2[^>]*>([^<]*)<\/h2>/)![1])
    expect(names).toEqual(['Beatriz Nunes', 'Joana Lima', 'Lucas Andrade', 'Maria Clara', 'Pedro Henrique', 'Rafael Torres'])
    const maria = list[3]!
    for (const text of ['MC', 'Intermediate', 'Ativo', 'Seg, Qui · 09:00 · 60 min', 'R$ 80,00', 'var(--student-violet-strong)']) expect(maria).toContain(text)
    expect(maria).toContain('href="/alunos/maria"')
    expect(maria).toContain('href="/alunos/maria/editar"')
    expect(maria).toContain('aria-label="Abrir perfil de Maria Clara"')
    expect(list[5]).toContain('Pausado')
    expect(list[5]).not.toContain('>Ativo<')
  })

  it('mostra carregamento antes de os dados chegarem', async () => {
    const html = await render(StudentsView)
    expect(html).toContain('Carregando')
    expect(cards(html)).toHaveLength(0)
  })

  it('mostra erro com opção de tentar novamente', async () => {
    useDataStore().$patch({ status: 'error', error: 'Falha simulada' })
    const html = await render(StudentsView)
    expect(html).toContain('Falha simulada')
    expect(html).toContain('Tentar novamente')
  })

  it('sem alunos, convida ao cadastro e não mostra busca nem "nenhum resultado"', async () => {
    useDataStore().$patch({ status: 'ready' })
    const html = await render(StudentsView)
    expect(html).toContain('Cadastre seu primeiro aluno')
    expect(html).not.toContain('type="search"')
    expect(html).not.toContain('Nenhum aluno encontrado')
  })
})

describe('StudentResults', () => {
  it('com alunos cadastrados e resultado vazio, oferece limpar a busca', async () => {
    const html = await render(StudentResults, { students: [], total: 6, today: '2026-12-22' })
    expect(html).toContain('Nenhum aluno encontrado')
    expect(html).toContain('0 de 6 alunos')
    expect(html).toContain('Limpar busca e filtro')
    expect(html).not.toContain('Cadastre seu primeiro aluno')
  })
})
