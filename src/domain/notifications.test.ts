import { describe, expect, it } from 'vitest'
import { markAllRead, markRead, splitNotifications, unreadCount } from './notifications'
import { spDate } from './time'
import type { AppNotification } from './types'

const n = (id: string, day: number, read: boolean): AppNotification => ({ id, taskId: `t-${id}`, createdAt: spDate(2026, 11, day), read })

describe('notificações', () => {
  const list = [n('a', 10, false), n('b', 12, true), n('c', 15, false)]
  it('conta as não visualizadas', () => expect(unreadCount(list)).toBe(2))
  it('marca uma como visualizada sem alterar as outras', () => {
    const next = markRead(list, 'a')
    expect(unreadCount(next)).toBe(1)
    expect(next.find((x) => x.id === 'c')!.read).toBe(false)
    expect(unreadCount(list)).toBe(2)
  })
  it('marca todas como visualizadas', () => expect(unreadCount(markAllRead(list))).toBe(0))
  it('separa novas e visualizadas, da mais recente para a mais antiga', () => {
    const g = splitNotifications(list)
    expect(g.unread.map((x) => x.id)).toEqual(['c', 'a'])
    expect(g.read.map((x) => x.id)).toEqual(['b'])
  })
  it('lista vazia não quebra', () => expect(splitNotifications([])).toEqual({ unread: [], read: [] }))
})
