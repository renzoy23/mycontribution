// /api/admin users, members and employers: admins can do everything, members nothing, and every
// change lands in the audit log.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, prisma, resetDatabase, startServer } from './helpers.js'

let server, api, admin, adminId, member

before(async () => {
  await resetDatabase()
  adminId = (await prisma.user.create({ data: { username: 'boss', role: 'ADMIN', passwordHash: await hashPassword('temporary-pass-01') } })).id
  await prisma.member.create({
    data: {
      memberNo: '00-0000000-1', lastName: 'REYES', firstName: 'ANA', sex: 'FEMALE',
      user: { create: { username: 'ana.reyes', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-02') } },
    },
  })
  server = await startServer()
  api = server.api
  admin = await server.loginReady('boss', 'temporary-pass-01')
  member = await server.loginReady('ana.reyes', 'temporary-pass-02')
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

const as = cookie => ({
  get: path => api('GET', path, { cookie }),
  post: (path, body = {}) => api('POST', path, { cookie, body }),
  patch: (path, body) => api('PATCH', path, { cookie, body }),
  put: (path, body) => api('PUT', path, { cookie, body }),
  del: path => api('DELETE', path, { cookie }),
})
const A = () => as(admin)
const lastAudit = action => prisma.auditLog.findFirst({ where: { action }, orderBy: { id: 'desc' } })

const newMember = {
  memberNo: '00-0000000-2', lastName: ' dela cruz ', firstName: 'juan', middleName: '', sex: 'MALE',
  membershipType: 'employee', idIssuedOn: '2018-10-29', priorRegistrant: false,
}
let memberId, employerA, employerB, coverageId

test('members are refused on every admin endpoint, and nothing changes', async () => {
  const counts = async () => Promise.all([prisma.member.count(), prisma.user.count(), prisma.employer.count(), prisma.auditLog.count()])
  const startCounts = await counts()
  const M = as(member)
  const calls = [
    M.get('/api/admin/users'), M.get('/api/admin/users/1'), M.post('/api/admin/users', { username: 'x.y.z', role: 'ADMIN' }),
    M.patch('/api/admin/users/2', { email: 'a@b.co' }), M.post('/api/admin/users/2/status', { status: 'ACTIVE' }),
    M.post('/api/admin/users/1/reset-password'),
    M.get('/api/admin/members'), M.get('/api/admin/members/1'), M.post('/api/admin/members', newMember),
    M.patch('/api/admin/members/1', { lastName: 'HACKED' }), M.put('/api/admin/members/1/addresses', { localHome: { street: 'X' } }),
    M.put('/api/admin/members/1/contact', { mobile: '0911-111-1111' }), M.put('/api/admin/members/1/id-card', { crn: '1' }),
    M.post('/api/admin/members/1/coverage', {}), M.patch('/api/admin/members/1/coverage/1', {}), M.del('/api/admin/members/1/coverage/1'),
    M.get('/api/admin/employers'), M.post('/api/admin/employers', { employerNo: '00-0000009-0', name: 'X' }), M.patch('/api/admin/employers/1', { name: 'X' }),
  ]
  for (const res of await Promise.all(calls)) {
    assert.equal(res.status, 403)
    assert.equal(res.body.code, 'FORBIDDEN')
  }
  assert.deepEqual(await counts(), startCounts)
})

test('employers: create, normalize, reject duplicates and bad numbers, rename', async () => {
  const created = await A().post('/api/admin/employers', { employerNo: '00-0000001-0', name: 'example trading co.' })
  assert.equal(created.status, 201)
  assert.equal(created.body.name, 'EXAMPLE TRADING CO.')
  employerA = created.body.id
  employerB = (await A().post('/api/admin/employers', { employerNo: '00-0000002-0', name: 'Sample Employer Inc.' })).body.id

  const dup = await A().post('/api/admin/employers', { employerNo: '00-0000001-0', name: 'Other' })
  assert.equal(dup.status, 409)
  assert.equal(dup.body.details[0].field, 'employerNo')
  assert.equal((await A().post('/api/admin/employers', { employerNo: '123', name: 'Bad' })).status, 400)

  const renamed = await A().patch(`/api/admin/employers/${employerB}`, { name: 'SAMPLE EMPLOYER INC.' })
  assert.equal(renamed.body.name, 'SAMPLE EMPLOYER INC.')
  assert.equal((await A().get('/api/admin/employers?q=sample')).body.items.length, 1)
})

test('create a member with a login account in one step', async () => {
  const res = await A().post('/api/admin/members', { ...newMember, account: { username: 'Juan.Dela', email: 'JUAN@EXAMPLE.COM' } })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  memberId = res.body.member.id
  assert.equal(res.body.member.name, 'DELA CRUZ, JUAN', 'trimmed, uppercased, blank middle name dropped')
  assert.equal(res.body.member.membershipType, 'EMPLOYEE')
  assert.equal(res.body.member.idStatus, 'ACTIVE', 'default')
  assert.equal(res.body.account.username, 'juan.dela')
  assert.equal(res.body.account.email, 'juan@example.com')
  assert.match(res.body.temporaryPassword, /^[\w-]{16}$/)

  // The temporary password works and must be changed.
  const login = await server.login('juan.dela', res.body.temporaryPassword)
  assert.equal(login.me.passwordChangeRequired, true)
  assert.equal(login.me.member.memberNo, '00-0000000-2')

  const audit = await lastAudit('MEMBER_CREATE')
  assert.equal(audit.actorUserId, adminId)
  assert.ok(await lastAudit('USER_CREATE'))
  assert.doesNotMatch(JSON.stringify(await prisma.auditLog.findMany()), /passwordHash|temporaryPassword/)
})

test('member create rejects bad input and duplicates field by field', async () => {
  const bad = await A().post('/api/admin/members', { memberNo: '0000', lastName: '', sex: 'X', idIssuedOn: '2018-02-30' })
  assert.equal(bad.status, 400)
  const fields = bad.body.details.map(d => d.field).sort()
  assert.deepEqual(fields, ['firstName', 'idIssuedOn', 'lastName', 'memberNo', 'sex'])

  const dupNo = await A().post('/api/admin/members', newMember)
  assert.equal(dupNo.status, 409)
  assert.equal(dupNo.body.details[0].field, 'memberNo')

  const dupUser = await A().post('/api/admin/members', { ...newMember, memberNo: '00-0000000-3', account: { username: 'ana.reyes' } })
  assert.equal(dupUser.status, 409)
  assert.equal(dupUser.body.details[0].field, 'username')
  assert.equal(await prisma.member.count({ where: { memberNo: '00-0000000-3' } }), 0, 'nothing half-created')
})

test('search finds members by ID number or any name words', async () => {
  const byName = await A().get('/api/admin/members?q=cruz%20juan')
  assert.deepEqual(byName.body.items.map(m => m.memberNo), ['00-0000000-2'])
  const byNo = await A().get('/api/admin/members?q=0000000-1')
  assert.deepEqual(byNo.body.items.map(m => m.name), ['REYES, ANA'])
  const page = await A().get('/api/admin/members?pageSize=1&page=2')
  assert.equal(page.body.total, 2)
  assert.equal(page.body.items.length, 1)
})

test('profile edits are audited as a diff and show up for the member', async () => {
  const res = await A().patch(`/api/admin/members/${memberId}`, { firstName: 'Juan', middleName: 'demo', recordLocation: 'demo branch', idIssuedOn: '2018-10-29' })
  assert.equal(res.status, 200)
  assert.equal(res.body.member.name, 'DELA CRUZ, JUAN DEMO')
  const audit = await lastAudit('MEMBER_UPDATE')
  assert.deepEqual(audit.before, { middleName: null, recordLocation: null }, 'unchanged fields are not logged')
  assert.deepEqual(audit.after, { middleName: 'DEMO', recordLocation: 'DEMO BRANCH' })

  const noop = await prisma.auditLog.count()
  await A().patch(`/api/admin/members/${memberId}`, { firstName: 'JUAN' })
  assert.equal(await prisma.auditLog.count(), noop, 'no change, no audit row')

  const juan = await server.loginReady('juan.dela', (await A().post(`/api/admin/users/${(await prisma.user.findUnique({ where: { username: 'juan.dela' } })).id}/reset-password`)).body.temporaryPassword)
  const own = await api('GET', '/api/me/details', { cookie: juan })
  assert.equal(own.body.member.name, 'DELA CRUZ, JUAN DEMO')
  assert.equal(own.body.member.recordLocation, 'DEMO BRANCH')
})

test('addresses, contact and ID card: set, clear, and validate', async () => {
  const set = await A().put(`/api/admin/members/${memberId}/addresses`, {
    localHome: { street: '123 sample st.', city: 'demo city', zip: '0000' },
    localMailing: { street: '', city: '' },
  })
  assert.equal(set.status, 200)
  assert.equal(set.body.addresses.localHome.street, '123 SAMPLE ST.')
  assert.equal(set.body.addresses.localMailing, null, 'all-blank address is not stored')
  const kept = await A().put(`/api/admin/members/${memberId}/addresses`, { localMailing: { street: 'unit 4' } })
  assert.equal(kept.body.addresses.localHome.city, 'DEMO CITY', 'omitted slots are kept')
  const cleared = await A().put(`/api/admin/members/${memberId}/addresses`, { localMailing: null })
  assert.equal(cleared.body.addresses.localMailing, null)

  const contact = await A().put(`/api/admin/members/${memberId}/contact`, { mobile: '0900-000-0000', email: 'Juan.Demo@Example.com', landline: '' })
  assert.deepEqual(contact.body.contact, { landline: null, mobile: '0900-000-0000', email: 'juan.demo@example.com' })
  const badContact = await A().put(`/api/admin/members/${memberId}/contact`, { mobile: 'call me', email: 'nope' })
  assert.deepEqual(badContact.body.details.map(d => d.field).sort(), ['email', 'mobile'])

  const card = await A().put(`/api/admin/members/${memberId}/id-card`, { cardType: 'member id', captureDate: '2020-02-19', crn: '0000-0000000-0' })
  assert.equal(card.body.idCard.cardType, 'MEMBER ID')
  assert.equal(card.body.idCard.captureDate, '2020-02-19')
  const noCard = await A().put(`/api/admin/members/${memberId}/id-card`, {})
  assert.equal(noCard.body.idCard, null)
  assert.ok(await lastAudit('MEMBER_ID_CARD_UPDATE'))
})

test('coverage history: add, edit, delete, with date and ownership checks', async () => {
  const add = await A().post(`/api/admin/members/${memberId}/coverage`, { employerId: employerA, effectivityDate: '2018-07-01', reportingDate: '2018-11-06' })
  assert.equal(add.status, 201)
  const add2 = await A().post(`/api/admin/members/${memberId}/coverage`, { employerId: employerB, effectivityDate: '2025-08-01', reportingDate: '2025-10-01' })
  assert.equal(add2.body.employment.latestEmployerName, 'SAMPLE EMPLOYER INC.')
  assert.equal(add2.body.employment.reportingEmployerNo, '00-0000001-0')
  coverageId = add2.body.coverage[0].id

  const backwards = await A().post(`/api/admin/members/${memberId}/coverage`, { employerId: employerA, effectivityDate: '2020-05-01', reportingDate: '2020-01-01' })
  assert.equal(backwards.status, 400)
  assert.equal(backwards.body.details[0].field, 'reportingDate')
  const noEmployer = await A().post(`/api/admin/members/${memberId}/coverage`, { employerId: 9999, effectivityDate: '2020-01-01', reportingDate: '2020-02-01' })
  assert.equal(noEmployer.body.details[0].field, 'employerId')
  const partialBackwards = await A().patch(`/api/admin/members/${memberId}/coverage/${coverageId}`, { reportingDate: '2025-01-01' })
  assert.equal(partialBackwards.status, 400, 'checked against the stored effectivity date')

  const edit = await A().patch(`/api/admin/members/${memberId}/coverage/${coverageId}`, { reportingDate: '2025-09-15' })
  assert.equal(edit.body.coverage[0].reportingDate, '2025-09-15')

  const otherMember = (await prisma.member.findUnique({ where: { memberNo: '00-0000000-1' } })).id
  assert.equal((await A().del(`/api/admin/members/${otherMember}/coverage/${coverageId}`)).status, 404, 'coverage must belong to the member in the URL')

  const del = await A().del(`/api/admin/members/${memberId}/coverage/${coverageId}`)
  assert.equal(del.body.coverage.length, 1)
  assert.equal((await lastAudit('COVERAGE_DELETE')).before.employerId, employerB)
})

test('user accounts: create admin, link member, refuse bad links', async () => {
  const created = await A().post('/api/admin/users', { username: 'second.admin', role: 'ADMIN', email: 'ops@example.com' })
  assert.equal(created.status, 201)
  assert.equal(created.body.user.role, 'ADMIN')
  assert.ok(created.body.temporaryPassword)

  const adminWithMember = await A().post('/api/admin/users', { username: 'weird', role: 'ADMIN', memberId })
  assert.equal(adminWithMember.body.details[0].field, 'memberId')
  const memberWithout = await A().post('/api/admin/users', { username: 'weird', role: 'MEMBER' })
  assert.equal(memberWithout.body.details[0].field, 'memberId')
  const taken = await A().post('/api/admin/users', { username: 'weird', role: 'MEMBER', memberId })
  assert.equal(taken.status, 409, 'member already has an account')
  assert.equal((await A().post('/api/admin/users', { username: 'second.admin', role: 'ADMIN' })).body.details[0].field, 'username')
  assert.equal((await A().post('/api/admin/users', { username: 'x.y', role: 'ADMIN', email: 'ops@example.com' })).body.details[0].field, 'email')

  const loner = await prisma.member.create({ data: { memberNo: '00-0000000-5', lastName: 'LONE', firstName: 'MEMBER', sex: 'MALE' } })
  const linked = await A().post('/api/admin/users', { username: 'lone.member', role: 'MEMBER', memberId: loner.id })
  assert.equal(linked.status, 201)
  assert.equal(linked.body.user.member.memberNo, '00-0000000-5')

  const list = await A().get('/api/admin/users?role=ADMIN')
  assert.deepEqual(list.body.items.map(u => u.username), ['boss', 'second.admin'])
})

test('lock, unlock, disable and reset password; never on yourself', async () => {
  const ana = await prisma.user.findUnique({ where: { username: 'ana.reyes' } })
  const anaSession = await server.login('ana.reyes', 'brand-new-secret-99')

  const locked = await A().post(`/api/admin/users/${ana.id}/status`, { status: 'LOCKED', reason: 'Suspicious activity' })
  assert.equal(locked.body.status, 'LOCKED')
  assert.equal((await api('GET', '/api/auth/me', { cookie: anaSession.cookie })).status, 401, 'signed out')
  assert.equal((await api('POST', '/api/auth/login', { body: { username: 'ana.reyes', password: 'brand-new-secret-99' } })).body.code, 'ACCOUNT_LOCKED')
  assert.equal((await lastAudit('USER_STATUS')).reason, 'Suspicious activity')

  assert.equal((await A().post(`/api/admin/users/${ana.id}/status`, { status: 'ACTIVE' })).body.status, 'ACTIVE')
  await server.login('ana.reyes', 'brand-new-secret-99')

  const reset = await A().post(`/api/admin/users/${ana.id}/reset-password`)
  assert.equal(reset.status, 200)
  assert.equal((await api('POST', '/api/auth/login', { body: { username: 'ana.reyes', password: 'brand-new-secret-99' } })).status, 401, 'old password gone')
  const fresh = await server.login('ana.reyes', reset.body.temporaryPassword)
  assert.equal(fresh.me.passwordChangeRequired, true)

  await A().post(`/api/admin/users/${ana.id}/status`, { status: 'DISABLED' })
  assert.equal((await api('POST', '/api/auth/login', { body: { username: 'ana.reyes', password: reset.body.temporaryPassword } })).body.code, 'ACCOUNT_DISABLED')

  const self = await A().post(`/api/admin/users/${adminId}/status`, { status: 'DISABLED' })
  assert.equal(self.status, 400)
  assert.equal(self.body.code, 'SELF_ACTION')
  assert.equal((await A().post(`/api/admin/users/${adminId}/reset-password`)).status, 400)
  assert.equal((await prisma.user.findUnique({ where: { id: adminId } })).status, 'ACTIVE')
})

test('unknown ids are 404s', async () => {
  for (const path of ['/api/admin/members/999999', '/api/admin/members/abc', '/api/admin/users/999999', '/api/admin/users/-1']) {
    assert.equal((await A().get(path)).status, 404, path)
  }
  assert.equal((await A().patch('/api/admin/employers/999999', { name: 'X' })).status, 404)
})
