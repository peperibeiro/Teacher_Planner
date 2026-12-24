import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { useDataStore } from '@/stores/data'
import { NOW } from '@/test/helpers'
import TopBar from './TopBar.vue'

afterEach(() => vi.useRealTimers())

describe('saudação', () => {
  it('identifica a professora pelo nome', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(NOW.getTime()))
    const pinia = createPinia()
    setActivePinia(pinia)
    await useDataStore().load()
    expect(await renderToString(createSSRApp(TopBar).use(pinia))).toContain('Bom dia, Livia')
  })
})
