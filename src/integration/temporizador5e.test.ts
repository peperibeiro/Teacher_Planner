// 5E: temporizador, persistência, alertas e notificações.
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { navItems } from '@/app/navigation'
import { spDate } from '@/domain/time'
import { DEFAULT_SETTINGS, marks, MIN } from '@/domain/timer'
import { useDataStore } from '@/stores/data'
import { TIMER_KEY, useTimerStore } from '@/stores/timer'
import { lessonAt, NOW } from '@/test/helpers'
import TimerView from '@/views/TimerView.vue'

// Hoje: 21/12/2026, 10:00 SP.
let pinia: ReturnType<typeof createPinia>
let stored: Map<string, string>
const sent = vi.fn()
class FakeNotification {
  static permission: NotificationPermission = 'granted'
  static requestPermission = vi.fn(async () => { FakeNotification.permission = 'granted'; return 'granted' as const })
  constructor(title: string) { sent(title) }
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW.getTime()))
  stored = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v) })
  vi.stubGlobal('Notification', FakeNotification)
  FakeNotification.permission = 'granted'
  sent.mockClear()
  setActivePinia((pinia = createPinia()))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const lessons = () => [
  lessonAt('agora', 'maria', spDate(2026, 11, 21, 9, 30), { durationMinutes: 60 }),
  lessonAt('depois', 'joana', spDate(2026, 11, 21, 15, 0), { durationMinutes: 30 }),
  lessonAt('cancelada', 'maria', spDate(2026, 11, 21, 12, 0), { status: 'cancelled', resolution: 'lost' }),
  lessonAt('retirada', 'maria', spDate(2026, 11, 21, 13, 0), { agendaRemoval: { removedAt: NOW } as never }),
  lessonAt('arquivado', 'rafael', spDate(2026, 11, 21, 14, 0)),
]
async function setup() {
  const data = useDataStore()
  await data.load()
  data.students = data.students.map((s) => (s.id === 'rafael' ? { ...s, archive: { archivedAt: NOW } as never } : s))
  data.allLessons = lessons()
  return { data, timer: useTimerStore() }
}
/** Avança o relógio e reavalia, como o intervalo da tela. */
function after(minutes: number) {
  vi.setSystemTime(new Date(Date.now() + minutes * MIN))
  useTimerStore().tick()
}
/** Simula recarregar a página: novo Pinia, mesmo armazenamento. */
async function reload() {
  setActivePinia((pinia = createPinia()))
  return (await setup()).timer
}

describe('seleção de aula', () => {
  it('escolhe a em andamento, exclui as indisponíveis e permite escolher outra', async () => {
    const { timer } = await setup()
    expect(timer.available.map((l) => l.id)).toEqual(['agora', 'depois'])
    expect(timer.lesson!.id).toBe('agora')
    timer.select('depois')
    expect([timer.lesson!.id, timer.chosenMinutes]).toEqual(['depois', 30])
  })
  it('sem aula em andamento, a próxima; trava durante a sessão, mesmo pausada', async () => {
    const { data, timer } = await setup()
    data.allLessons = lessons().slice(1)
    expect(timer.lesson!.id).toBe('depois')
    data.allLessons = lessons()
    timer.start()
    timer.pause()
    timer.select('depois')
    expect(timer.session!.lessonId).toBe('agora')
  })
})

describe('contagem', () => {
  it('início, pausa, continuar, reiniciar e encerrar usam o relógio real', async () => {
    const { data, timer } = await setup()
    timer.start()
    after(5)
    expect([timer.elapsed, timer.remaining]).toEqual([5 * MIN, 55 * MIN])
    expect(timer.expectedEnd).toBe(NOW.getTime() + 60 * MIN)
    timer.pause()
    after(20)
    expect(timer.elapsed).toBe(5 * MIN)
    timer.resume()
    after(1)
    expect(timer.elapsed).toBe(6 * MIN)
    expect(timer.expectedEnd).toBe(Date.now() + 54 * MIN)
    timer.restart()
    expect([timer.elapsed, timer.session!.state, timer.session!.fired]).toEqual([0, 'running', []])
    timer.stop()
    after(120)
    expect([timer.session, sent.mock.calls.length]).toEqual([null, 0])
    expect(data.allLessons.every((l) => l.status !== 'completed')).toBe(true)
  })
  it('ajustar a duração vale só na sessão', async () => {
    const { data, timer } = await setup()
    expect(timer.setDuration(45)).toBe(true)
    timer.start()
    expect(timer.session!.durationMinutes).toBe(45)
    expect(timer.setDuration(0)).toBe(false)
    timer.setDuration(20)
    after(20)
    expect(timer.session!.state).toBe('finished')
    expect(data.allLessons.find((l) => l.id === 'agora')!.durationMinutes).toBe(60)
  })
})

describe('alertas', () => {
  it('10 minutos e término, uma vez cada; curtas não têm o de 10', async () => {
    const { timer } = await setup()
    timer.start()
    after(50)
    after(0)
    expect(sent.mock.calls).toEqual([['Faltam 10 minutos']])
    after(10)
    after(5)
    expect(sent.mock.calls).toEqual([['Faltam 10 minutos'], ['Tempo encerrado']])
    expect([timer.session!.state, timer.remaining, timer.alert!.key]).toEqual(['finished', 0, 'end'])
    expect(marks(10, DEFAULT_SETTINGS).map((m) => m.key)).toEqual(['end'])
  })
  it('personalizados não repetem os obrigatórios, não disparam em pausa e respeitam o interruptor', async () => {
    expect(marks(30, { enabled: true, intervalMinutes: 10, message: '' }).map((m) => m.key)).toEqual(['c:10', 'ten', 'end'])
    const { timer } = await setup()
    timer.setSettings({ enabled: true, intervalMinutes: 15, message: 'Revisar' })
    timer.start()
    after(15)
    expect(timer.alert).toMatchObject({ key: 'c:15', body: 'Revisar' })
    timer.pause()
    after(60)
    expect(sent).toHaveBeenCalledTimes(1)
    timer.setSettings({ enabled: false, intervalMinutes: 15, message: 'Revisar' })
    timer.resume()
    after(15)
    expect(sent).toHaveBeenCalledTimes(1)
  })
  it('volta do segundo plano com um único aviso', async () => {
    const { timer } = await setup()
    timer.setSettings({ enabled: true, intervalMinutes: 5, message: 'x' })
    timer.start()
    after(52)
    expect(sent.mock.calls).toEqual([['Faltam 8 minutos']])
    after(30)
    expect(sent.mock.calls.at(-1)).toEqual(['Tempo encerrado'])
    expect(sent).toHaveBeenCalledTimes(2)
  })
  it('ativar o intervalo no meio não dispara o que já passou', async () => {
    const { timer } = await setup()
    timer.start()
    after(32)
    timer.setSettings({ enabled: true, intervalMinutes: 15, message: 'x' })
    after(1)
    expect(sent).not.toHaveBeenCalled()
  })
})

describe('recarregar a página', () => {
  it('recupera a sessão sem zerar nem repetir alertas', async () => {
    const { timer } = await setup()
    timer.start()
    after(50)
    vi.setSystemTime(new Date(Date.now() + 3 * MIN))
    const again = await reload()
    again.tick()
    expect([again.session!.lessonId, again.elapsed]).toEqual(['agora', 53 * MIN])
    expect(sent).toHaveBeenCalledTimes(1)
  })
  it('término durante a recarga é processado uma vez; pausa continua pausada', async () => {
    const { timer } = await setup()
    timer.start()
    vi.setSystemTime(new Date(Date.now() + 90 * MIN))
    ;(await reload()).tick()
    ;(await reload()).tick()
    expect(sent.mock.calls).toEqual([['Tempo encerrado']])
    useTimerStore().restart()
    after(2)
    useTimerStore().pause()
    vi.setSystemTime(new Date(Date.now() + 90 * MIN))
    const paused = await reload()
    paused.tick()
    expect([paused.session!.state, paused.elapsed]).toEqual(['paused', 2 * MIN])
  })
  it('armazenamento corrompido ou indisponível não quebra', async () => {
    stored.set(TIMER_KEY, '{ruim')
    expect((await setup()).timer.session).toBeNull()
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('x') } })
    const t = await reload()
    t.start()
    expect(t.session!.state).toBe('running')
  })
})

describe('navegação, permissão e tela', () => {
  it('o relógio do casco segue contando e reavalia ao voltar à aba', async () => {
    const listeners: Record<string, () => void> = {}
    vi.stubGlobal('window', { addEventListener: (e: string, f: () => void) => { listeners[e] = f }, removeEventListener: () => {} })
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: (e: string, f: () => void) => { listeners[e] = f }, removeEventListener: () => {} })
    const { timer } = await setup()
    const stop = timer.init()
    timer.start()
    vi.advanceTimersByTime(50 * MIN)
    expect(sent).toHaveBeenCalledTimes(1)
    vi.setSystemTime(new Date(Date.now() + 10 * MIN))
    listeners.visibilitychange!()
    expect(timer.session!.state).toBe('finished')
    stop()
  })
  it('só pede permissão a pedido; bloqueada, o aviso fica na tela', async () => {
    FakeNotification.permission = 'default'
    const { timer } = await setup()
    timer.start()
    after(50)
    expect([FakeNotification.requestPermission.mock.calls.length, sent.mock.calls.length, timer.alert!.key]).toEqual([0, 0, 'ten'])
    await timer.requestPermission()
    expect(timer.permission).toBe('granted')
    FakeNotification.permission = 'denied'
    after(10)
    expect([sent.mock.calls.length, timer.alert!.key]).toEqual([0, 'end'])
  })
  it('está no menu; mostra controles e o estado vazio', async () => {
    expect(navItems.some((n) => n.path === '/temporizador' && n.label === 'Temporizador')).toBe(true)
    const { data } = await setup()
    const html = () => renderToString(createSSRApp({ render: () => h(TimerView) }).use(pinia))
    for (const text of ['Iniciar', 'Término previsto', 'Permitir notificações', 'Alertas']) {
      FakeNotification.permission = 'default'
      setActivePinia(pinia)
      useTimerStore().permission = 'default'
      expect(await html()).toContain(text)
    }
    data.allLessons = []
    expect(await html()).toContain('Nenhuma aula disponível')
  })
})
