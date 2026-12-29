// Estado global único do temporizador, persistido no navegador. `setInterval` só redesenha e reavalia.
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  advance, availableLessons, DEFAULT_SETTINGS, elapsedMs, isValidMinutes, newSession, pause as pauseSession, pickLesson, remainingMs, restart as restartSession,
  resume as resumeSession, silencePast, withDuration, type TimerAlert, type TimerSession, type TimerSettings,
} from '@/domain/timer'
import { useDataStore } from './data'

export const TIMER_KEY = 'teacher-planner:timer'
export type NotifyPermission = 'unsupported' | NotificationPermission

interface Saved { session: TimerSession | null; selectedId: string | null; duration: number | null; settings: TimerSettings }

function read(): Saved {
  const empty: Saved = { session: null, selectedId: null, duration: null, settings: { ...DEFAULT_SETTINGS } }
  try {
    const raw = JSON.parse(localStorage.getItem(TIMER_KEY) ?? 'null') as Partial<Saved> | null
    if (!raw) return empty
    const s = raw.session
    const valid = !!s && typeof s.lessonId === 'string' && isValidMinutes(s.durationMinutes) && Number.isFinite(s.accumulatedMs)
      && ['running', 'paused', 'finished'].includes(s.state) && Array.isArray(s.fired) && (s.state !== 'running' || Number.isFinite(s.runningSince))
    return { session: valid ? s : null, selectedId: raw.selectedId ?? null, duration: raw.duration ?? null, settings: { ...DEFAULT_SETTINGS, ...raw.settings } }
  } catch {
    return empty
  }
}
const permissionNow = (): NotifyPermission => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

export const useTimerStore = defineStore('timer', () => {
  const data = useDataStore()
  const saved = read()
  const session = ref<TimerSession | null>(saved.session)
  const selectedId = ref(saved.selectedId)
  const duration = ref(saved.duration)
  const settings = ref<TimerSettings>(saved.settings)
  const alert = ref<TimerAlert | null>(null)
  const permission = ref<NotifyPermission>(permissionNow())
  const now = ref(Date.now())

  function save() {
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify({ session: session.value, selectedId: selectedId.value, duration: duration.value, settings: settings.value }))
    } catch {
      // Sem armazenamento (modo privado, cota): o temporizador segue só em memória.
    }
  }

  const available = computed(() => availableLessons(data.lessons, data.studentsById, now.value))
  const locked = computed(() => session.value?.state === 'running' || session.value?.state === 'paused')
  /** A escolha manual, se ainda disponível; senão a aula em andamento ou a próxima. */
  const lesson = computed(() => available.value.find((l) => l.id === selectedId.value) ?? pickLesson(available.value, now.value))
  const chosenMinutes = computed(() => session.value?.durationMinutes ?? (duration.value && lesson.value?.id === selectedId.value ? duration.value : lesson.value?.durationMinutes ?? 0))
  const elapsed = computed(() => (session.value ? elapsedMs(session.value, now.value) : 0))
  const remaining = computed(() => (session.value ? remainingMs(session.value, now.value) : chosenMinutes.value * 60_000))
  /** Término previsto: agora + o que falta (igual a início real + duração quando não houve pausa). */
  const expectedEnd = computed(() => {
    const s = session.value
    if (!s) return null
    if (s.state === 'finished') return null
    return now.value + remainingMs(s, now.value)
  })

  function emit(next: TimerAlert) {
    alert.value = next
    if (permissionNow() !== 'granted') return
    try {
      new Notification(next.title, { body: next.body, tag: `timer-${next.key}` })
    } catch {
      // Alguns navegadores móveis só permitem notificar por Service Worker (etapa 8): fica o aviso na tela.
    }
  }
  function tick() {
    now.value = Date.now()
    if (!session.value) return
    const result = advance(session.value, settings.value, now.value)
    if (result.session === session.value) return
    session.value = result.session
    save() // antes de notificar: um recarregamento não repete o aviso
    if (result.alert) emit(result.alert)
  }
  function set(next: TimerSession | null) {
    session.value = next
    now.value = Date.now()
    save()
  }

  function select(id: string) {
    if (locked.value) return
    selectedId.value = id
    duration.value = null
    alert.value = null
    set(null)
  }
  function start() {
    if (session.value) return
    now.value = Date.now()
    const l = lesson.value
    if (!l) return
    const minutes = chosenMinutes.value
    selectedId.value = l.id
    alert.value = null
    set(newSession(l, data.studentsById[l.studentId]!.name, minutes, Date.now()))
  }
  /** Processa o que venceu antes de parar: nenhum marco se perde e nada dispara pausado. */
  function pause() { tick(); if (session.value) set(pauseSession(session.value, Date.now())) }
  function resume() { if (session.value) { set(resumeSession(session.value, Date.now())); tick() } }
  function restart() { if (!session.value) return; alert.value = null; set(restartSession(session.value, Date.now())) }
  function stop() { alert.value = null; set(null) }
  function setDuration(minutes: number): boolean {
    if (!isValidMinutes(minutes) || session.value?.state === 'finished') return false
    if (session.value) {
      set(withDuration(session.value, minutes, settings.value, Date.now()))
      tick()
    } else if (lesson.value) {
      selectedId.value = lesson.value.id
      duration.value = minutes
      save()
    }
    return true
  }
  function setSettings(next: TimerSettings): boolean {
    if (!isValidMinutes(next.intervalMinutes)) return false
    tick()
    settings.value = { ...next }
    if (session.value) session.value = silencePast(session.value, settings.value, Date.now())
    save()
    return true
  }
  async function requestPermission() {
    if (typeof Notification === 'undefined') return
    try {
      permission.value = await Notification.requestPermission()
    } catch {
      permission.value = permissionNow()
    }
  }
  const dismiss = () => { alert.value = null }

  let halt: (() => void) | undefined
  /** Liga o relógio (um só) no casco do app: vale em qualquer tela. */
  function init(): () => void {
    halt?.()
    const onVisible = () => { if (document.visibilityState !== 'hidden') { permission.value = permissionNow(); tick() } }
    const id = setInterval(tick, 1000)
    window.addEventListener('focus', onVisible)
    document.addEventListener('visibilitychange', onVisible)
    halt = () => {
      clearInterval(id)
      window.removeEventListener('focus', onVisible)
      document.removeEventListener('visibilitychange', onVisible)
    }
    tick()
    return halt
  }

  return {
    session, settings, alert, permission, available, locked, lesson, chosenMinutes, elapsed, remaining, expectedEnd,
    tick, select, start, pause, resume, restart, stop, setDuration, setSettings, requestPermission, dismiss, init,
  }
})
