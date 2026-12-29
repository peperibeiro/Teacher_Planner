// Aba Análise (5B): níveis pela store, arquivamento e renderização por SSR.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { routes } from '@/app/routes'
import { currentLevels, levelHistory, type LevelInput } from '@/domain/levels'
import { useDataStore } from '@/stores/data'
import { lessonAt, NOW } from '@/test/helpers'
import StudentDetailView from '@/views/StudentDetailView.vue'

let pinia: ReturnType<typeof createPinia>
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW.getTime()))
  setActivePinia((pinia = createPinia()))
})
afterEach(() => vi.useRealTimers())

async function setup() {
  const data = useDataStore()
  await data.load()
  return data
}
const input = (over: Partial<LevelInput> = {}): LevelInput => ({ skill: 'speaking', level: 'basic', date: '2026-12-01', note: '', ...over })
async function render(query = '?aba=analise') {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(`/alunos/maria${query}`)
  const html = await renderToString(createSSRApp({ render: () => h(StudentDetailView, { id: 'maria' }) }).use(pinia).use(router))
  return html.replace(/<!--.*?-->/g, '').replace(/\s+/g, ' ')
}

describe('níveis de desenvolvimento', () => {
  it('mantém o histórico e usa o registro de data mais recente como atual', async () => {
    const data = await setup()
    data.saveLevel('maria', input({ level: 'intermediate', date: '2026-12-10' }))
    data.saveLevel('maria', input({ level: 'basic', date: '2026-10-01' }))
    expect(levelHistory(data.developmentLevels, 'maria').map((l) => l.level)).toEqual(['intermediate', 'basic'])
    expect(currentLevels(data.developmentLevels, 'maria').speaking!.level).toBe('intermediate')
    expect(currentLevels(data.developmentLevels, 'maria').reading).toBeUndefined()
    expect(currentLevels(data.developmentLevels, 'pedro')).toEqual({})
  })

  it('editar preserva valores e datas anteriores', async () => {
    const data = await setup()
    const first = data.saveLevel('maria', input({ note: 'Início' }))
    if (!first.ok) throw new Error(first.error)
    const id = first.record.id
    expect(data.saveLevel('maria', input({ note: 'Início' }), id)).toEqual({ ok: false, error: 'unchanged' })
    data.saveLevel('maria', input({ level: 'advanced', date: '2026-12-15', skill: 'writing' }), id)
    const [record] = data.developmentLevels
    expect(data.developmentLevels).toHaveLength(1)
    expect(record).toMatchObject({ id, skill: 'speaking', level: 'advanced', date: '2026-12-15' })
    expect(record!.revisions).toMatchObject([{ level: 'basic', date: '2026-12-01', note: 'Início' }])
  })

  it('recusa dados inválidos sem mudar nada', async () => {
    const data = await setup()
    for (const [over, error] of [[{ skill: '' }, 'skill'], [{ level: '' }, 'level'], [{ date: '2026-02-30' }, 'date'], [{ date: '2026-12-22' }, 'future']] as const)
      expect(data.saveLevel('maria', input(over))).toEqual({ ok: false, error })
    expect(data.saveLevel('ninguem', input())).toEqual({ ok: false, error: 'not_found' })
    expect(data.developmentLevels).toEqual([])
  })

  it('arquivado conserva o histórico e não recebe registros', async () => {
    const data = await setup()
    data.saveLevel('maria', input())
    expect(data.archiveStudent('maria', { withdrawRegular: true }).ok).toBe(true)
    expect(data.saveLevel('maria', input({ skill: 'reading' }))).toEqual({ ok: false, error: 'archived' })
    expect(data.developmentLevels).toHaveLength(1)
    const html = await render()
    expect(html).toContain('Histórico de níveis (1)')
    expect(html).not.toContain('Registrar nível')
  })
})

describe('aba Análise', () => {
  it('a visão geral não traz a análise', async () => {
    await setup()
    const html = await render('')
    expect(html).toContain('Visão geral')
    expect(html).not.toContain('Calendário de aulas')
  })

  it('sem dados, não inventa números', async () => {
    const data = await setup()
    data.allLessons = data.allLessons.filter((l) => l.studentId !== 'maria')
    const html = await render()
    for (const text of ['não há frequência a calcular', 'Nenhuma avaliação no período.', 'Não registrado', 'Calendário de aulas']) expect(html).toContain(text)
    expect(html).not.toContain('de frequência</p>')
  })

  it('mostra métricas, amostra pequena, textos e histórico', async () => {
    const data = await setup()
    data.allLessons = [...data.allLessons, lessonAt('um', 'maria', new Date(NOW.getTime() - 86_400_000), { status: 'completed' })]
    data.saveEvaluation('um', {
      participation: 'good', comprehension: 'average', reading: 'good', writing: 'insufficient', pronunciation: 'good', engagement: 'good',
      content: 'complete', evolved: 'yes', evolutionNotes: '', notes: 'Falou mais', suggestions: 'Revisar passado',
    })
    const html = await render()
    for (const text of ['100%', 'avaliação considerada', 'Amostra pequena', 'Falou mais', 'Revisar passado', 'Tabela por mês']) expect(html).toContain(text)
  })
})
