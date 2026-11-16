import { prisma } from '../db.js'

// One serializer for a member's full record, used by GET /api/me/details (member view) and the admin
// member pages (admin view). The admin view adds record ids (needed to edit rows) and the login account.
// Dates are 'YYYY-MM-DD' strings.

export const isoDate = date => date?.toISOString().slice(0, 10) ?? null

export const fullName = m => [`${m.lastName},`, m.firstName, m.middleName, m.suffix].filter(Boolean).join(' ')

export const nameSelect = { lastName: true, firstName: true, middleName: true, suffix: true }

export const ADDRESS_KEYS = { localHome: 'LOCAL_HOME', localMailing: 'LOCAL_MAILING', foreignHome: 'FOREIGN_HOME', foreignMailing: 'FOREIGN_MAILING' }

const coverageOrder = [{ effectivityDate: 'desc' }, { reportingDate: 'desc' }, { id: 'desc' }]

// Plain member columns, as sent to and from the admin profile form.
export const MEMBER_FIELDS = [
  'memberNo', 'lastName', 'firstName', 'middleName', 'suffix', 'sex', 'birthDate', 'idStatus', 'documentCompliance',
  'membershipStatus', 'membershipType', 'priorRegistrant', 'idIssuedOn', 'claimFlagStatus', 'transferredToNo',
  'coverageStatusChange', 'loanDisqualifiedOn', 'withdrawalReason', 'recordLocation',
]
const DATE_FIELDS = new Set(['birthDate', 'idIssuedOn', 'loanDisqualifiedOn'])

export async function loadMemberDetail(memberId, { admin = false } = {}) {
  const m = await prisma.member.findUnique({
    where: { id: memberId },
    include: {
      addresses: true, contact: true, idCard: true,
      coverage: { include: { employer: true }, orderBy: coverageOrder },
      ...(admin && { user: { select: { id: true, username: true, email: true, status: true, mustChangePassword: true, lastLoginAt: true } } }),
    },
  })
  if (!m) return null

  const coverage = m.coverage.map(c => ({
    ...(admin && { id: c.id }),
    effectivityDate: isoDate(c.effectivityDate),
    reportingDate: isoDate(c.reportingDate),
    employer: { ...(admin && { id: c.employer.id }), employerNo: c.employer.employerNo, name: c.employer.name },
  }))
  const latest = coverage[0]
  const first = coverage.at(-1)
  const address = type => {
    const a = m.addresses.find(row => row.type === type)
    return a ? { street: a.street, barangay: a.barangay, city: a.city, province: a.province, zip: a.zip, country: a.country } : null
  }

  return {
    member: {
      ...(admin && { id: m.id }),
      ...Object.fromEntries(MEMBER_FIELDS.filter(f => admin || f !== 'birthDate').map(f => [f, DATE_FIELDS.has(f) ? isoDate(m[f]) : m[f]])),
      name: fullName(m),
      ...(admin && { createdAt: m.createdAt, updatedAt: m.updatedAt }),
    },
    // Derived from coverage history, not stored: first report, and the newest employer.
    employment: {
      reportingDate: first?.reportingDate ?? null,
      reportingEmployerNo: first?.employer.employerNo ?? null,
      latestEmployerNo: latest?.employer.employerNo ?? null,
      latestEmployerName: latest?.employer.name ?? null,
    },
    addresses: Object.fromEntries(Object.entries(ADDRESS_KEYS).map(([key, type]) => [key, address(type)])),
    contact: { landline: m.contact?.landline ?? null, mobile: m.contact?.mobile ?? null, email: m.contact?.email ?? null },
    idCard: m.idCard && {
      captureSite: m.idCard.captureSite, captureDate: isoDate(m.idCard.captureDate), cardSerial: m.idCard.cardSerial,
      cardType: m.idCard.cardType, crn: m.idCard.crn, transactionStatus: m.idCard.transactionStatus,
    },
    coverage,
    ...(admin && { account: m.user }),
  }
}
