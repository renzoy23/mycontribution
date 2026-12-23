// OTP_ENABLED off (the master switch): admins are required by role and a member has PINs turned on
// with a confirmed number, yet both sign in with just a password and nobody is sent to /setup-otp.
process.env.TEST_OTP_ENABLED = 'false'
process.env.TEST_OTP_REQUIRED_ROLES = 'ADMIN'
const { after, before, test } = await import('node:test')
const { default: assert } = await import('node:assert/strict')
const { hashPassword, prisma, resetDatabase, sentMessages, startServer } = await import('./helpers.js')

let server, api

before(async () => {
  await resetDatabase()
  await prisma.user.create({ data: { username: 'boss', role: 'ADMIN', passwordHash: await hashPassword('temporary-pass-01') } })
  await prisma.member.create({
    data: {
      memberNo: '00-0000000-1', lastName: 'REYES', firstName: 'ANA', sex: 'FEMALE',
      user: { create: {
        username: 'ana.reyes', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-02'),
        otpEnabled: true, otpMobile: '+639171112222', otpMobileVerifiedAt: new Date(),
      } },
    },
  })
  server = await startServer()
  api = server.api
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

test('an admin without a number signs in with a password and can use the admin pages', async () => {
  const boss = await server.loginReady('boss', 'temporary-pass-01')
  const me = await api('GET', '/api/auth/me', { cookie: boss })
  assert.equal(me.body.otp.available, false)
  assert.equal(me.body.otp.enabled, false)
  assert.equal(me.body.otp.required, false)
  assert.equal(me.body.otp.setupRequired, false)
  assert.equal((await api('GET', '/api/admin/members', { cookie: boss })).status, 200)
})

test('a member with PINs turned on signs in with just a password; no text is sent', async () => {
  const before = sentMessages.length
  const res = await api('POST', '/api/auth/login', { body: { username: 'ana.reyes', password: 'temporary-pass-02' } })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.otpRequired, undefined)
  assert.ok(res.cookies.some(c => c.startsWith('dp_session=')), 'session issued straight away')
  assert.equal(sentMessages.length, before)
})
