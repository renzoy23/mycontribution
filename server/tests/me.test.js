// /api/me: a member sees exactly their own data, read-only.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, prisma, resetDatabase, startServer } from './helpers.js'

const date = iso => new Date(`${iso}T00:00:00Z`)
let server, api, juan, maria, admin

before(async () => {
  await resetDatabase()
  const adminUser = await prisma.user.create({ data: { username: 'admin', role: 'ADMIN', passwordHash: await hashPassword('temporary-pass-01') } })
  const [old, current] = await Promise.all([
    prisma.employer.create({ data: { employerNo: '00-0000001-0', name: 'EXAMPLE TRADING CO.' } }),
    prisma.employer.create({ data: { employerNo: '00-0000002-0', name: 'SAMPLE EMPLOYER INC.' } }),
  ])

  const juanMember = await prisma.member.create({
    data: {
      memberNo: '00-0000000-0', lastName: 'DELA CRUZ', firstName: 'JUAN', middleName: 'DEMO', sex: 'MALE',
      membershipType: 'EMPLOYEE', idIssuedOn: date('2018-10-29'),
      addresses: { create: [{ type: 'LOCAL_HOME', street: '123 SAMPLE ST.', city: 'DEMO CITY', zip: '0000' }] },
      contact: { create: { mobile: '0900-000-0000' } },
      idCard: { create: { cardType: 'MEMBER ID', captureDate: date('2020-02-19') } },
      coverage: {
        create: [
          { employerId: old.id, effectivityDate: date('2018-07-01'), reportingDate: date('2018-11-06') },
          { employerId: current.id, effectivityDate: date('2025-08-01'), reportingDate: date('2025-10-01') },
        ],
      },
      user: { create: { username: 'juan.demo', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-02') } },
    },
  })
  const mariaMember = await prisma.member.create({
    data: {
      memberNo: '00-0000000-9', lastName: 'SANTOS', firstName: 'MARIA', sex: 'FEMALE',
      user: { create: { username: 'maria.demo', role: 'MEMBER', passwordHash: await hashPassword('temporary-pass-03') } },
    },
  })

  const c = (memberId, fundType, periodYear, periodMonth, amount, extra = {}) =>
    ({ memberId, fundType, periodYear, periodMonth, amount, encodedById: adminUser.id, ...extra })
  await prisma.contribution.createMany({
    data: [
      c(juanMember.id, 'MONTHLY', 2025, 1, 1000), c(juanMember.id, 'MONTHLY', 2025, 2, 1000.5), c(juanMember.id, 'MONTHLY', 2026, 3, 1500),
      c(juanMember.id, 'MONTHLY', 2026, 4, 999, { status: 'VOIDED', voidedAt: new Date(), voidReason: 'Encoded twice' }),
      c(juanMember.id, 'SE_VM', 2024, 1, 500),
      c(mariaMember.id, 'MONTHLY', 2026, 1, 7777),
    ],
  })

  server = await startServer()
  api = server.api
  juan = await server.loginReady('juan.demo', 'temporary-pass-02')
  maria = await server.loginReady('maria.demo', 'temporary-pass-03')
  admin = await server.loginReady('admin', 'temporary-pass-01')
})

after(async () => {
  server?.close()
  await prisma.$disconnect()
})

test('details: the signed-in member\'s own record, with employment derived from coverage', async () => {
  const { status, body } = await api('GET', '/api/me/details', { cookie: juan })
  assert.equal(status, 200)
  assert.equal(body.member.memberNo, '00-0000000-0')
  assert.equal(body.member.name, 'DELA CRUZ, JUAN DEMO')
  assert.equal(body.member.idIssuedOn, '2018-10-29')
  assert.deepEqual(body.employment, {
    reportingDate: '2018-11-06', reportingEmployerNo: '00-0000001-0',
    latestEmployerNo: '00-0000002-0', latestEmployerName: 'SAMPLE EMPLOYER INC.',
  })
  assert.deepEqual(body.coverage.map(row => row.effectivityDate), ['2025-08-01', '2018-07-01'], 'newest first')
  assert.equal(body.addresses.localHome.street, '123 SAMPLE ST.')
  assert.equal(body.addresses.foreignHome, null)
  assert.equal(body.contact.mobile, '0900-000-0000')
  assert.equal(body.idCard.captureDate, '2020-02-19')
  assert.doesNotMatch(JSON.stringify(body), /passwordHash|encodedBy|"id"/, 'no internal fields')
})

test('a member cannot pick another member through the URL', async () => {
  for (const query of ['?memberId=2', '?memberNo=00-0000000-9', '?id=2']) {
    const { body } = await api('GET', `/api/me/details${query}`, { cookie: juan })
    assert.equal(body.member.memberNo, '00-0000000-0', query)
  }
  const other = await api('GET', '/api/me/details', { cookie: maria })
  assert.equal(other.body.member.memberNo, '00-0000000-9')
  assert.deepEqual(other.body.coverage, [])
  assert.equal(other.body.idCard, null)
})

test('contributions: one fund, pivoted by year, voided rows excluded', async () => {
  const { status, body } = await api('GET', '/api/me/contributions?fund=MONTHLY', { cookie: juan })
  assert.equal(status, 200)
  assert.deepEqual(body.years.map(y => y.year), [2026, 2025])
  const [y2026, y2025] = body.years
  assert.equal(y2026.months.length, 12)
  assert.equal(y2026.months[2], '1500.00')
  assert.equal(y2026.months[3], null, 'voided April not shown')
  assert.deepEqual(y2025.months.slice(0, 3), ['1000.00', '1000.50', null])
  assert.deepEqual(body.summary, { displayed: 3, notDisplayed: 0, posted: 3, totalAmount: '3500.50' })

  const seVm = await api('GET', '/api/me/contributions?fund=SE_VM', { cookie: juan })
  assert.deepEqual(seVm.body.summary.totalAmount, '500.00')
  const empty = await api('GET', '/api/me/contributions?fund=MPF', { cookie: juan })
  assert.deepEqual(empty.body, { fund: 'MPF', years: [], summary: { displayed: 0, notDisplayed: 0, posted: 0, totalAmount: '0.00' } })

  const mariaRows = await api('GET', '/api/me/contributions?fund=MONTHLY&memberId=1', { cookie: maria })
  assert.equal(mariaRows.body.summary.totalAmount, '7777.00', 'own rows only, extra params ignored')
})

test('an unknown or missing fund is a 400', async () => {
  for (const query of ['', '?fund=monthly', '?fund=LOANS', '?fund=MONTHLY&fund=SE_VM']) {
    const res = await api('GET', `/api/me/contributions${query}`, { cookie: juan })
    assert.equal(res.status, 400, query)
    assert.equal(res.body.code, 'VALIDATION')
  }
})

test('every write to /api/me is refused with 405 and changes nothing', async () => {
  const before = { count: await prisma.contribution.count(), member: await prisma.member.findUnique({ where: { memberNo: '00-0000000-0' } }) }
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    for (const path of ['/api/me/details', '/api/me/contributions', '/api/me/contributions?fund=MONTHLY', '/api/me/address']) {
      const res = await api(method, path, { cookie: juan, body: { lastName: 'HACKED', amount: 999999, periodYear: 2026, periodMonth: 5 } })
      assert.equal(res.status, 405, `${method} ${path}`)
      assert.equal(res.body.code, 'READ_ONLY')
      assert.equal(res.headers.get('allow'), 'GET, HEAD')
    }
  }
  assert.equal(await prisma.contribution.count(), before.count)
  assert.deepEqual(await prisma.member.findUnique({ where: { memberNo: '00-0000000-0' } }), before.member)
})

test('admins and signed-out visitors cannot use /api/me', async () => {
  assert.equal((await api('GET', '/api/me/details', { cookie: admin })).status, 403)
  assert.equal((await api('GET', '/api/me/contributions?fund=MONTHLY')).status, 401)
  assert.equal((await api('POST', '/api/me/details', { body: {} })).status, 401, 'auth is checked before the read-only rule')
})
