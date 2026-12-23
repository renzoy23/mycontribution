// Sign-in PIN through Twilio Verify (SMS_DRIVER=twilio). Twilio is replaced by a fake that keeps one
// pending code per number, so these tests check our side: what we send, how answers map to API errors,
// and that our own limits still apply.
import './otp-env.js'
import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { NEW_PASSWORD, hashPassword, prisma, resetDatabase, sentMessages, startServer } from './helpers.js'

const { config } = await import('../src/config.js')
const { VerifyGoneError, VerifyLimitError, twilioVerify } = await import('../src/lib/twilioVerify.js')

const MOBILE = '+639171234567'
const pending = new Map() // number -> code Twilio would have texted
const calls = []
let failSend = null

let server, api, adminId

const cookieFrom = (res, name) => res.cookies.map(c => c.split(';')[0]).find(c => c.startsWith(`${name}=`))
const otpCall = (method, path, otpCookie, body) => api(method, `/api/auth/login/otp${path}`, { cookie: otpCookie, body })

async function startLogin() {
  const res = await api('POST', '/api/auth/login', { body: { username: 'boss', password: NEW_PASSWORD } })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.otpRequired, true)
  return cookieFrom(res, 'dp_otp')
}

before(async () => {
  config.sms.driver = 'twilio'
  twilioVerify.send = async to => {
    calls.push({ op: 'send', to })
    if (failSend) { const err = failSend; failSend = null; throw err }
    pending.set(to, '424242')
  }
  twilioVerify.check = async (to, code) => {
    calls.push({ op: 'check', to, code })
    if (!pending.has(to)) throw new VerifyGoneError('not found')
    if (pending.get(to) !== code) return false
    pending.delete(to)
    return true
  }

  await resetDatabase()
  adminId = (await prisma.user.create({
    data: {
      username: 'boss', role: 'ADMIN', passwordHash: await hashPassword(NEW_PASSWORD), mustChangePassword: false,
      otpMobile: MOBILE, otpMobileVerifiedAt: new Date(), otpEnabled: true,
    },
  })).id
  server = await startServer()
  api = server.api
})

beforeEach(async () => {
  pending.clear()
  calls.length = 0
  await prisma.$executeRawUnsafe('TRUNCATE audit_logs') // append-only (no DELETE); keeps each test under the hourly cap
  await prisma.user.update({ where: { id: adminId }, data: { failedAttempts: 0, status: 'ACTIVE' } })
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

test('GET PIN asks Twilio to text the number; our own text is not sent and no code is stored', async () => {
  const before = sentMessages.length
  const cookie = await startLogin()
  const sent = await otpCall('POST', '/send', cookie)
  assert.equal(sent.status, 200, JSON.stringify(sent.body))
  assert.equal(sent.body.codeSent, true)
  assert.deepEqual(calls, [{ op: 'send', to: MOBILE }])
  assert.equal(sentMessages.length, before, 'Twilio sends the text, not our SMS driver')
  const row = await prisma.otpChallenge.findFirst({ where: { userId: adminId } })
  assert.doesNotMatch(row.codeHash, /424242/)

  const again = await otpCall('POST', '/send', cookie)
  assert.equal(again.body.code, 'OTP_COOLDOWN', 'our GET PIN wait still applies')
})

test('a wrong code counts as an attempt; the right one signs in', async () => {
  const cookie = await startLogin()
  await otpCall('POST', '/send', cookie)
  const wrong = await otpCall('POST', '/verify', cookie, { code: '111111' })
  assert.equal(wrong.status, 401)
  assert.equal(wrong.body.code, 'OTP_INVALID')
  assert.match(wrong.body.error, /4 attempts left/)

  const ok = await otpCall('POST', '/verify', cookie, { code: '424242' })
  assert.equal(ok.status, 200, JSON.stringify(ok.body))
  assert.ok(cookieFrom(ok, 'dp_session'))
  assert.deepEqual(calls.filter(c => c.op === 'check').map(c => c.to), [MOBILE, MOBILE])
})

test('a code Twilio no longer has (expired or used) is reported as expired', async () => {
  const cookie = await startLogin()
  await otpCall('POST', '/send', cookie)
  pending.clear()
  const res = await otpCall('POST', '/verify', cookie, { code: '424242' })
  assert.equal(res.status, 400)
  assert.equal(res.body.code, 'OTP_EXPIRED')
})

test("Twilio's per-number cap becomes OTP_LIMIT; other send errors are a retryable 502", async () => {
  const cookie = await startLogin()
  failSend = new VerifyLimitError('Max send attempts reached')
  const limited = await otpCall('POST', '/send', cookie)
  assert.equal(limited.status, 429)
  assert.equal(limited.body.code, 'OTP_LIMIT')

  failSend = new Error('network down')
  const failed = await otpCall('POST', '/send', cookie)
  assert.equal(failed.status, 502)
  assert.equal(failed.body.code, 'OTP_SEND_FAILED')
  assert.equal((await otpCall('POST', '/send', cookie)).status, 200, 'a failed send does not use up the wait')
})

test('a Twilio outage while checking is a 502 and does not use up an attempt', async () => {
  const cookie = await startLogin()
  await otpCall('POST', '/send', cookie)
  const original = twilioVerify.check
  twilioVerify.check = async () => { throw new Error('timeout') }
  try {
    const res = await otpCall('POST', '/verify', cookie, { code: '424242' })
    assert.equal(res.status, 502)
    assert.equal(res.body.code, 'OTP_CHECK_FAILED')
  } finally {
    twilioVerify.check = original
  }
  const row = await prisma.otpChallenge.findFirst({ where: { userId: adminId } })
  assert.equal(row.attempts, 0)
})
