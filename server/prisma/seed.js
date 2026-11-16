// Seeds the demo member that src/components/Dashboard.jsx currently hardcodes, so the pages look the
// same once they read from the API. Every value is fake. Safe to re-run: it skips an existing member.
//
// Contributions are admin-encoded by design, so this needs an admin first:
//   npm run create-admin -- <username>   then   npm run db:seed
import { prisma } from '../src/db.js'
import { MIN_PASSWORD_LENGTH, generatePassword, hashPassword } from '../src/lib/password.js'

const MEMBER_NO = '00-0000000-0'
const MEMBER_USERNAME = 'juan.demo'
const date = iso => new Date(`${iso}T00:00:00Z`)

const employers = [
  { employerNo: '00-0000001-0', name: 'EXAMPLE TRADING CO.' },
  { employerNo: '00-0000002-0', name: 'SAMPLE EMPLOYER INC.' },
]

// [effectivity, reporting, employerNo]; same rows as the Coverage History timeline.
const coverage = [
  ['2025-08-01', '2025-10-01', '00-0000002-0'],
  ['2025-06-01', '2025-08-07', '00-0000002-0'],
  ['2025-06-01', '2025-10-01', '00-0000002-0'],
  ['2018-07-01', '2018-11-06', '00-0000001-0'],
]

// Monthly contributions: [year, [[fromMonth, toMonth, amount], ...]].
const monthly = [
  [2026, [[1, 8, 1950]]],
  [2025, [[6, 12, 1950]]],
  [2021, [[1, 9, 780]]],
  [2020, [[1, 5, 840], [8, 12, 720]]],
  [2019, [[1, 3, 770], [4, 12, 840]]],
  [2018, [[7, 12, 770]]],
]

async function main() {
  const admin = await prisma.user.findFirst({ where: { role: 'ADMIN', status: 'ACTIVE' }, orderBy: { id: 'asc' } })
  if (!admin) throw new Error('No ADMIN account found. Run `npm run create-admin -- <username>` first.')

  const supplied = process.env.SEED_MEMBER_PASSWORD
  if (supplied && supplied.length < MIN_PASSWORD_LENGTH) throw new Error(`SEED_MEMBER_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`)

  if (await prisma.member.findUnique({ where: { memberNo: MEMBER_NO } })) {
    console.log(`Demo member ${MEMBER_NO} already exists; nothing to do. Use \`npm run db:reset\` to start over.`)
    return
  }

  const password = supplied || generatePassword()
  const passwordHash = await hashPassword(password)

  await prisma.$transaction(async tx => {
    const erId = {}
    for (const e of employers) {
      erId[e.employerNo] = (await tx.employer.upsert({ where: { employerNo: e.employerNo }, update: {}, create: e })).id
    }

    const member = await tx.member.create({
      data: {
        memberNo: MEMBER_NO, lastName: 'DELA CRUZ', firstName: 'JUAN', middleName: 'DEMO', sex: 'MALE',
        idStatus: 'ACTIVE', documentCompliance: 'APPLICATION THRU THE WEB', membershipStatus: 'PERMANENT',
        membershipType: 'EMPLOYEE', priorRegistrant: false, idIssuedOn: date('2018-10-29'),
        claimFlagStatus: 'NO FINAL/FUNERAL CLAIM', coverageStatusChange: 'NO STATUS CHANGE', recordLocation: 'DEMO BRANCH',
        createdById: admin.id, updatedById: admin.id,
        addresses: {
          create: [
            { type: 'LOCAL_HOME', street: '123 SAMPLE ST.', barangay: 'POBLACION (BGY. 1)', city: 'DEMO CITY (CAPITAL)', province: 'DEMO PROVINCE', zip: '0000' },
            { type: 'LOCAL_MAILING', street: 'UNIT 4 SAMPLE BLDG. 456 EXAMPLE AVE.', barangay: 'POBLACION (BGY. 1)', city: 'DEMO CITY (CAPITAL)', province: 'DEMO PROVINCE', zip: '0000' },
          ],
        },
        contact: { create: { mobile: '0900-000-0000', email: 'juan.demo@example.com' } },
        idCard: {
          create: {
            captureSite: 'DEMO BRANCH', captureDate: date('2020-02-19'), cardSerial: '0000000000DEMO00001',
            cardType: 'MEMBER ID', crn: '0000-0000000-0', transactionStatus: 'INACTIVE CARD',
          },
        },
        coverage: {
          create: coverage.map(([effectivity, reporting, erNo]) => ({
            effectivityDate: date(effectivity), reportingDate: date(reporting), employerId: erId[erNo],
          })),
        },
        user: {
          create: { username: MEMBER_USERNAME, role: 'MEMBER', passwordHash, mustChangePassword: true, createdById: admin.id },
        },
      },
    })

    const rows = monthly.flatMap(([year, ranges]) => ranges.flatMap(([from, to, amount]) =>
      Array.from({ length: to - from + 1 }, (_, i) => ({
        memberId: member.id, fundType: 'MONTHLY', periodYear: year, periodMonth: from + i, amount,
        employerId: erId[year >= 2025 ? '00-0000002-0' : '00-0000001-0'], encodedById: admin.id,
      }))))
    await tx.contribution.createMany({ data: rows })

    await tx.auditLog.create({
      data: {
        action: 'SEED', entity: 'Member', entityId: String(member.id),
        after: { memberNo: MEMBER_NO, username: MEMBER_USERNAME, contributions: rows.length }, reason: 'prisma/seed.js',
      },
    })
    console.log(`Seeded member ${MEMBER_NO} with ${coverage.length} coverage rows and ${rows.length} monthly contributions (encoded by "${admin.username}").`)
  })

  console.log(`Member login: ${MEMBER_USERNAME}`)
  if (!supplied) console.log(`Temporary password (shown once): ${password}`)
}

try {
  await main()
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
