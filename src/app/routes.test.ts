import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { findStudent } from '@/features/students/findStudent'
import BottomNav from '@/layout/BottomNav.vue'
import SideNav from '@/layout/SideNav.vue'
import { useDataStore } from '@/stores/data'
import StudentDetailView from '@/views/StudentDetailView.vue'
import StudentEditView from '@/views/StudentEditView.vue'
import { navCurrent, navItems } from './navigation'
import { routes } from './routes'

const makeRouter = () => createRouter({ history: createMemoryHistory(), routes })

async function goTo(path: string) {
  const router = makeRouter()
  await router.push(path)
  return router
}

describe('rotas', () => {
  it.each([
    ['/alunos', 'students', {}],
    ['/alunos/novo', 'student-create', {}],
    ['/alunos/maria', 'student-detail', { id: 'maria' }],
    ['/alunos/maria/editar', 'student-edit', { id: 'maria' }],
  ])('%s resolve %s', (path, name, params) => {
    const route = makeRouter().resolve(path)
    expect(route.name).toBe(name)
    expect(route.params).toEqual(params)
    expect(route.meta.nav).toBe('students')
  })

  it('preserva as rotas do menu', () => {
    const router = makeRouter()
    for (const item of navItems) expect(router.resolve(item.path).name).toBe(item.name)
  })

  it('navega entre as rotas de alunos, carregando as telas sob demanda', async () => {
    const router = await goTo('/alunos')
    for (const to of [{ name: 'student-create' }, { name: 'student-detail', params: { id: 'maria' } }, { name: 'student-edit', params: { id: 'maria' } }]) {
      await router.push(to)
      expect(router.currentRoute.value.name).toBe(to.name)
    }
  })
})

describe('item ativo do menu', () => {
  it('distingue a própria página de uma subpágina', () => {
    const router = makeRouter()
    expect(navCurrent(router.resolve('/alunos'), 'students')).toBe('page')
    expect(navCurrent(router.resolve('/alunos/maria/editar'), 'students')).toBe('true')
    expect(navCurrent(router.resolve('/calendario'), 'students')).toBeUndefined()
  })

  it.each([['SideNav', SideNav], ['BottomNav', BottomNav]] as [string, Component][])('%s marca só Alunos numa subpágina', async (_, nav) => {
    const router = await goTo('/alunos/maria')
    const html = await renderToString(createSSRApp({ render: () => h(nav) }).use(createPinia()).use(router))
    const current = [...html.matchAll(/<a\b[^>]*aria-current="[^"]*"[^>]*>/g)].map((m) => m[0])
    expect(current).toHaveLength(1)
    expect(current[0]).toContain('href="/alunos"')
    expect(current[0]).toContain('active')
  })
})

describe('aluno da URL', () => {
  async function render(view: Component, id: string) {
    const pinia = createPinia()
    setActivePinia(pinia)
    await useDataStore().load()
    const router = await goTo('/alunos')
    return renderToString(createSSRApp({ render: () => h(view, { id }) }).use(pinia).use(router))
  }

  it.each([['perfil', StudentDetailView], ['edição', StudentEditView]] as [string, Component][])('%s mostra o aluno existente', async (_, view) => {
    const html = await render(view, 'maria')
    expect(html).toContain('Maria Clara')
    expect(html).not.toContain('Aluno não encontrado')
  })

  it.each(['ninguem', 'constructor', 'toString', '__proto__'])('trata "%s" como inexistente', async (id) => {
    for (const view of [StudentDetailView, StudentEditView]) expect(await render(view, id)).toContain('Aluno não encontrado')
  })

  it('findStudent ignora chaves herdadas', () => expect(findStudent({}, 'constructor')).toBeUndefined())
})
