// Shared setup for the HTTP test suites. Import this before anything else from src/: it points
// Prisma at the test database. Suites run one at a time (npm test passes --test-concurrency=1)
// because each one empties the test database first.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { testDatabaseUrl } from './testDatabase.js'

process.env.DATABASE_URL = testDatabaseUrl()
// Texts are captured in memory, never sent. Sign-in PINs are off unless a suite turns them on
// (otp.test.js imports otp-env.js first to require them for admins).
process.env.SMS_DRIVER = 'memory'
process.env.OTP_ENABLED = process.env.TEST_OTP_ENABLED ?? 'true' // otp-off.test.js switches it off
process.env.OTP_REQUIRED_ROLES = process.env.TEST_OTP_REQUIRED_ROLES ?? '' // never the value in .env
const { createApp } = await import('../src/app.js')
export const { prisma } = await import('../src/db.js')
export const { hashPassword } = await import('../src/lib/password.js')
export const { hashToken } = await import('../src/lib/session.js')
export const { sentMessages, memoryDriver } = await import('../src/lib/sms.js')

export const NEW_PASSWORD = 'brand-new-secret-99'

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(`TRUNCATE audit_logs, sessions, otp_challenges, contributions, coverage_history, member_id_cards,
    member_contacts, member_addresses, users, members, employers RESTART IDENTITY CASCADE`)
}

// Starts the real app on a random port. Returns an HTTP helper bound to it.
export async function startServer() {
  const server = createApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const base = `http://127.0.0.1:${server.address().port}`

  async function api(method, path, { body, cookie, headers = {} } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...(cookie && { cookie }), ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    })
    const text = await res.text()
    return { status: res.status, body: text ? JSON.parse(text) : null, setCookie: res.headers.get('set-cookie'), cookies: res.headers.getSetCookie(), headers: res.headers }
  }

  async function login(username, password) {
    const res = await api('POST', '/api/auth/login', { body: { username, password } })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    return { cookie: cookieOf(res.setCookie), me: res.body }
  }

  // Signs in with a temporary password and replaces it, leaving a fully usable session.
  async function loginReady(username, temporaryPassword) {
    const { cookie } = await login(username, temporaryPassword)
    const res = await api('POST', '/api/auth/change-password', { cookie, body: { currentPassword: temporaryPassword, newPassword: NEW_PASSWORD } })
    assert.equal(res.status, 200, JSON.stringify(res.body))
    return cookie
  }

  return { base, api, login, loginReady, close: () => server.close() }
}

export const cookieOf = setCookie => setCookie?.split(';')[0]
