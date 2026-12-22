import type { AppNotification } from './types'

export const unreadCount = (list: AppNotification[]) => list.filter((n) => !n.read).length

export function markRead(list: AppNotification[], id: string): AppNotification[] {
  return list.map((n) => (n.id === id ? { ...n, read: true } : n))
}

export const markAllRead = (list: AppNotification[]): AppNotification[] => list.map((n) => ({ ...n, read: true }))

/** Novas e visualizadas, da mais recente para a mais antiga. */
export function splitNotifications(list: AppNotification[]) {
  const byDate = (a: AppNotification, b: AppNotification) => b.createdAt.getTime() - a.createdAt.getTime()
  return { unread: list.filter((n) => !n.read).sort(byDate), read: list.filter((n) => n.read).sort(byDate) }
}
