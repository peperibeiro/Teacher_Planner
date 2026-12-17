/** Aceita apenas URLs https bem formadas (docs/PRODUCT_SPEC.md, seção 3.10). */
export function isValidLinkUrl(value: string): boolean {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && url.hostname.includes('.')
  } catch {
    return false
  }
}

/** Devolve o link pronto para uso em `href`, ou `undefined` se ausente ou inválido. */
export function safeLink(value?: string): string | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  return isValidLinkUrl(trimmed) ? trimmed : undefined
}
