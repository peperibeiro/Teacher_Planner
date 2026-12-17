import { describe, expect, it } from 'vitest'
import { isValidLinkUrl, safeLink } from './links'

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
