import { describe, expect, it } from 'vitest'
import { isValidDriveUrl, isValidLinkUrl, isValidMeetUrl, safeLink } from './links'

describe('links', () => {
  it('aceita somente https', () => {
    expect(isValidLinkUrl('https://meet.google.com/abc-defg-hij')).toBe(true)
    expect(isValidLinkUrl('http://meet.google.com/abc')).toBe(false)
    expect(isValidLinkUrl('javascript:alert(1)')).toBe(false)
    expect(isValidLinkUrl('meet.google.com/abc')).toBe(false)
    expect(isValidLinkUrl('')).toBe(false)
  })
  it('devolve undefined quando não há link utilizável', () => {
    expect(safeLink(undefined)).toBeUndefined()
    expect(safeLink('  ')).toBeUndefined()
    expect(safeLink('ftp://x.com/a')).toBeUndefined()
    expect(safeLink(' https://drive.google.com/drive/folders/x ')).toBe('https://drive.google.com/drive/folders/x')
  })
})

describe('links do Google Meet e do Drive', () => {
  const meet = ['https://meet.google.com/abc-defg-hij', 'https://g.co/meet/sala-da-ana', '  https://meet.google.com/abc-defg-hij?authuser=0  ']
  const drive = [
    'https://drive.google.com/drive/folders/abc', 'https://docs.google.com/document/d/abc/edit',
    'https://sheets.google.com/abc', 'https://slides.google.com/abc',
  ]

  it.each(meet)('Meet aceita %s', (url) => expect(isValidMeetUrl(url)).toBe(true))
  it.each(drive)('Drive aceita %s', (url) => expect(isValidDriveUrl(url)).toBe(true))

  it('um tipo de link não vale como o outro', () => {
    for (const url of drive) expect(isValidMeetUrl(url)).toBe(false)
    for (const url of meet) expect(isValidDriveUrl(url)).toBe(false)
  })

  // Cada caso é aplicado aos dois validadores, com um caminho que seria válido.
  const bad = (host: string, path: string) => [
    `http://${host}${path}`, `javascript://${host}${path}`, `data:text/html,https://${host}${path}`,
    `https://${host}.evil.com${path}`, `https://evil-${host}${path}`, `https://evil.com/${host}${path}`, `https://${host}@evil.com${path}`,
    `https://user@${host}${path}`, `https://user:senha@${host}${path}`,
    `https://${host}:8080${path}`, `https://${host}:443${path}`,
    `https:${host}${path}`, `https:/${host}${path}`, `${host}${path}`, `//${host}${path}`,
    `https://${host}`, `https://${host}/`,
  ]

  it.each(bad('meet.google.com', '/abc-defg-hij'))('Meet rejeita %s', (url) => expect(isValidMeetUrl(url)).toBe(false))
  it.each(bad('drive.google.com', '/drive/folders/abc'))('Drive rejeita %s', (url) => expect(isValidDriveUrl(url)).toBe(false))

  it.each(['', '   ', 'abc', 'https://', 'javascript:alert(1)', 'https://g.co/abc', 'https://g.co/meet/', 'https://g.co:443/meet/sala'])('rejeita "%s"', (url) => {
    expect(isValidMeetUrl(url)).toBe(false)
    expect(isValidDriveUrl(url)).toBe(false)
  })
})
