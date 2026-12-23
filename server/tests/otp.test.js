// Sign-in PIN by SMS: admin self-setup, the two-step sign-in, limits, and admin-managed member numbers.
// PINs are required for ADMIN in this suite; texts go to the memory driver.
import './otp-env.js'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { NEW_PASSWORD, hashPassword, memoryDriver, prisma, resetDatabase, sentMessages, startServer } from './helpers.js'

let server, api, bossId, anaId, loneId, boss, ana

const lastPin = () => /code: (\d{6})\./.exec(sentMessages.at(-1).text)[1]
const wrongPin = pin => (pin === '000000' ? '111111' : '000000')
const cookieFrom = (res, name) => res.cookies.map(c => c.split(';')[0]).find(c => c.startsWith(`${name}=`))
const otpCall = (method, path, otpCookie, body) => api(method, `/api/auth/login/otp${path}`, { cookie: otpCookie, body })

// Password step only; returns the dp_otp cookie.
async function startLogin(username, password) {
  const res = await api('POST', '/api/auth/login', { body: { username, password } })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.otpRequired, true)
  assert.equal(cookieFrom(res, 'dp_session'), undefined, 'no session before the PIN')
  return cookieFrom(res, 'dp_otp')
}

before(async () => {
  await resetDatabase()
  bossId = (await prisma.user.create({ data: { username: 'boss', role: 'ADMIN', passwordHash: await hashPassword('temporary-pass-01') } })).id
  anaId = (await prisma.member.create({
    include: { user: true },
    data: {
      memberNo: '00-0000000-1', lastName: 'REYES', firstName: 'ANA', sex: 'FEMALE', contact: { create: { mobile: '0917-111-2222' } },
      user: { create: { username: 'ana.reyes', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-02') } },
    },
  })).user.id
  loneId = (await prisma.member.create({
    include: { user: true },
    data: {
      memberNo: '00-0000000-2', lastName: 'LONE', firstName: 'MEMBER', sex: 'MALE',
      user: { create: { username: 'lone', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-03') } },
    },
  })).user.id
  server = await startServer()
  api = server.api
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

test('an admin without a number can sign in but must set one up before anything else', async () => {
  boss = await server.loginReady('boss', 'temporary-pass-01')
  const me = await api('GET', '/api/auth/me', { cookie: boss })
  assert.equal(me.body.otp.setupRequired, true)
  assert.equal(me.body.otp.required, true)
  const blocked = await api('GET', '/api/admin/members', { cookie: boss })
  assert.equal(blocked.status, 403)
  assert.equal(blocked.body.code, 'OTP_SETUP_REQUIRED')
})

test('members sign in with just a password (PINs off for them) and cannot use admin self-setup', async () => {
  ana = await server.loginReady('ana.reyes', 'temporary-pass-02')
  assert.equal((await api('GET', '/api/me/details', { cookie: ana })).status, 200)
  const res = await api('POST', '/api/auth/otp/setup', { cookie: ana, body: { mobile: '09171234567' } })
  assert.equal(res.status, 403)
})

test('admin setup: invalid number, wrong PIN, then the right PIN confirms the number', async () => {
  const bad = await api('POST', '/api/auth/otp/setup', { cookie: boss, body: { mobile: '12345' } })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.details[0].field, 'mobile')

  const sent = await api('POST', '/api/auth/otp/setup', { cookie: boss, body: { mobile: '0917 123 4567' } })
  assert.equal(sent.status, 200, JSON.stringify(sent.body))
  assert.equal(sent.body.sentTo, '+63***12****7')
  assert.equal(sent.body.codeSent, true)
  assert.equal(sentMessages.at(-1).to, '+639171234567')
  assert.match(sentMessages.at(-1).text, /^DemoPortal code: \d{6}\. Valid for 5 minutes\./)
  assert.doesNotMatch(sentMessages.at(-1).text, /SSS/i)

  const pin = lastPin()
  const wrong = await api('POST', '/api/auth/otp/setup/verify', { cookie: boss, body: { code: wrongPin(pin) } })
  assert.equal(wrong.status, 400)
  assert.equal(wrong.body.code, 'OTP_INVALID')
  assert.equal((await api('POST', '/api/auth/otp/setup/verify', { cookie: boss, body: { code: '12ab' } })).status, 400)

  const ok = await api('POST', '/api/auth/otp/setup/verify', { cookie: boss, body: { code: pin } })
  assert.equal(ok.status, 200)
  assert.deepEqual(ok.body.otp, { available: true, enabled: true, required: true, mobileMasked: '+63***12****7', verified: true, setupRequired: false })
  assert.equal((await api('GET', '/api/admin/members', { cookie: boss })).status, 200)
  assert.ok(await prisma.auditLog.findFirst({ where: { action: 'OTP_ENABLED' } }))
  assert.doesNotMatch(JSON.stringify(await prisma.auditLog.findMany()), /\+639171234567|code: \d/, 'no full number or PIN in the audit log')
})

let otpCookie

test('after a correct password the session waits for the PIN, and no text goes out until GET PIN', async () => {
  const before = sentMessages.length
  otpCookie = await startLogin('boss', NEW_PASSWORD)
  assert.equal(sentMessages.length, before)
  const state = await otpCall('GET', '', otpCookie)
  assert.equal(state.body.codeSent, false)
  assert.equal(state.body.sentTo, '+63***12****7')
  assert.equal((await otpCall('GET', '')).status, 401, 'no cookie, no step')
  assert.equal((await otpCall('POST', '/verify', otpCookie, { code: '123456' })).body.code, 'OTP_NOT_SENT')
})

test('GET PIN, the 60-second wait, a wrong PIN, then the right PIN signs in exactly once', async () => {
  const sent = await otpCall('POST', '/send', otpCookie)
  assert.equal(sent.status, 200)
  assert.equal(sent.body.codeSent, true)
  assert.equal(sent.body.codeLifetimeSeconds, 300)
  const again = await otpCall('POST', '/send', otpCookie)
  assert.equal(again.status, 429)
  assert.equal(again.body.code, 'OTP_COOLDOWN')

  const pin = lastPin()
  const wrong = await otpCall('POST', '/verify', otpCookie, { code: wrongPin(pin) })
  assert.equal(wrong.status, 401)
  assert.equal(wrong.body.code, 'OTP_INVALID')
  assert.match(wrong.body.error, /4 attempts left/)
  assert.equal((await prisma.user.findUnique({ where: { id: bossId } })).failedAttempts, 1, 'a wrong PIN counts like a wrong password')

  const ok = await otpCall('POST', '/verify', otpCookie, { code: pin })
  assert.equal(ok.status, 200)
  const session = cookieFrom(ok, 'dp_session')
  assert.ok(session)
  assert.match(cookieFrom(ok, 'dp_otp'), /^dp_otp=$/, 'PIN cookie cleared')
  assert.equal((await api('GET', '/api/admin/members', { cookie: session })).status, 200)
  assert.equal((await prisma.user.findUnique({ where: { id: bossId } })).failedAttempts, 0)
  assert.equal((await prisma.auditLog.findFirst({ where: { action: 'LOGIN' }, orderBy: { id: 'desc' } })).after.otp, 'SMS')
  assert.equal((await otpCall('POST', '/verify', otpCookie, { code: pin })).body.code, 'OTP_SESSION_EXPIRED', 'used once')
  boss = session
})

test('an expired PIN is refused', async () => {
  const cookie = await startLogin('boss', NEW_PASSWORD)
  await otpCall('POST', '/send', cookie)
  await prisma.otpChallenge.updateMany({ where: { userId: bossId }, data: { codeExpiresAt: new Date(Date.now() - 1000) } })
  const res = await otpCall('POST', '/verify', cookie, { code: lastPin() })
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'OTP_EXPIRED')
})

test('five wrong PINs end the step and lock the account like five wrong passwords', async () => {
  const cookie = await startLogin('boss', NEW_PASSWORD)
  await otpCall('POST', '/send', cookie)
  const pin = lastPin()
  for (let i = 0; i < 4; i++) assert.equal((await otpCall('POST', '/verify', cookie, { code: wrongPin(pin) })).body.code, 'OTP_INVALID')
  const last = await otpCall('POST', '/verify', cookie, { code: wrongPin(pin) })
  assert.equal(last.body.code, 'OTP_TOO_MANY')
  assert.equal((await otpCall('POST', '/verify', cookie, { code: pin })).status, 401, 'even the right PIN is useless now')
  assert.equal((await prisma.user.findUnique({ where: { id: bossId } })).status, 'LOCKED')
  assert.equal((await api('GET', '/api/auth/me', { cookie: boss })).status, 401, 'locking ends open sessions too')

  // Unlock and sign in again (password + PIN) for the remaining tests.
  await prisma.user.update({ where: { id: bossId }, data: { status: 'ACTIVE', failedAttempts: 0 } })
  const again = await startLogin('boss', NEW_PASSWORD)
  await otpCall('POST', '/send', again)
  boss = cookieFrom(await otpCall('POST', '/verify', again, { code: lastPin() }), 'dp_session')
  assert.ok(boss)
})

test('admins set member numbers (from the contact mobile or typed); never their own here', async () => {
  const put = (id, body, cookie = boss) => api('PUT', `/api/admin/users/${id}/otp`, { cookie, body })
  assert.equal((await put(anaId, { useContactMobile: true }, ana)).status, 403, 'members cannot')
  assert.equal((await put(bossId, { mobile: '09170000000' })).body.code, 'SELF_ACTION')
  assert.equal((await put(anaId, { mobile: 'call me' })).body.details[0].field, 'mobile')
  assert.equal((await put(loneId, { enabled: true })).body.details[0].field, 'mobile', 'no number, cannot turn on')
  assert.equal((await put(loneId, { useContactMobile: true })).body.details[0].field, 'mobile', 'no usable contact mobile')

  const res = await put(anaId, { useContactMobile: true, enabled: true })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.otp, { available: true, enabled: true, required: false, mobileMasked: '+63***11****2', verified: false, setupRequired: false, contactMobileMasked: '+63***11****2' })
  assert.doesNotMatch(JSON.stringify(res.body), /\+639171112222/, 'full number never returned')
  assert.ok(await prisma.auditLog.findFirst({ where: { action: 'OTP_SETTINGS_CHANGED' } }))
})

test('a member whose number an admin set confirms it with their first PIN sign-in', async () => {
  const cookie = await startLogin('ana.reyes', NEW_PASSWORD)
  await otpCall('POST', '/send', cookie)
  assert.equal(sentMessages.at(-1).to, '+639171112222')
  const ok = await otpCall('POST', '/verify', cookie, { code: lastPin() })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.otp.verified, true)
  assert.ok((await prisma.user.findUnique({ where: { id: anaId } })).otpMobileVerifiedAt)
})

test('a failed text does not use up the wait; the hourly limit stops further texts', async () => {
  const cookie = await startLogin('ana.reyes', NEW_PASSWORD)
  memoryDriver.failNext = true
  const failed = await otpCall('POST', '/send', cookie)
  assert.equal(failed.status, 502)
  assert.equal(failed.body.code, 'OTP_SEND_FAILED')
  assert.equal((await otpCall('POST', '/send', cookie)).status, 200, 'can retry right away')

  // Two texts so far this hour; three more reach the limit of five.
  const sent = await prisma.auditLog.count({ where: { action: 'OTP_SENT', entityId: String(anaId) } })
  await prisma.auditLog.createMany({ data: Array.from({ length: 5 - sent }, () => ({ action: 'OTP_SENT', entity: 'User', entityId: String(anaId) })) })
  const next = await startLogin('ana.reyes', NEW_PASSWORD)
  const limited = await otpCall('POST', '/send', next)
  assert.equal(limited.status, 429)
  assert.equal(limited.body.code, 'OTP_LIMIT')
})

test('changing a number cancels pending PINs and needs confirming again; cancel ends a step', async () => {
  assert.ok(await prisma.otpChallenge.count({ where: { userId: anaId } }))
  const res = await api('PUT', `/api/admin/users/${anaId}/otp`, { cookie: boss, body: { mobile: '0918 123 4567' } })
  assert.equal(res.body.otp.mobileMasked, '+63***12****7')
  assert.equal(res.body.otp.verified, false)
  assert.equal(await prisma.otpChallenge.count({ where: { userId: anaId } }), 0)

  const removed = await api('PUT', `/api/admin/users/${anaId}/otp`, { cookie: boss, body: { mobile: null } })
  assert.equal(removed.body.otp.enabled, false, 'no number turns PINs off')
  const plain = await api('POST', '/api/auth/login', { body: { username: 'ana.reyes', password: NEW_PASSWORD } })
  assert.ok(cookieFrom(plain, 'dp_session'), 'back to password-only')

  const cookie = await startLogin('boss', NEW_PASSWORD)
  assert.equal((await otpCall('POST', '/cancel', cookie)).status, 204)
  assert.equal((await otpCall('GET', '', cookie)).status, 401)
})
