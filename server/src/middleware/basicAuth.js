import { timingSafeEqual } from 'node:crypto'

// HTTP Basic auth gate for the whole app (static files + /api).
// Enabled only when BASIC_AUTH_USER and BASIC_AUTH_PASS are both set, so local dev is unaffected.
// Compares with timingSafeEqual to avoid user-enumeration via timing.
export function basicAuth(user, pass) {
  if (!user || !pass) return (_req, _res, next) => next()
  const expected = Buffer.from(`${user}:${pass}`)
  return function basicAuthGate(req, res, next) {
    const header = req.get('authorization') ?? ''
    if (header.startsWith('Basic ')) {
      const got = Buffer.from(header.slice(6), 'base64')
      if (got.length === expected.length && timingSafeEqual(got, expected)) return next()
    }
    res.set('WWW-Authenticate', 'Basic realm="DemoPortal", charset="UTF-8"')
    res.status(401).send('Authentication required.')
  }
}
