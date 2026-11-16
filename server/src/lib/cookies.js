// Minimal Cookie header parser (Express sets cookies itself but doesn't read them).
export function parseCookies(header = '') {
  const cookies = {}
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq < 1) continue
    const name = part.slice(0, eq).trim()
    if (name in cookies) continue // first one wins, like browsers send most-specific path first
    try {
      cookies[name] = decodeURIComponent(part.slice(eq + 1).trim())
    } catch {
      // ignore malformed values
    }
  }
  return cookies
}
