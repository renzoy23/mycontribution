import { HttpError } from '../lib/errors.js'

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS'])

// CSRF defence alongside SameSite=Lax cookies: browsers send Origin on every cross-site write,
// so a write whose Origin names another host is refused. Non-browser clients (no Origin) pass.
export function sameOrigin(req, _res, next) {
  if (SAFE.has(req.method)) return next()
  const origin = req.get('origin')
  if (origin === undefined) return next()
  let host
  try {
    host = new URL(origin).host
  } catch {
    host = null // "null" or garbage
  }
  if (host !== req.get('host')) throw new HttpError(403, 'Cross-origin request refused.', 'BAD_ORIGIN')
  next()
}
