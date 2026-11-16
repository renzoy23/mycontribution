import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../db.js'
import { audit, diff } from '../../lib/audit.js'
import { HttpError } from '../../lib/errors.js'
import {
  conflict, fieldError, idNumber, isoDate, listQuery, optionalDate, optionalEmail, optionalPhone, optionalText,
  parseId, parseOrThrow, positiveId, requiredText, username,
} from '../../lib/validation.js'
import { validate, validateQuery } from '../../middleware/validate.js'
import { ADDRESS_KEYS, MEMBER_FIELDS, fullName, loadMemberDetail } from '../../services/members.js'
import { assertAccountUnique, createAccount } from './users.js'

// /api/admin/members: member records and everything on the Member Details page.
// Members are never deleted (contributions reference them); every write is audited.

const memberFields = {
  memberNo: idNumber,
  lastName: requiredText(60),
  firstName: requiredText(60),
  middleName: optionalText(60),
  suffix: optionalText(10),
  sex: z.enum(['MALE', 'FEMALE'], { errorMap: () => ({ message: 'Choose MALE or FEMALE.' }) }),
  birthDate: optionalDate,
  idStatus: requiredText(40),
  documentCompliance: optionalText(),
  membershipStatus: optionalText(40),
  membershipType: optionalText(40),
  priorRegistrant: z.boolean(),
  idIssuedOn: optionalDate,
  claimFlagStatus: optionalText(),
  transferredToNo: optionalText(20),
  coverageStatusChange: optionalText(),
  loanDisqualifiedOn: optionalDate,
  withdrawalReason: optionalText(),
  recordLocation: optionalText(),
}

const createSchema = z.object({
  ...memberFields,
  idStatus: memberFields.idStatus.default('ACTIVE'),
  priorRegistrant: memberFields.priorRegistrant.default(false),
  account: z.object({ username, email: optionalEmail }).nullable().optional(),
})
const updateSchema = z.object(memberFields).partial()

const addressShape = {
  street: optionalText(150), barangay: optionalText(80), city: optionalText(80),
  province: optionalText(80), zip: optionalText(10), country: optionalText(60),
}
const ADDRESS_FIELDS = Object.keys(addressShape)
const address = z.object(addressShape).nullable()
// Same keys in the same order with nulls, so before/after compare and audit cleanly.
const addressValue = a => (a ? Object.fromEntries(ADDRESS_FIELDS.map(f => [f, a[f] ?? null])) : null)
const addressesSchema = z.object(Object.fromEntries(Object.keys(ADDRESS_KEYS).map(key => [key, address.optional()])))

const contactSchema = z.object({ landline: optionalPhone, mobile: optionalPhone, email: optionalEmail })

const idCardSchema = z.object({
  captureSite: optionalText(), captureDate: optionalDate, cardSerial: optionalText(40),
  cardType: optionalText(40), crn: optionalText(20), transactionStatus: optionalText(40),
})

const coverageFields = { employerId: positiveId, effectivityDate: isoDate, reportingDate: isoDate }
const reportingAfterEffectivity = (body, ctx) => {
  if (body.effectivityDate && body.reportingDate && body.reportingDate < body.effectivityDate) {
    ctx.addIssue({ code: 'custom', path: ['reportingDate'], message: 'The reporting date cannot be before the effectivity date.' })
  }
}
const coverageCreateSchema = z.object(coverageFields).superRefine(reportingAfterEffectivity)
const coverageUpdateSchema = z.object(coverageFields).partial()

const isEmpty = obj => !obj || Object.values(obj).every(v => v == null)
const pickMember = row => Object.fromEntries(MEMBER_FIELDS.map(f => [f, row[f]]))

async function requireMember(id) {
  const member = await prisma.member.findUnique({ where: { id } })
  if (!member) throw new HttpError(404, 'Member not found.', 'NOT_FOUND')
  return member
}

async function assertMemberNoFree(memberNo, exceptId) {
  if (await prisma.member.findFirst({ where: { memberNo, id: { not: exceptId } } })) throw conflict('memberNo', 'Another member already has this ID number.')
}

async function assertEmployer(employerId) {
  if (!(await prisma.employer.findUnique({ where: { id: employerId } }))) throw fieldError('employerId', 'Employer not found.')
}

// Marks the member as changed by this admin (also bumps updated_at).
const touch = (tx, req, id) => tx.member.update({ where: { id }, data: { updatedById: req.user.id } })

export function membersRouter() {
  const router = Router()

  router.get('/', validateQuery(listQuery), async (req, res) => {
    const { q, page, pageSize } = req.validQuery
    const words = q.split(/\s+/).filter(Boolean)
    // Every word must match the ID number or a name part, so "dela cruz juan" finds JUAN DELA CRUZ.
    const where = words.length ? {
      AND: words.map(word => ({
        OR: [
          { memberNo: { contains: word } },
          { lastName: { contains: word, mode: 'insensitive' } },
          { firstName: { contains: word, mode: 'insensitive' } },
          { middleName: { contains: word, mode: 'insensitive' } },
        ],
      })),
    } : {}
    const [rows, total] = await Promise.all([
      prisma.member.findMany({
        where, orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }], skip: (page - 1) * pageSize, take: pageSize,
        include: { user: { select: { id: true, username: true, status: true } } },
      }),
      prisma.member.count({ where }),
    ])
    const items = rows.map(m => ({
      id: m.id, memberNo: m.memberNo, name: fullName(m), sex: m.sex, membershipType: m.membershipType,
      idStatus: m.idStatus, account: m.user, updatedAt: m.updatedAt,
    }))
    res.json({ items, total, page, pageSize })
  })

  router.get('/:id', async (req, res) => {
    const detail = await loadMemberDetail(parseId(req.params.id), { admin: true })
    if (!detail) throw new HttpError(404, 'Member not found.', 'NOT_FOUND')
    res.json(detail)
  })

  // Creates the member, and (optionally) their login account in the same transaction.
  router.post('/', validate(createSchema), async (req, res) => {
    const { account, ...data } = req.body
    await assertMemberNoFree(data.memberNo)
    if (account) await assertAccountUnique(prisma, account)

    const { memberId, temporaryPassword } = await prisma.$transaction(async tx => {
      const member = await tx.member.create({ data: { ...data, createdById: req.user.id, updatedById: req.user.id } })
      await audit(tx, req, { action: 'MEMBER_CREATE', entity: 'Member', entityId: member.id, after: pickMember(member) })
      const login = account && await createAccount(tx, req, { ...account, role: 'MEMBER', memberId: member.id })
      return { memberId: member.id, temporaryPassword: login?.temporaryPassword }
    })
    res.status(201).json({ ...(await loadMemberDetail(memberId, { admin: true })), ...(temporaryPassword && { temporaryPassword }) })
  })

  router.patch('/:id', validate(updateSchema), async (req, res) => {
    const id = parseId(req.params.id)
    const before = await requireMember(id)
    const changes = diff(before, req.body)
    if (changes) {
      if ('memberNo' in changes.after) await assertMemberNoFree(req.body.memberNo, id)
      await prisma.$transaction(async tx => {
        await tx.member.update({ where: { id }, data: { ...changes.after, updatedById: req.user.id } })
        await audit(tx, req, { action: 'MEMBER_UPDATE', entity: 'Member', entityId: id, ...changes })
      })
    }
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  // Replaces the given address slots. A slot that is null or all blank is removed; omitted slots are kept.
  router.put('/:id/addresses', validate(addressesSchema), async (req, res) => {
    const id = parseId(req.params.id)
    await requireMember(id)
    const current = await prisma.memberAddress.findMany({ where: { memberId: id } })
    const before = {}
    const after = {}
    await prisma.$transaction(async tx => {
      for (const [key, type] of Object.entries(ADDRESS_KEYS)) {
        if (!(key in req.body)) continue
        const existing = current.find(a => a.type === type)
        const value = addressValue(req.body[key])
        before[key] = addressValue(existing)
        if (isEmpty(value)) {
          if (existing) await tx.memberAddress.delete({ where: { id: existing.id } })
          after[key] = null
        } else {
          await tx.memberAddress.upsert({ where: { memberId_type: { memberId: id, type } }, create: { memberId: id, type, ...value }, update: value })
          after[key] = value
        }
      }
      const changes = diff(before, after)
      if (changes) {
        await touch(tx, req, id)
        await audit(tx, req, { action: 'MEMBER_ADDRESSES_UPDATE', entity: 'Member', entityId: id, ...changes })
      }
    })
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  router.put('/:id/contact', validate(contactSchema), async (req, res) => {
    const id = parseId(req.params.id)
    await requireMember(id)
    const existing = await prisma.memberContact.findUnique({ where: { memberId: id } })
    const value = { landline: req.body.landline ?? null, mobile: req.body.mobile ?? null, email: req.body.email ?? null }
    const changes = diff(existing ?? {}, value)
    if (changes) {
      await prisma.$transaction(async tx => {
        await tx.memberContact.upsert({ where: { memberId: id }, create: { memberId: id, ...value }, update: value })
        await touch(tx, req, id)
        await audit(tx, req, { action: 'MEMBER_CONTACT_UPDATE', entity: 'Member', entityId: id, ...changes })
      })
    }
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  // All fields blank removes the ID card record.
  router.put('/:id/id-card', validate(idCardSchema), async (req, res) => {
    const id = parseId(req.params.id)
    await requireMember(id)
    const existing = await prisma.memberIdCard.findUnique({ where: { memberId: id } })
    const keys = Object.keys(idCardSchema.shape)
    const value = Object.fromEntries(keys.map(k => [k, req.body[k] ?? null]))
    const changes = diff(existing ?? {}, value)
    if (changes) {
      await prisma.$transaction(async tx => {
        if (isEmpty(value)) await tx.memberIdCard.deleteMany({ where: { memberId: id } })
        else await tx.memberIdCard.upsert({ where: { memberId: id }, create: { memberId: id, ...value }, update: value })
        await touch(tx, req, id)
        await audit(tx, req, { action: 'MEMBER_ID_CARD_UPDATE', entity: 'Member', entityId: id, ...changes })
      })
    }
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  router.post('/:id/coverage', validate(coverageCreateSchema), async (req, res) => {
    const id = parseId(req.params.id)
    await requireMember(id)
    await assertEmployer(req.body.employerId)
    await prisma.$transaction(async tx => {
      const row = await tx.coverageHistory.create({ data: { memberId: id, ...req.body } })
      await touch(tx, req, id)
      await audit(tx, req, { action: 'COVERAGE_CREATE', entity: 'CoverageHistory', entityId: row.id, after: { memberId: id, ...req.body } })
    })
    res.status(201).json(await loadMemberDetail(id, { admin: true }))
  })

  async function requireCoverage(memberId, coverageId) {
    const row = await prisma.coverageHistory.findFirst({ where: { id: coverageId, memberId } })
    if (!row) throw new HttpError(404, 'Coverage entry not found.', 'NOT_FOUND')
    return row
  }

  router.patch('/:id/coverage/:coverageId', validate(coverageUpdateSchema), async (req, res) => {
    const id = parseId(req.params.id)
    const before = await requireCoverage(id, parseId(req.params.coverageId))
    // Check the date order against the merged row, since either date may be omitted.
    parseOrThrow(z.object(coverageFields).superRefine(reportingAfterEffectivity), {
      employerId: req.body.employerId ?? before.employerId,
      effectivityDate: (req.body.effectivityDate ?? before.effectivityDate).toISOString().slice(0, 10),
      reportingDate: (req.body.reportingDate ?? before.reportingDate).toISOString().slice(0, 10),
    })
    if (req.body.employerId) await assertEmployer(req.body.employerId)
    const changes = diff(before, req.body)
    if (changes) {
      await prisma.$transaction(async tx => {
        await tx.coverageHistory.update({ where: { id: before.id }, data: changes.after })
        await touch(tx, req, id)
        await audit(tx, req, { action: 'COVERAGE_UPDATE', entity: 'CoverageHistory', entityId: before.id, ...changes })
      })
    }
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  router.delete('/:id/coverage/:coverageId', async (req, res) => {
    const id = parseId(req.params.id)
    const row = await requireCoverage(id, parseId(req.params.coverageId))
    await prisma.$transaction(async tx => {
      await tx.coverageHistory.delete({ where: { id: row.id } })
      await touch(tx, req, id)
      await audit(tx, req, {
        action: 'COVERAGE_DELETE', entity: 'CoverageHistory', entityId: row.id,
        before: { memberId: id, employerId: row.employerId, effectivityDate: row.effectivityDate, reportingDate: row.reportingDate },
      })
    })
    res.json(await loadMemberDetail(id, { admin: true }))
  })

  return router
}
