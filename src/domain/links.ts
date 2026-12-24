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

function parseHttps(value: string): URL | null {
  // Conferido no texto: o `URL` aceita `https:host` sem as barras e descarta a porta `:443`.
  const authority = /^https:\/\/([^/\\?#]+)/i.exec(value.trim())?.[1]
  if (!authority || /:\d*$/.test(authority)) return null
  try {
    const url = new URL(value.trim())
    // Só https, sem usuário/senha embutidos e sem porta.
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
    return url
  } catch {
    return null
  }
}

const MEET_HOSTS = ['meet.google.com']
const DRIVE_HOSTS = ['drive.google.com', 'docs.google.com', 'sheets.google.com', 'slides.google.com']

/** Link oficial do Google Meet (https://meet.google.com/… ou https://g.co/meet/…). */
export function isValidMeetUrl(value: string): boolean {
  const url = parseHttps(value)
  if (!url) return false
  if (MEET_HOSTS.includes(url.hostname)) return url.pathname.length > 1
  return url.hostname === 'g.co' && url.pathname.startsWith('/meet/') && url.pathname.length > 6
}

/** Link do Google Drive ou de documento Google compatível (Docs, Planilhas, Apresentações). */
export function isValidDriveUrl(value: string): boolean {
  const url = parseHttps(value)
  return !!url && DRIVE_HOSTS.includes(url.hostname) && url.pathname.length > 1
}
