// Admin contribution grid: create, correct (with reason), void, re-post; members can only read.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, prisma, resetDatabase, startServer } from './helpers.js'

let server, api, admin, member, memberId, adminId

before(async () => {
  await resetDatabase()
  adminId = (await prisma.user.create({ data: { username: 'boss', role: 'ADMIN', passwordHash: await hashPassword('temporary-pass-01') } })).id
  memberId = (await prisma.member.create({
    data: {
      memberNo: '00-0000000-1', lastName: 'REYES', firstName: 'ANA', sex: 'FEMALE',
      user: { create: { username: 'ana.reyes', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-02') } },
    },
  })).id
  server = await startServer()
  api = server.api
  admin = await server.loginReady('boss', 'temporary-pass-01')
  member = await server.loginReady('ana.reyes', 'temporary-pass-02')
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

const base = () => `/api/admin/members/${memberId}/contributions`
const save = (year, months, reason, fund = 'MONTHLY') => api('PUT', `${base()}/${fund}/${year}`, { cookie: admin, body: { months, reason } })
const grid = (fund = 'MONTHLY') => api('GET', `${base()}?fund=${fund}`, { cookie: admin })
const months = (overrides = {}) => Array.from({ length: 12 }, (_, i) => overrides[i + 1] ?? null)
const memberView = async () => (await api('GET', '/api/me/contributions?fund=MONTHLY', { cookie: member })).body

test('members cannot read or write the admin grid', async () => {
  assert.equal((await api('GET', `${base()}?fund=MONTHLY`, { cookie: member })).status, 403)
  const put = await api('PUT', `${base()}/MONTHLY/2026`, { cookie: member, body: { months: months({ 1: 999 }) } })
  assert.equal(put.status, 403)
  assert.equal(await prisma.contribution.count(), 0)
})

test('new amounts post without a reason; blank and 0 mean nothing; commas are fine', async () => {
  const res = await save(2026, months({ 1: '1,950', 2: 1950, 3: '1950.5', 4: '', 5: 0 }))
  assert.equal(res.status, 200, JSON.stringify(res.body))
  assert.equal(res.body.changed, 3)
  const [row] = res.body.years
  assert.equal(row.year, 2026)
  assert.deepEqual(row.months.slice(0, 5).map(c => c?.amount ?? null), ['1950.00', '1950.00', '1950.50', null, null])
  assert.equal(row.months[0].encodedBy, 'boss')
  assert.equal(row.total, '5850.50')
  assert.deepEqual(res.body.summary, { posted: 3, voided: 0, totalAmount: '5850.50' })

  const mine = await memberView()
  assert.deepEqual(mine.years[0].months.slice(0, 4), ['1950.00', '1950.00', '1950.50', null])
  assert.equal(mine.summary.totalAmount, '5850.50')

  const audit = await prisma.auditLog.findMany({ where: { action: 'CONTRIBUTION_CREATE' } })
  assert.equal(audit.length, 3)
  assert.equal(audit[0].actorUserId, adminId)
  assert.equal(audit[0].after.period, '2026-01')
})

test('saving the same values changes nothing and logs nothing', async () => {
  const before = await prisma.auditLog.count()
  const res = await save(2026, months({ 1: '1950.00', 2: '1950', 3: '1,950.50' }))
  assert.equal(res.body.changed, 0)
  assert.equal(await prisma.auditLog.count(), before)
})

test('changing a posted amount needs a reason, then is logged with before/after', async () => {
  const noReason = await save(2026, months({ 1: 1950, 2: 2000, 3: 1950.5 }))
  assert.equal(noReason.status, 400)
  assert.equal(noReason.body.details[0].field, 'reason')
  assert.equal((await grid()).body.years[0].months[1].amount, '1950.00', 'nothing applied')

  const ok = await save(2026, months({ 1: 1950, 2: 2000, 3: 1950.5, 6: 1950 }), 'Employer remitted the corrected amount')
  assert.equal(ok.body.changed, 2)
  const update = await prisma.auditLog.findFirst({ where: { action: 'CONTRIBUTION_UPDATE' } })
  assert.deepEqual([update.before.amount, update.after.amount], ['1950.00', '2000.00'])
  assert.equal(update.reason, 'Employer remitted the corrected amount')
  assert.equal((await memberView()).years[0].months[1], '2000.00')
})

test('clearing a posted month voids it: hidden from the member, kept for the admin', async () => {
  const noReason = await save(2026, months({ 1: 1950, 2: 2000, 3: '' , 6: 1950 }))
  assert.equal(noReason.status, 400)

  const res = await save(2026, months({ 1: 1950, 2: 2000, 3: '', 6: 1950 }), 'Posted to the wrong month')
  const cell = res.body.years[0].months[2]
  assert.equal(cell.status, 'VOIDED')
  assert.equal(cell.voidReason, 'Posted to the wrong month')
  assert.deepEqual(res.body.summary, { posted: 3, voided: 1, totalAmount: '5900.00' })
  assert.equal(res.body.years[0].total, '5900.00')

  const mine = await memberView()
  assert.equal(mine.years[0].months[2], null)
  assert.equal(mine.summary.posted, 3)
  assert.equal(await prisma.contribution.count(), 4, 'row kept, not deleted')
})

test('entering an amount in a voided month re-posts the same row', async () => {
  const res = await save(2026, months({ 1: 1950, 2: 2000, 3: 1950, 6: 1950 }))
  assert.equal(res.status, 200, 'no reason needed to re-post')
  assert.equal(res.body.years[0].months[2].status, 'POSTED')
  assert.equal(res.body.summary.voided, 0)
  assert.equal(await prisma.contribution.count(), 4)
  assert.ok(await prisma.auditLog.findFirst({ where: { action: 'CONTRIBUTION_REPOST' } }))
})

test('funds and years are separate; years come newest first', async () => {
  await save(2019, months({ 12: 840 }))
  await save(2024, months({ 7: 500 }), undefined, 'SE_VM')
  assert.deepEqual((await grid()).body.years.map(y => y.year), [2026, 2019])
  assert.deepEqual((await grid('SE_VM')).body.years.map(y => y.year), [2024])
  assert.deepEqual((await grid('MPF')).body, { fund: 'MPF', years: [], summary: { posted: 0, voided: 0, totalAmount: '0.00' } })
})

test('bad input is refused field by field and nothing is saved', async () => {
  const before = await prisma.contribution.count()
  const bad = await save(2026, months({ 1: '-5', 2: 'abc', 3: '1.234', 4: '12345678901' }), 'x')
  assert.equal(bad.status, 400)
  assert.deepEqual(bad.body.details.map(d => d.field).sort(), ['months.0', 'months.1', 'months.2', 'months.3'])

  assert.equal((await api('PUT', `${base()}/MONTHLY/2026`, { cookie: admin, body: { months: [1, 2, 3] } })).status, 400)
  assert.equal((await api('PUT', `${base()}/MONTHLY/1900`, { cookie: admin, body: { months: months() } })).body.details[0].field, 'year')
  assert.equal((await api('PUT', `${base()}/LOANS/2026`, { cookie: admin, body: { months: months() } })).status, 400)
  assert.equal((await api('GET', `${base()}?fund=monthly`, { cookie: admin })).status, 400)
  assert.equal((await api('PUT', '/api/admin/members/999999/contributions/MONTHLY/2026', { cookie: admin, body: { months: months({ 1: 1 }) } })).status, 404)
  assert.equal(await prisma.contribution.count(), before)
})
