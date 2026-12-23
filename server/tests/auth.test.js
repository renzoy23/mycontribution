// Sign-in, sessions and role guards, end to end over HTTP against the test database.
//   npm run db:test:setup   (once, and after each new migration)
//   npm test
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { NEW_PASSWORD, cookieOf, hashPassword, hashToken, prisma, resetDatabase, startServer } from './helpers.js'

const PASSWORDS = { admin: 'temporary-pass-01', 'juan.demo': 'temporary-pass-02', locky: 'temporary-pass-03', gone: 'temporary-pass-04' }
let server, base, api

before(async () => {
  await resetDatabase()
  await prisma.user.create({ data: { username: 'admin', role: 'ADMIN', passwordHash: await hashPassword(PASSWORDS.admin) } })
  const memberUser = async (memberNo, username) => prisma.member.create({
    data: {
      memberNo, lastName: 'DELA CRUZ', firstName: 'JUAN', middleName: 'DEMO', sex: 'MALE',
      user: { create: { username, role: 'MEMBER', passwordHash: await hashPassword(PASSWORDS[username]) } },
    },
  })
  await memberUser('00-0000000-0', 'juan.demo')
  await memberUser('00-0000000-1', 'locky')
  await memberUser('00-0000000-2', 'gone')
  server = await startServer()
  ;({ base, api } = server)
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

const login = (username, password = PASSWORDS[username]) => server.login(username, password)

async function loginAndChangePassword(username) {
  const cookie = await server.loginReady(username, PASSWORDS[username])
  PASSWORDS[username] = NEW_PASSWORD
  return cookie
}

test('unknown username and wrong password get the same 401', async () => {
  const unknown = await api('POST', '/api/auth/login', { body: { username: 'nobody', password: 'whatever-123' } })
  const wrong = await api('POST', '/api/auth/login', { body: { username: 'juan.demo', password: 'whatever-123' } })
  assert.equal(unknown.status, 401)
  assert.deepEqual(wrong, unknown)
  assert.equal(unknown.body.code, 'INVALID_CREDENTIALS')
})

test('login sets an httpOnly, SameSite=Lax cookie on /api and returns a safe profile', async () => {
  const res = await api('POST', '/api/auth/login', { body: { username: '  ADMIN ', password: PASSWORDS.admin } })
  assert.equal(res.status, 200)
  assert.match(res.setCookie, /^dp_session=/)
  assert.match(res.setCookie, /HttpOnly/)
  assert.match(res.setCookie, /SameSite=Lax/)
  assert.match(res.setCookie, /Path=\/api/)
  assert.deepEqual(Object.keys(res.body).sort(), ['id', 'member', 'otp', 'passwordChangeRequired', 'passwordExpiresAt', 'previousLogin', 'role', 'username'])
  assert.equal(res.body.role, 'ADMIN')
  assert.equal(res.body.passwordChangeRequired, true)
  assert.equal(res.body.previousLogin, null)

  // The database stores only a hash of the cookie token.
  const token = decodeURIComponent(cookieOf(res.setCookie).split('=')[1])
  assert.equal(await prisma.session.count({ where: { id: token } }), 0)
  assert.equal(await prisma.session.count({ where: { id: hashToken(token) } }), 1)
})

test('without a session every protected route answers 401', async () => {
  for (const path of ['/api/auth/me', '/api/me/details', '/api/admin/members']) {
    assert.equal((await api('GET', path)).status, 401, path)
  }
  assert.equal((await api('POST', '/api/admin/members', { body: {} })).status, 401)
  assert.equal((await api('GET', '/api/auth/me', { cookie: 'dp_session=forged-token' })).status, 401)
})

test('a temporary password blocks everything except /api/auth', async () => {
  const { cookie } = await login('admin')
  const blocked = await api('GET', '/api/admin/members', { cookie })
  assert.equal(blocked.status, 403)
  assert.equal(blocked.body.code, 'PASSWORD_CHANGE_REQUIRED')
  const me = await api('GET', '/api/auth/me', { cookie })
  assert.equal(me.status, 200)
  assert.equal(me.body.passwordChangeRequired, true)
})

test('change-password validates input, then signs out the other sessions', async () => {
  const { cookie: a } = await login('admin')
  const { cookie: b } = await login('admin')
  const change = body => api('POST', '/api/auth/change-password', { cookie: a, body })

  assert.equal((await change({ currentPassword: 'wrong-password-1', newPassword: NEW_PASSWORD })).status, 400)
  assert.equal((await change({ currentPassword: PASSWORDS.admin, newPassword: 'short' })).status, 400)
  assert.equal((await change({ currentPassword: PASSWORDS.admin, newPassword: PASSWORDS.admin })).status, 400)
  const withUsername = await change({ currentPassword: PASSWORDS.admin, newPassword: 'my-admin-password-1' })
  assert.equal(withUsername.status, 400)
  assert.equal(withUsername.body.details[0].field, 'newPassword')

  const ok = await change({ currentPassword: PASSWORDS.admin, newPassword: NEW_PASSWORD })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.passwordChangeRequired, false)
  PASSWORDS.admin = NEW_PASSWORD

  assert.equal((await api('GET', '/api/auth/me', { cookie: b })).status, 401, 'other session signed out')
  // Past the guard now that the password is changed.
  assert.equal((await api('GET', '/api/admin/members', { cookie: a })).status, 200)
  assert.equal(await prisma.auditLog.count({ where: { action: 'PASSWORD_CHANGE' } }), 1)
})

test('members are refused on every admin route and method; admins on member routes', async () => {
  const member = await loginAndChangePassword('juan.demo')
  for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const path of ['/api/admin/members', '/api/admin/members/1/contributions', '/api/admin/users']) {
      const res = await api(method, path, { cookie: member, body: method === 'GET' ? undefined : { amount: 1 } })
      assert.equal(res.status, 403, `${method} ${path}`)
      assert.equal(res.body.code, 'FORBIDDEN')
    }
  }
  assert.equal((await api('GET', '/api/me/details', { cookie: member })).status, 200, 'member passes the /api/me guard')

  const { cookie: admin } = await login('admin')
  const res = await api('GET', '/api/me/details', { cookie: admin })
  assert.equal(res.status, 403)
  assert.equal(res.body.code, 'FORBIDDEN')
})

test('previousLogin reports the sign-in before the current one', async () => {
  const { me } = await login('juan.demo')
  assert.equal(me.previousLogin.channel, 'WEB')
  assert.equal(me.member.name, 'DELA CRUZ, JUAN DEMO')
  assert.equal(me.member.memberNo, '00-0000000-0')
})

test('five wrong passwords lock the account and end its sessions', async () => {
  const { cookie } = await login('locky')
  for (let i = 0; i < 5; i++) {
    assert.equal((await api('POST', '/api/auth/login', { body: { username: 'locky', password: 'wrong-password-1' } })).status, 401)
  }
  const correct = await api('POST', '/api/auth/login', { body: { username: 'locky', password: PASSWORDS.locky } })
  assert.equal(correct.status, 403)
  assert.equal(correct.body.code, 'ACCOUNT_LOCKED')
  assert.equal((await api('GET', '/api/auth/me', { cookie })).status, 401)
  assert.equal((await prisma.user.findUnique({ where: { username: 'locky' } })).status, 'LOCKED')
  assert.equal(await prisma.auditLog.count({ where: { action: 'ACCOUNT_LOCKED' } }), 1)
})

test('disabling an account stops its open session', async () => {
  const { cookie } = await login('gone')
  await prisma.user.update({ where: { username: 'gone' }, data: { status: 'DISABLED' } })
  const res = await api('GET', '/api/auth/me', { cookie })
  assert.equal(res.status, 401)
  assert.match(res.setCookie, /dp_session=;/, 'stale cookie cleared')
})

test('an expired session is refused and deleted', async () => {
  const { cookie } = await login('juan.demo')
  const id = hashToken(decodeURIComponent(cookie.split('=')[1]))
  await prisma.session.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } })
  assert.equal((await api('GET', '/api/auth/me', { cookie })).status, 401)
  assert.equal(await prisma.session.count({ where: { id } }), 0)
})

test('logout ends the session', async () => {
  const { cookie } = await login('juan.demo')
  const res = await api('POST', '/api/auth/logout', { cookie })
  assert.equal(res.status, 204)
  assert.match(res.setCookie, /dp_session=;/)
  assert.equal((await api('GET', '/api/auth/me', { cookie })).status, 401)
})

test('writes from another origin are refused', async () => {
  const body = { username: 'juan.demo', password: PASSWORDS['juan.demo'] }
  const evil = await api('POST', '/api/auth/login', { body, headers: { origin: 'http://evil.example' } })
  assert.equal(evil.status, 403)
  assert.equal(evil.body.code, 'BAD_ORIGIN')
  assert.equal((await api('POST', '/api/auth/login', { body, headers: { origin: base } })).status, 200)
})

test('malformed input is a 400, not a 500', async () => {
  const missing = await api('POST', '/api/auth/login', { body: { username: 'juan.demo' } })
  assert.equal(missing.status, 400)
  assert.equal(missing.body.code, 'VALIDATION')
  assert.equal((await api('POST', '/api/auth/login', { body: '{not json' })).status, 400)
  assert.equal((await api('POST', '/api/auth/login', { body: { username: ['x'], password: 1 } })).status, 400)
})
